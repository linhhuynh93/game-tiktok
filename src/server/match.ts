import { randomBytes } from "node:crypto";
import {
  BOT_POPULATION_OPTIONS,
  CLASS_STATS,
  DEMO_BOT_COUNT,
  FIELD,
  LANES,
  LIVE_EVENT_LIMITS,
  MATCH_DURATION_MS,
  MAX_COMBAT_VFX_EVENTS,
  MAX_ENERGY,
  MAX_PLAYERS,
  MAX_SNAPSHOT_FEED_EVENTS,
  MAX_TEAM_PLAYERS,
  PASSIVE_ENERGY_PER_TICK,
  RESPAWN_MS,
  SIM_DT_MS,
  SKILL_ENERGY_THRESHOLD,
  TEAMS,
  TIE_BREAK_ORDER,
  TOWER_ATTACK_COOLDOWN_MS,
  TOWER_ATTACK_DAMAGE,
  TOWER_ATTACK_RANGE,
} from "../shared/config.js";
import type {
  BotPopulation,
  CombatVfxEvent,
  FeedEvent,
  Lane,
  MatchPhase,
  MatchSnapshot,
  PlayerState,
  StructureState,
  Team,
  UnitClass,
} from "../shared/types.js";
import { clearBotIntents, tickUnit } from "./ai.js";
import {
  clampEnergy,
  createBotPlayer,
  rollClass,
  tryUseSkill,
  type AssistRecord,
} from "./combat.js";
import { RateLimiter } from "./rate-limit.js";
import { RATE_LIMITS } from "../shared/config.js";
import { SpatialGrid } from "./spatial.js";
import {
  applyStructureDamageBatch as batchApply,
  createInitialStructures,
  normalizeAudienceKey,
} from "./structures.js";
import { parseSpectatorCommand, applyCommandToPlayer } from "./commands.js";

export type SpawnAudienceResult =
  | { ok: true; player: PlayerState }
  | { ok: false; reason: "capacity" | "team_capacity" };

export class MatchEngine {
  matchId = randomBytes(8).toString("hex");
  phase: MatchPhase = "lobby";
  demoMode = false;
  botPopulation: BotPopulation = DEMO_BOT_COUNT;
  startedAt = 0;
  pausedAt = 0;
  pauseAccumMs = 0;
  finishedAt = 0;
  winner?: Team | "DRAW";

  players = new Map<string, PlayerState>();
  structures: StructureState[] = createInitialStructures();
  feed: FeedEvent[] = [];
  combatVfx: CombatVfxEvent[] = [];

  private grid = new SpatialGrid();
  private assistTrack = new Map<string, AssistRecord>();
  private playerIntents = new Map<string, string>();
  private respawnAt = new Map<string, number>();
  private audienceKeyToPlayer = new Map<string, string>();
  private sessionToPlayer = new Map<string, string>();
  private commandLimiter = new RateLimiter(
    RATE_LIMITS.commandsPerPlayerPerSecond,
    1000,
    10_000,
  );
  private audienceCounter = 0;
  private towerAttackCooldown = new Map<string, number>();

  resetMatch(): void {
    this.matchId = randomBytes(8).toString("hex");
    this.phase = "lobby";
    this.startedAt = 0;
    this.pausedAt = 0;
    this.pauseAccumMs = 0;
    this.finishedAt = 0;
    this.winner = undefined;
    const audience = [...this.players.values()].filter((p) => !p.isBot);
    this.players.clear();
    for (const p of audience) {
      p.status = "alive";
      p.hp = p.maxHp;
      p.energy = 0;
      p.kills = 0;
      p.assists = 0;
      p.score = 0;
      p.level = 1;
      p.cooldowns = {
        attackMs: 0,
        skillMs: 0,
        giftBuffRemainingMs: 0,
        giftBuffCooldownMs: 0,
      };
      const baseX = p.team === "BLUE" ? FIELD.blueBaseX : FIELD.redBaseX;
      p.position = { x: baseX, z: FIELD.laneZ[p.lane] };
      this.players.set(p.id, p);
      if (p.audienceKey) {
        this.audienceKeyToPlayer.set(p.audienceKey, p.id);
      }
    }
    this.structures = createInitialStructures();
    this.feed = [];
    this.combatVfx = [];
    this.grid.clear();
    this.assistTrack.clear();
    this.playerIntents.clear();
    this.respawnAt.clear();
    this.towerAttackCooldown.clear();
    clearBotIntents();
    this.reconcileAudienceKeys();
    this.seedBots();
    this.pushFeed("system", "Match reset", Date.now());
  }

