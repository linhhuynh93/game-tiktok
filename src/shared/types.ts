import type { BOT_POPULATION_OPTIONS, CLASSES, LANES, TEAMS } from "./config.js";

export type Team = (typeof TEAMS)[number];
export type Lane = (typeof LANES)[number];
export type UnitClass = (typeof CLASSES)[number];
export type BotPopulation = (typeof BOT_POPULATION_OPTIONS)[number];

export type MatchPhase = "lobby" | "running" | "paused" | "finished";

export type PlayerStatus = "alive" | "dead" | "respawning";

export type StructureKind = "gate" | "core" | "tower";

export interface Vec2 {
  x: number;
  z: number;
}

export interface PlayerState {
  id: string;
  displayName: string;
  team: Team;
  class: UnitClass;
  level: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  energy: number;
  kills: number;
  assists: number;
  score: number;
  lane: Lane;
  status: PlayerStatus;
  position: Vec2;
  cooldowns: {
    attackMs: number;
    skillMs: number;
    /** Remaining attack buff from gift (12s). */
    giftBuffRemainingMs: number;
    /** Cooldown before next gift buff (45s). */
    giftBuffCooldownMs: number;
  };
  isBot: boolean;
  /** Internal only — omitted from snapshots. */
  externalUserId?: string;
  /** Stable `source:userId` for audience mapping — internal. */
  audienceKey?: string;
}

export interface CombatVfxEvent {
  id: string;
  at: number;
  kind: "hit" | "skill" | "tower" | "structure";
  sourceId: string;
  targetId?: string;
  structureId?: string;
}

export interface StructureState {
  id: string;
  team: Team;
  kind: StructureKind;
  lane?: Lane;
  hp: number;
  maxHp: number;
  position: Vec2;
  /** Gate must reach 0 before core on that team is damageable. */
  vulnerable: boolean;
}

export interface TeamTotals {
  team: Team;
  score: number;
  kills: number;
  playersAlive: number;
}

export interface FeedEvent {
  id: string;
  at: number;
  kind: string;
  message: string;
}

export interface MatchSnapshot {
  protocolVersion: number;
  timestamp: number;
  matchId: string;
  phase: MatchPhase;
  elapsedMs: number;
  remainingMs: number;
  demoMode: boolean;
  winner?: Team | "DRAW";
  players: PlayerState[];
  structures: StructureState[];
  teamTotals: TeamTotals[];
  feed: FeedEvent[];
  combatVfx: CombatVfxEvent[];
}

export type ServerMessage =
  | {
      type: "welcome";
      protocolVersion: number;
      sessionId: string;
      role: "spectator" | "admin";
      matchId: string;
      /** Audience battle unit controlled by this connection (if any). */
      playerId?: string;
    }
  | { type: "snapshot"; snapshot: MatchSnapshot }
  | { type: "error"; code: string; message: string }
  | {
      type: "eventAck";
      status: "accepted" | "ignored" | "pending" | "rejected";
      reason?: string;
      eventId?: string;
    }
  | { type: "adminAck"; ok: boolean; message: string }
  | { type: "pong"; at: number };

export type SpectatorAction =
  | { action: "ping"; at?: number }
  | {
      action: "command";
      playerId: string;
      text: string;
    };

/** Normalized live ingest (HTTP or adapter). */
export type LiveEvent =
  | {
      kind: "comment";
      source: string;
      eventId: string;
      userId: string;
      displayName: string;
      text: string;
      at?: number;
    }
  | {
      kind: "like";
      source: string;
      eventId: string;
      userId: string;
      displayName: string;
      count: number;
      at?: number;
    }
  | {
      kind: "follow";
      source: string;
      eventId: string;
      userId: string;
      displayName: string;
      at?: number;
    }
  | {
      kind: "gift";
      source: string;
      eventId?: string;
      comboId?: string;
      comboFinal?: boolean;
      userId: string;
      displayName: string;
      giftName: string;
      diamondValue: number;
      at?: number;
    };

export type AdminAction =
  | { action: "matchStart" }
  | { action: "matchReset" }
  | { action: "matchPause" }
  | { action: "matchResume" }
  | { action: "setBotPopulation"; count: BotPopulation }
  | { action: "setDemoMode"; enabled: boolean }
  | { action: "claimOwner" }
  | { action: "injectMockEvent"; event: LiveEvent };

export type ClientMessage =
  | {
      type: "join";
      displayName?: string;
      observeOnly?: boolean;
      reconnectSessionId?: string;
      team?: Team;
      unitClass?: UnitClass;
      lane?: Lane;
    }
  | { type: "spectator"; payload: SpectatorAction }
  | { type: "admin"; payload: AdminAction; ownerToken?: string }
  | { type: "ping"; at?: number };

export interface EventIngestResult {
  status: "accepted" | "ignored" | "pending" | "rejected";
  reason?: string;
  eventId?: string;
}

export interface LiveEventAdapter {
  readonly name: string;
  start(onEvent: (event: LiveEvent) => void): void;
  stop(): void;
}