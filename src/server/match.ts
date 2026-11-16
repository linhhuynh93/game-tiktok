import { randomBytes } from "node:crypto";
import {
  BOT_POPULATION_OPTIONS,
  CLASS_STATS,
  DEMO_BOT_COUNT,
  FIELD,
  LANES,
  MATCH_DURATION_MS,
  MAX_PLAYERS,
  MAX_SNAPSHOT_FEED_EVENTS,
  MAX_TEAM_PLAYERS,
  RESPAWN_MS,
  SIM_DT_MS,
  TEAMS,
  TIE_BREAK_ORDER,
} from "../shared/config.js";
import type {
  BotPopulation,
  FeedEvent,
  Lane,
  MatchPhase,
  MatchSnapshot,
  PlayerState,
  StructureState,
  Team,
  UnitClass,
} from "../shared/types.js";
import { tickBot, clearBotIntents } from "./ai.js";
import {
  applyPlayerDamage,
  createBotPlayer,
  rollClass,
  tryUseSkill,
} from "./combat.js";
import { RateLimiter } from "./rate-limit.js";
import { RATE_LIMITS } from "../shared/config.js";
import { SpatialGrid } from "./spatial.js";
import {
  applyStructureDamageBatch as batchApply,
  createInitialStructures,
} from "./structures.js";
import { parseSpectatorCommand, applyCommandToPlayer } from "./commands.js";

export class MatchEngine {
  matchId = randomBytes(8).toString("hex");
  phase: MatchPhase = "lobby";
  demoMode = true;
  botPopulation: BotPopulation = DEMO_BOT_COUNT;
  startedAt = 0;
  pausedAt = 0;
  pauseAccumMs = 0;
  winner?: Team | "DRAW";

  players = new Map<string, PlayerState>();
  structures: StructureState[] = createInitialStructures();
  feed: FeedEvent[] = [];

  private grid = new SpatialGrid();
  private assistTrack = new Map<string, Set<string>>();
  private playerIntents = new Map<string, string>();
  private respawnAt = new Map<string, number>();
  private externalToPlayer = new Map<string, string>();
  private commandLimiter = new RateLimiter(
    RATE_LIMITS.commandsPerPlayerPerSecond,
    1000,
    10_000,
  );
  private audienceCounter = 0;

  resetMatch(): void {
    this.matchId = randomBytes(8).toString("hex");
    this.phase = "lobby";
    this.startedAt = 0;
    this.pausedAt = 0;
    this.pauseAccumMs = 0;
    this.winner = undefined;
    this.players.clear();
    this.structures = createInitialStructures();
    this.feed = [];
    this.grid.clear();
    this.assistTrack.clear();
    this.playerIntents.clear();
    this.respawnAt.clear();
    this.externalToPlayer.clear();
    clearBotIntents();
    this.seedBots();
    this.pushFeed("system", "Match reset", Date.now());
  }

  setDemoMode(enabled: boolean): void {
    this.demoMode = enabled;
  }

  setBotPopulation(count: BotPopulation): void {
    if (!(BOT_POPULATION_OPTIONS as readonly number[]).includes(count)) {
      throw new Error("invalid_bot_population");
    }
    this.botPopulation = count;
    if (this.phase === "lobby") {
      this.players.clear();
      this.externalToPlayer.clear();
      clearBotIntents();
      this.seedBots();
    }
  }

  startMatch(now = Date.now()): void {
    if (this.players.size === 0) {
      this.seedBots();
    }
    this.phase = "running";
    this.startedAt = now;
    this.pauseAccumMs = 0;
    this.winner = undefined;
    this.pushFeed("system", "Match started", now);
  }

  pauseMatch(now = Date.now()): void {
    if (this.phase !== "running") return;
    this.phase = "paused";
    this.pausedAt = now;
  }