  /** Keeps audience mapping; drops stale player refs only on full clear above. */
  private reconcileAudienceKeys(): void {
    const living = new Set(this.players.keys());
    for (const [key, pid] of this.audienceKeyToPlayer) {
      if (!living.has(pid)) this.audienceKeyToPlayer.delete(key);
    }
  }

  setDemoMode(enabled: boolean): void {
    this.demoMode = enabled;
  }

  setBotPopulation(count: BotPopulation): void {
    if (!(BOT_POPULATION_OPTIONS as readonly number[]).includes(count)) {
      throw new Error("invalid_bot_population");
    }
    if (this.phase !== "lobby") {
      throw new Error("bot_population_lobby_only");
    }
    this.botPopulation = count;
    const audience = [...this.players.values()].filter((p) => !p.isBot);
    this.players.clear();
    for (const p of audience) {
      this.players.set(p.id, p);
    }
    clearBotIntents();
    this.seedBots();
  }

  startMatch(now = Date.now()): void {
    if (this.phase === "finished") {
      throw new Error("match_finished_reset_required");
    }
    if (this.phase === "running" || this.phase === "paused") {
      return;
    }
    if (this.players.size === 0) {
      this.seedBots();
    }
    this.phase = "running";
    this.startedAt = now;
    this.pauseAccumMs = 0;
    this.finishedAt = 0;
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

  canAcceptLiveMutation(now = Date.now()): boolean {
    if (this.phase === "paused") return false;
    if (this.phase === "finished") return false;
    void now;
    return true;
  }

  private seedBots(): void {
    const audienceCount = [...this.players.values()].filter((p) => !p.isBot).length;
    const botSlots = Math.min(this.botPopulation, MAX_PLAYERS) - audienceCount;
    const perTeam = Math.floor(Math.max(0, botSlots) / 2);
    for (const team of TEAMS) {
      let teamBots = [...this.players.values()].filter(
        (p) => p.isBot && p.team === team,
      ).length;
      while (teamBots < perTeam) {
        const i = teamBots;
        const lane = LANES[i % LANES.length]!;
        const cls = rollClass();
        const toward =
          team === "BLUE"
            ? FIELD.blueBaseX + 22
            : FIELD.redBaseX - 22;
        const id = `bot-${team}-${i}-${randomBytes(2).toString("hex")}`;
        const bot = createBotPlayer(
          id,
          team,
          cls,
          lane,
          toward + (i % 3) * 2,
          FIELD.laneZ[lane],
        );
        this.players.set(id, bot);
        teamBots += 1;
      }
    }
    this.rebuildGrid();
  }

  private rebuildGrid(): void {
    const positions = new Map<string, { x: number; z: number }>();
    for (const p of this.players.values()) {
      if (p.status === "alive") {
        positions.set(p.id, { x: p.position.x, z: p.position.z });
      }
    }
    this.grid.clear();
    for (const p of this.players.values()) {
      if (p.status !== "alive") continue;
      const pos = positions.get(p.id)!;
      this.grid.set({
        id: p.id,
        team: p.team,
        position: { x: pos.x, z: pos.z },
      });
    }
  }

  elapsedMs(now: number): number {
    if (this.startedAt === 0) return 0;
    if (this.phase === "finished" && this.finishedAt > 0) {
      return this.finishedAt - this.startedAt - this.pauseAccumMs;
    }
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

    const structureBatch: { structureId: string; amount: number; sourceId?: string }[] = [];
    const tickVfx: CombatVfxEvent[] = [];

    for (const player of this.players.values()) {
      if (player.status === "dead") {
        this.grid.remove(player.id);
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
      if (player.status !== "alive") continue;

      if (player.cooldowns.attackMs > 0) {
        player.cooldowns.attackMs = Math.max(0, player.cooldowns.attackMs - SIM_DT_MS);
      }
      if (player.cooldowns.skillMs > 0) {
        player.cooldowns.skillMs = Math.max(0, player.cooldowns.skillMs - SIM_DT_MS);
      }
      if (player.cooldowns.giftBuffRemainingMs > 0) {
        player.cooldowns.giftBuffRemainingMs = Math.max(
          0,
          player.cooldowns.giftBuffRemainingMs - SIM_DT_MS,
        );
      }
      if (player.cooldowns.giftBuffCooldownMs > 0) {
        player.cooldowns.giftBuffCooldownMs = Math.max(
          0,
          player.cooldowns.giftBuffCooldownMs - SIM_DT_MS,
        );
      }

      player.energy = Math.min(MAX_ENERGY, player.energy + PASSIVE_ENERGY_PER_TICK);
      clampEnergy(player);
    }

    this.tickTowers(now, structureBatch, tickVfx);

    for (const player of this.players.values()) {
      if (player.status !== "alive") continue;
      tickUnit(
        player,
        this.players,
        this.structures,
        this.grid,
        structureBatch,
        this.assistTrack,
        this.playerIntents.get(player.id),
        now,
        tickVfx,
      );
    }

    for (const player of this.players.values()) {
      if (player.status !== "alive") continue;
      const stats = CLASS_STATS[player.class];
      const enemies = this.grid
        .queryEnemies(player.position, player.team, stats.range + 6)
        .map((e) => this.players.get(e.id))
        .filter((p): p is PlayerState => !!p && p.status === "alive");

      const forceSkill = this.playerIntents.get(player.id) === "skill";
      if (
        forceSkill ||
        (player.energy >= SKILL_ENERGY_THRESHOLD && player.cooldowns.skillMs <= 0)
      ) {
        const used = tryUseSkill(
          player,
          enemies,
          this.structures,
          structureBatch,
          this.players,
          this.assistTrack,
          now,
          forceSkill,
          tickVfx,
        );
        if (forceSkill && used) this.playerIntents.delete(player.id);
      }
    }

    if (structureBatch.length > 0) {
      batchApply(this.structures, structureBatch);
    }

    this.rebuildGrid();
    if (tickVfx.length > 0) {
      this.combatVfx.push(...tickVfx);
      if (this.combatVfx.length > MAX_COMBAT_VFX_EVENTS * 3) {
        this.combatVfx = this.combatVfx.slice(-MAX_COMBAT_VFX_EVENTS * 2);
      }
    }

    this.checkWin(now);
  }

  private tickTowers(
    now: number,
    structureBatch: { structureId: string; amount: number; sourceId?: string }[],
    vfx: CombatVfxEvent[],
  ): void {
    for (const tower of this.structures) {
      if (tower.kind !== "tower" || tower.hp <= 0) continue;
      const cd = this.towerAttackCooldown.get(tower.id) ?? 0;
      if (cd > 0) {
        this.towerAttackCooldown.set(tower.id, Math.max(0, cd - SIM_DT_MS));
        continue;
      }
      const enemies = this.grid
        .queryEnemies(tower.position, tower.team, TOWER_ATTACK_RANGE)
        .map((e) => this.players.get(e.id))
        .filter((p): p is PlayerState => !!p && p.status === "alive");
      if (enemies.length === 0) continue;
      enemies.sort(
        (a, b) =>
          Math.hypot(a.position.x - tower.position.x, a.position.z - tower.position.z) -
          Math.hypot(b.position.x - tower.position.x, b.position.z - tower.position.z),
      );
      const target = enemies[0]!;
      target.hp -= TOWER_ATTACK_DAMAGE;
      vfx.push({
        id: `${now}-tower-${tower.id}`,
        at: now,
        kind: "tower",
        sourceId: tower.id,
        targetId: target.id,
      });
      if (target.hp <= 0) {
        target.hp = 0;
        target.status = "dead";
      }
      this.towerAttackCooldown.set(tower.id, TOWER_ATTACK_COOLDOWN_MS);
      void structureBatch;
    }
  }

  private checkWin(now: number): void {
    const cores = this.structures.filter((s) => s.kind === "core");
    const blueCore = cores.find((c) => c.team === "BLUE");
    const redCore = cores.find((c) => c.team === "RED");
    const blueDead = blueCore && blueCore.hp <= 0;
    const redDead = redCore && redCore.hp <= 0;

    if (blueDead && redDead) {
      this.winner = "DRAW";
      this.phase = "finished";
      this.finishedAt = now;
      this.pushFeed("system", "Both cores destroyed — DRAW", now);
      return;
    }
    if (blueDead) {
      this.winner = "RED";
      this.phase = "finished";
      this.finishedAt = now;
      this.pushFeed("system", "RED wins — BLUE core destroyed", now);
      return;
    }
    if (redDead) {
      this.winner = "BLUE";
      this.phase = "finished";
      this.finishedAt = now;
      this.pushFeed("system", "BLUE wins — RED core destroyed", now);
    }
  }

  private finishMatch(now: number, reason: string): void {
    this.phase = "finished";
    this.finishedAt = now;
    if (this.winner) return;

    if (reason === "timeout") {
      this.winner = this.tieBreak();
      this.pushFeed("system", `Match ended — tie-break (${reason})`, now);
    }
  }

  /** Documented order: core → gate → tower → score → draw. */
  tieBreak(): Team | "DRAW" {
    const norm = (hp: number, max: number) => (max > 0 ? hp / max : 0);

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
      players: [...this.players.values()].map((p) => {
        const { externalUserId: _, audienceKey: __, ...pub } = p;
        return {
          ...pub,
          position: { ...p.position },
          cooldowns: { ...p.cooldowns },
        };
      }),
      structures: this.structures.map((s) => ({
        ...s,
        position: { ...s.position },
      })),
      teamTotals: this.teamTotals(),
      feed: this.feed.slice(-MAX_SNAPSHOT_FEED_EVENTS),
      combatVfx: this.combatVfx.slice(-MAX_COMBAT_VFX_EVENTS),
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
    if (this.phase === "paused" || this.phase === "finished") return "match_not_active";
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

  findPlayerByAudienceKey(audienceKey: string): PlayerState | undefined {
    const id = this.audienceKeyToPlayer.get(audienceKey);
    return id ? this.players.get(id) : undefined;
  }

  getPlayerIdForSession(sessionId: string): string | undefined {
    return this.sessionToPlayer.get(sessionId);
  }

  bindSessionPlayer(sessionId: string, playerId: string): void {
    this.sessionToPlayer.set(sessionId, playerId);
  }

  findOrCreateAudiencePlayer(
    source: string,
    userId: string,
    displayName: string,
    opts?: { team?: Team; unitClass?: UnitClass; lane?: Lane },
  ): SpawnAudienceResult {
    const key = normalizeAudienceKey(source, userId);
    const existing = this.findPlayerByAudienceKey(key);
    if (existing) return { ok: true, player: existing };

    return this.spawnAudiencePlayer(key, userId, displayName, opts);
  }

  spawnAudiencePlayer(
    audienceKey: string,
    userId: string,
    displayName: string,
    opts?: { team?: Team; unitClass?: UnitClass; lane?: Lane },
  ): SpawnAudienceResult {
    if (this.players.size >= MAX_PLAYERS) {
      return { ok: false, reason: "capacity" };
    }
    const team: Team =
      opts?.team ??
      (this.players.size % 2 === 0 ? "BLUE" : "RED");
    const teamCount = [...this.players.values()].filter((p) => p.team === team).length;
    if (teamCount >= MAX_TEAM_PLAYERS) {
      return { ok: false, reason: "team_capacity" };
    }
    this.audienceCounter += 1;
    const id = `aud-${team.toLowerCase()}-${this.audienceCounter}`;
    const lane = opts?.lane ?? LANES[this.audienceCounter % LANES.length]!;
    const unitClass: UnitClass = opts?.unitClass ?? rollClass();
    const baseX = team === "BLUE" ? FIELD.blueBaseX : FIELD.redBaseX;
    const player = createBotPlayer(id, team, unitClass, lane, baseX, FIELD.laneZ[lane]);
    player.isBot = false;
    player.displayName = displayName.slice(0, 48);
    player.externalUserId = userId;
    player.audienceKey = audienceKey;
    this.players.set(id, player);
    this.audienceKeyToPlayer.set(audienceKey, id);
    this.rebuildGrid();
    return { ok: true, player };
  }

  createSessionAudiencePlayer(
    sessionId: string,
    displayName: string,
    opts?: { team?: Team; unitClass?: UnitClass; lane?: Lane },
  ): SpawnAudienceResult {
    const existingId = this.sessionToPlayer.get(sessionId);
    if (existingId) {
      const p = this.players.get(existingId);
      if (p) return { ok: true, player: p };
    }
    const key = normalizeAudienceKey("ws", sessionId);
    const result = this.spawnAudiencePlayer(
      key,
      sessionId,
      displayName,
      opts,
    );
    if (result.ok) {
      this.bindSessionPlayer(sessionId, result.player.id);
    }
    return result;
  }

  clearEngineTransientState(): void {
    this.playerIntents.clear();
    this.assistTrack.clear();
    this.towerAttackCooldown.clear();
    clearBotIntents();
  }

  initLobby(): void {
    this.seedBots();
    this.pushFeed("system", "Lobby ready — claim owner and start match", Date.now());
  }
}