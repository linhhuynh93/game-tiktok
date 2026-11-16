/** Castle War shared simulation and server defaults (Phase 1). */

import { BASE, BF } from "./battlefield.js";

export const PROTOCOL_VERSION = 1 as const;

export const SERVER_HOST = "127.0.0.1" as const;
export const SERVER_PORT = 3001 as const;

export const SIM_TICK_HZ = 20;
export const SNAPSHOT_HZ = 10;
export const SIM_DT_MS = 1000 / SIM_TICK_HZ;
export const SNAPSHOT_INTERVAL_MS = 1000 / SNAPSHOT_HZ;

export const MATCH_DURATION_MS = 180_000;

export const MAX_PLAYERS = 500;
export const MAX_WS_CONNECTIONS = 512;
export const WS_MAX_PAYLOAD_BYTES = 65_536;
export const MAX_SNAPSHOT_FEED_EVENTS = 32;
export const MAX_TEAM_PLAYERS = 250;

export const DEMO_BOT_COUNT = 20;
export const BOT_POPULATION_OPTIONS = [20, 100, 250, 500] as const;

export const TEAMS = ["BLUE", "RED"] as const;
export const LANES = ["TOP", "MID", "BOT"] as const;
export const CLASSES = ["WARRIOR", "ARCHER", "MAGE", "ENGINEER"] as const;

/** Battlefield bounds and legacy base X (geometry in `battlefield.ts`). */
export const FIELD = {
  minX: BF.minX,
  maxX: BF.maxX,
  minZ: BF.minZ,
  maxZ: BF.maxZ,
  blueBaseX: BASE.BLUE.x,
  redBaseX: BASE.RED.x,
  blueBaseZ: BASE.BLUE.z,
  redBaseZ: BASE.RED.z,
} as const;

export const CLASS_STATS = {
  WARRIOR: {
    maxHp: 120,
    attack: 14,
    defense: 8,
    range: 3.5,
    moveSpeed: 8,
    attackMs: 800,
    skillCooldownMs: 8000,
    skillLabel: "CLEAVE",
  },
  ARCHER: {
    maxHp: 80,
    attack: 11,
    defense: 4,
    range: 22,
    moveSpeed: 9,
    attackMs: 1000,
    skillCooldownMs: 6000,
    skillLabel: "VOLLEY",
  },
  MAGE: {
    maxHp: 70,
    attack: 16,
    defense: 3,
    range: 18,
    moveSpeed: 7,
    attackMs: 1300,
    skillCooldownMs: 10000,
    skillLabel: "NOVA",
  },
  ENGINEER: {
    maxHp: 90,
    attack: 7,
    defense: 6,
    range: 12,
    moveSpeed: 7.5,
    attackMs: 1100,
    skillCooldownMs: 7000,
    skillLabel: "REPAIR",
  },
} as const;

export const SKILL_ENERGY_THRESHOLD = 30;
export const PASSIVE_ENERGY_PER_TICK = 0.15;
export const MAX_ENERGY = 100;

export const TOWER_ATTACK_RANGE = 28;
export const TOWER_ATTACK_DAMAGE = 12;
export const TOWER_ATTACK_COOLDOWN_MS = 1200;

export const MAX_COMBAT_VFX_EVENTS = 24;
export const SIM_CATCHUP_MAX_TICKS = 8;

export const SESSION_TTL_MS = 3_600_000;
export const SESSION_MAX_ENTRIES = 1024;

export const STRUCTURE_OFFSETS = {
  gateTowardCenter: 14,
  towerTowardCenter: 35,
} as const;

export const ENGINEER_REPAIR_RADIUS = 14;
export const MAGE_NOVA_STRUCTURE_RANGE = 20;

export const STRUCTURE_MAX_HP = {
  gate: 800,
  core: 1200,
  tower: 480,
} as const;

export const TOWERS_PER_LANE = 2;

export const RESPAWN_MS = 5000;

export const RATE_LIMITS = {
  wsMessagesPerSecond: 30,
  commandsPerPlayerPerSecond: 5,
  eventsPerSourcePerSecond: 20,
  eventsMissingIdPerMinute: 10,
} as const;

export const EVENT_DEDUP_TTL_MS = 300_000;
export const EVENT_DEDUP_MAX_ENTRIES = 10_000;
export const ALIAS_CACHE_MAX = 5_000;

export const LIVE_EVENT_LIMITS = {
  likeEnergyPerBurst: 3,
  likeBurstWindowMs: 2000,
  giftEnergyBase: 15,
  giftBuffAttackMul: 1.25,
  giftBuffDurationMs: 12_000,
  giftBuffCooldownMs: 45_000,
  followSpawnEnergy: 20,
} as const;

/** Tie-break order (documented): core HP → gate HP → tower HP → team score → draw. */
export const TIE_BREAK_ORDER = [
  "normalizedCoreHp",
  "normalizedGateHp",
  "normalizedTowerHp",
  "teamScore",
  "draw",
] as const;

export const SPATIAL_CELL_SIZE = 16;