  resumeMatch(now = Date.now()): void {
    if (this.phase !== "paused") return;
    if (this.pausedAt > 0) {
      this.pauseAccumMs += now - this.pausedAt;
    }
    this.pausedAt = 0;
    this.phase = "running";
  }

  private seedBots(): void {
    const total = Math.min(this.botPopulation, MAX_PLAYERS);
    const perTeam = Math.floor(total / 2);
    for (const team of TEAMS) {
      for (let i = 0; i < perTeam; i++) {
        const lane = LANES[i % LANES.length]!;
        const cls = rollClass();
        const x =
          team === "BLUE"
            ? FIELD.blueBaseX + 25 + (i % 3) * 3
            : FIELD.redBaseX - 25 - (i % 3) * 3;
        const id = `bot-${team}-${i}`;
        const bot = createBotPlayer(id, team, cls, lane, x, FIELD.laneZ[lane]);
        this.players.set(id, bot);
      }
    }
    this.rebuildGrid();
  }

  private rebuildGrid(): void {
    this.grid.clear();
    for (const p of this.players.values()) {
      if (p.status === "alive") {
        this.grid.set({ id: p.id, team: p.team, position: p.position });
      }
    }
  }

  elapsedMs(now: number): number {
    if (this.startedAt === 0) return 0;
    if (this.phase === "paused" && this.pausedAt > 0) {
      return this.pausedAt - this.startedAt - this.pauseAccumMs;
    }
    return now - this.startedAt - this.pauseAccumMs;
  }

  remainingMs(now: number): number {
    return Math.max(0, MATCH_DURATION_MS - this.elapsedMs(now));
  }

  tick(now: number): void {
    if (this.phase !== "running") return;

    if (this.remainingMs(now) <= 0) {
      this.finishMatch(now, "timeout");
      return;
    }

    const structureBatch: { structureId: string; amount: number }[] = [];

    for (const player of this.players.values()) {
      if (player.status === "dead") {
        if (!this.respawnAt.has(player.id)) {
          player.status = "respawning";
          this.respawnAt.set(player.id, now + RESPAWN_MS);
        }
      }
      if (player.status === "respawning") {
        const at = this.respawnAt.get(player.id) ?? 0;
        if (now >= at) {
          player.status = "alive";
          player.hp = player.maxHp;
          const baseX = player.team === "BLUE" ? FIELD.blueBaseX : FIELD.redBaseX;
          player.position = { x: baseX, z: FIELD.laneZ[player.lane] };
          this.respawnAt.delete(player.id);
        }
      }
      if (player.cooldowns.skillMs > 0 && player.status === "alive") {
        player.cooldowns.skillMs = Math.max(0, player.cooldowns.skillMs - SIM_DT_MS);
      }
      if (player.cooldowns.giftBuffMs > 0) {
        player.cooldowns.giftBuffMs = Math.max(
          0,
          player.cooldowns.giftBuffMs - SIM_DT_MS,
        );
      }
    }

    for (const player of this.players.values()) {
      if (player.isBot && player.status === "alive") {
        tickBot(
          player,
          this.players,
          this.structures,
          this.grid,
          structureBatch,
          this.playerIntents.get(player.id),
        );
      }
    }

    for (const player of this.players.values()) {
      if (player.status !== "alive" || player.isBot) continue;
      const stats = CLASS_STATS[player.class];
      const enemies = this.grid
        .queryEnemies(player.position, player.team, stats.range)
        .map((e) => this.players.get(e.id))
        .filter((p): p is PlayerState => !!p && p.status === "alive");
      for (const target of enemies) {
        const dist = Math.hypot(
          target.position.x - player.position.x,
          target.position.z - player.position.z,
        );
        if (dist <= stats.range) {
          applyPlayerDamage(player, target, this.assistTrack);
        }
      }
      const intent = this.playerIntents.get(player.id);
      if (intent === "skill" || intent === "SKILL") {
        tryUseSkill(player, enemies, this.structures, structureBatch);
        this.playerIntents.delete(player.id);
      }
    }

    if (structureBatch.length > 0) {
      batchApply(this.structures, structureBatch);
    }

    this.rebuildGrid();
    this.checkWin(now);
  }

  private checkWin(now: number): void {
    const cores = this.structures.filter((s) => s.kind === "core");
    const blueCore = cores.find((c) => c.team === "BLUE");
    const redCore = cores.find((c) => c.team === "RED");
    const blueDead = blueCore && blueCore.hp <= 0;
    const redDead = redCore && redCore.hp <= 0;

    if (blueDead && redDead) {
      this.finishMatch(now, "simultaneous_core");
      return;
    }
    if (blueDead) {
      this.winner = "RED";
      this.phase = "finished";
      this.pushFeed("system", "RED wins — BLUE core destroyed", now);
      return;
    }
    if (redDead) {
      this.winner = "BLUE";
      this.phase = "finished";
      this.pushFeed("system", "BLUE wins — RED core destroyed", now);
    }
  }

  private finishMatch(now: number, reason: string): void {
    this.phase = "finished";
    if (this.winner) return;

    if (reason === "simultaneous_core") {
      this.winner = this.tieBreak();
      this.pushFeed(
        "system",
        `Simultaneous core destruction — winner: ${this.winner}`,
        now,
      );
    } else if (reason === "timeout") {
      this.winner = this.tieBreak();
      this.pushFeed("system", `Match ended — tie-break (${reason})`, now);
    }
  }

  /** Documented order: core → gate → tower → score → draw. */
  tieBreak(): Team | "DRAW" {
    const norm = (hp: number, max: number) => (max > 0 ? hp / max : 0);

    for (const team of TEAMS) {
      void team;
    }

    const teamData = TEAMS.map((team) => {
      const gate = this.structures.find((s) => s.team === team && s.kind === "gate");
      const core = this.structures.find((s) => s.team === team && s.kind === "core");
      const towers = this.structures.filter(
        (s) => s.team === team && s.kind === "tower",
      );
      const towerHp = towers.reduce((a, t) => a + t.hp, 0);
      const towerMax = towers.reduce((a, t) => a + t.maxHp, 0);
      const totals = this.teamTotals().find((t) => t.team === team);
      return {
        team,
        core: norm(core?.hp ?? 0, core?.maxHp ?? 1),
        gate: norm(gate?.hp ?? 0, gate?.maxHp ?? 1),
        tower: norm(towerHp, towerMax),
        score: totals?.score ?? 0,
      };
    });

    for (const step of TIE_BREAK_ORDER) {
      if (step === "draw") break;
      if (step === "normalizedCoreHp") {
        if (teamData[0]!.core !== teamData[1]!.core) {
          return teamData[0]!.core > teamData[1]!.core ? "BLUE" : "RED";
        }
      }
      if (step === "normalizedGateHp") {
        if (teamData[0]!.gate !== teamData[1]!.gate) {
          return teamData[0]!.gate > teamData[1]!.gate ? "BLUE" : "RED";
        }
      }
      if (step === "normalizedTowerHp") {
        if (teamData[0]!.tower !== teamData[1]!.tower) {
          return teamData[0]!.tower > teamData[1]!.tower ? "BLUE" : "RED";
        }
      }
      if (step === "teamScore") {
        if (teamData[0]!.score !== teamData[1]!.score) {
          return teamData[0]!.score > teamData[1]!.score ? "BLUE" : "RED";
        }
      }
    }
    return "DRAW";
  }

  teamTotals(): import("../shared/types.js").TeamTotals[] {
    return TEAMS.map((team) => {
      const teamPlayers = [...this.players.values()].filter((p) => p.team === team);
      return {
        team,
        score: teamPlayers.reduce((a, p) => a + p.score, 0),
        kills: teamPlayers.reduce((a, p) => a + p.kills, 0),
        playersAlive: teamPlayers.filter((p) => p.status === "alive").length,
      };
    });
  }

  buildSnapshot(now: number): MatchSnapshot {
    return {
      protocolVersion: 1,
      timestamp: now,
      matchId: this.matchId,
      phase: this.phase,
      elapsedMs: this.elapsedMs(now),
      remainingMs: this.remainingMs(now),
      demoMode: this.demoMode,
      winner: this.winner,
      players: [...this.players.values()].map((p) => ({
        ...p,
        position: { ...p.position },
        cooldowns: { ...p.cooldowns },
      })),
      structures: this.structures.map((s) => ({
        ...s,
        position: { ...s.position },
      })),
      teamTotals: this.teamTotals(),
      feed: this.feed.slice(-MAX_SNAPSHOT_FEED_EVENTS),
    };
  }

  pushFeed(kind: string, message: string, at: number): void {
    this.feed.push({
      id: `${at}-${this.feed.length}`,
      at,
      kind,
      message: message.slice(0, 200),
    });
    if (this.feed.length > MAX_SNAPSHOT_FEED_EVENTS * 4) {
      this.feed = this.feed.slice(-MAX_SNAPSHOT_FEED_EVENTS * 2);
    }
  }

  rateLimitCommand(key: string, now: number): boolean {
    return this.commandLimiter.allow(key, now);
  }

  setPlayerIntent(playerId: string, intent: string): void {
    this.playerIntents.set(playerId, intent.toLowerCase());
  }

  getPlayerIntent(playerId: string): string | undefined {
    return this.playerIntents.get(playerId);
  }

  applySpectatorCommand(playerId: string, text: string, now: number): string | null {
    const player = this.players.get(playerId);
    if (!player) return "unknown_player";
    const cmd = parseSpectatorCommand(text);
    if (!cmd) return "invalid_command";
    if (!this.rateLimitCommand(player.id, now)) return "rate_limited";
    if (cmd.kind === "SKILL") {
      this.setPlayerIntent(player.id, "skill");
    } else {
      applyCommandToPlayer(player, cmd, (id, intent) =>
        this.setPlayerIntent(id, intent),
      );
    }
    return null;
  }

  findPlayerByExternalId(userId: string): PlayerState | undefined {
    const id = this.externalToPlayer.get(userId);
    return id ? this.players.get(id) : undefined;
  }

  findOrCreateAudiencePlayer(userId: string, displayName: string): PlayerState {
    const existing = this.findPlayerByExternalId(userId);
    if (existing) return existing;
    return this.spawnAudiencePlayer(userId, displayName);
  }

  spawnAudiencePlayer(userId: string, displayName: string): PlayerState {
    if (this.players.size >= MAX_PLAYERS) {
      throw new Error("capacity");
    }
    const team: Team =
      this.players.size % 2 === 0
        ? "BLUE"
        : "RED";
    const teamCount = [...this.players.values()].filter((p) => p.team === team).length;
    if (teamCount >= MAX_TEAM_PLAYERS) {
      throw new Error("team_capacity");
    }
    this.audienceCounter += 1;
    const id = `aud-${team.toLowerCase()}-${this.audienceCounter}`;
    const lane = LANES[this.audienceCounter % LANES.length]!;
    const unitClass: UnitClass = rollClass();
    const baseX = team === "BLUE" ? FIELD.blueBaseX : FIELD.redBaseX;
    const player = createBotPlayer(id, team, unitClass, lane, baseX, FIELD.laneZ[lane]);
    player.isBot = false;
    player.displayName = displayName.slice(0, 48);
    player.externalUserId = userId;
    this.players.set(id, player);
    this.externalToPlayer.set(userId, id);
    this.rebuildGrid();
    return player;
  }

  initLobby(): void {
    this.seedBots();
    this.pushFeed("system", "Lobby ready — demo bots seeded", Date.now());
  }
}