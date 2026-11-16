import { CLASS_STATS, FIELD, SIM_DT_MS } from "../shared/config.js";
import type { Lane, PlayerState, StructureState, Team } from "../shared/types.js";
import {
  damageToStructure,
  effectiveAttack,
  tryBasicAttack,
} from "./combat.js";
import type { AssistRecord } from "./combat.js";
import { pickStructureTarget } from "./structures.js";
import type { SpatialGrid } from "./spatial.js";

export type UnitIntent = "attack" | "defend" | "lane" | "gate" | "core";

const metaByUnit = new Map<string, { intent: UnitIntent; lane: Lane }>();

const GATE_APPROACH_X = 42;

function laneZ(lane: Lane): number {
  return FIELD.laneZ[lane];
}

function initMeta(id: string, lane: Lane): void {
  const roll = Math.random();
  const intent: UnitIntent =
    roll < 0.12 ? "defend" : roll < 0.22 ? "gate" : "attack";
  metaByUnit.set(id, { intent, lane });
}

export function clearUnitMeta(): void {
  metaByUnit.clear();
}

function enemyBaseX(team: Team): number {
  return team === "BLUE" ? FIELD.redBaseX : FIELD.blueBaseX;
}

function applyIntentOverride(
  meta: { intent: UnitIntent; lane: Lane },
  override: string | undefined,
  player: PlayerState,
): void {
  const external = override?.toLowerCase();
  if (external === "attack") meta.intent = "attack";
  if (external === "defend") meta.intent = "defend";
  if (external === "gate") meta.intent = "gate";
  if (external === "core") meta.intent = "core";
  if (external === "lane") meta.intent = "lane";
  meta.lane = player.lane;
}

function moveToward(
  player: PlayerState,
  tx: number,
  tz: number,
  moveSpeed: number,
): void {
  const dx = tx - player.position.x;
  const dz = tz - player.position.z;
  const dist = Math.hypot(dx, dz) || 1;
  const step = (moveSpeed * SIM_DT_MS) / 1000;
  if (dist <= step) {
    player.position.x = tx;
    player.position.z = tz;
  } else {
    player.position.x += (dx / dist) * step;
    player.position.z += (dz / dist) * step;
  }
  player.position.x = Math.max(FIELD.minX, Math.min(FIELD.maxX, player.position.x));
  player.position.z = Math.max(FIELD.minZ, Math.min(FIELD.maxZ, player.position.z));
}

/** Unified movement, targeting, and combat for all alive units (bots and audience). */
export function tickUnit(
  player: PlayerState,
  players: Map<string, PlayerState>,
  structures: StructureState[],
  grid: SpatialGrid,
  structureBatch: { structureId: string; amount: number; sourceId?: string }[],
  assistTrack: Map<string, AssistRecord>,
  overrideIntent: string | undefined,
  now: number,
  vfx: import("../shared/types.js").CombatVfxEvent[],
): void {
  if (player.status !== "alive") return;

  if (!metaByUnit.has(player.id)) {
    initMeta(player.id, player.lane);
  }
  const meta = metaByUnit.get(player.id)!;
  applyIntentOverride(meta, overrideIntent, player);
  if (player.lane !== meta.lane) {
    meta.lane = player.lane;
  }

  const stats = CLASS_STATS[player.class];
  const enemiesInRange = grid
    .queryEnemies(player.position, player.team, stats.range)
    .map((e) => players.get(e.id))
    .filter((p): p is PlayerState => !!p && p.status === "alive");

  if (enemiesInRange.length > 0) {
    enemiesInRange.sort((a, b) => {
      const da = Math.hypot(a.position.x - player.position.x, a.position.z - player.position.z);
      const db = Math.hypot(b.position.x - player.position.x, b.position.z - player.position.z);
      return da - db;
    });
    const target = enemiesInRange[0]!;
    const dist = Math.hypot(
      target.position.x - player.position.x,
      target.position.z - player.position.z,
    );
    if (dist <= stats.range) {
      tryBasicAttack(player, target, players, assistTrack, now, vfx);
    } else {
      moveToward(player, target.position.x, target.position.z, stats.moveSpeed);
    }
    return;
  }

  if (meta.intent === "defend") {
    const homeX = player.team === "BLUE" ? FIELD.blueBaseX : FIELD.redBaseX;
    const homeZ = laneZ(meta.lane);
    if (Math.hypot(player.position.x - homeX, player.position.z - homeZ) > 8) {
      moveToward(player, homeX + (player.team === "BLUE" ? 20 : -20), homeZ, stats.moveSpeed);
    }
    return;
  }

  let prefer: "gate" | "core" | "tower" = "tower";
  if (meta.intent === "gate") prefer = "gate";
  else if (meta.intent === "core") prefer = "core";

  const structTarget = pickStructureTarget(structures, player.team, prefer, meta.lane);

  if (structTarget) {
    const dx = structTarget.position.x - player.position.x;
    const dz = structTarget.position.z - player.position.z;
    const dist = Math.hypot(dx, dz) || 1;
    if (dist <= stats.range) {
      if (player.cooldowns.attackMs <= 0) {
        structureBatch.push({
          structureId: structTarget.id,
          amount: damageToStructure(effectiveAttack(player)),
          sourceId: player.id,
        });
        player.cooldowns.attackMs = stats.attackMs;
        vfx.push({
          id: `${now}-struct-${player.id}`,
          at: now,
          kind: "structure",
          sourceId: player.id,
          structureId: structTarget.id,
        });
      }
    } else {
      const enemyGateX = enemyBaseX(player.team) + (player.team === "BLUE" ? -GATE_APPROACH_X : GATE_APPROACH_X);
      const progressX = player.team === "BLUE" ? player.position.x : -player.position.x;
      const nearEnemyHalf = progressX > Math.abs(enemyGateX) - 15;
      const targetZ = nearEnemyHalf ? structTarget.position.z : laneZ(meta.lane);
      const targetX = nearEnemyHalf ? structTarget.position.x : player.position.x +
        Math.sign(enemyBaseX(player.team) - player.position.x) * stats.moveSpeed * (SIM_DT_MS / 1000);
      moveToward(
        player,
        nearEnemyHalf ? structTarget.position.x : targetX,
        targetZ,
        stats.moveSpeed,
      );
    }
    return;
  }

  const advanceX =
    player.position.x +
    Math.sign(enemyBaseX(player.team) - player.position.x) *
      stats.moveSpeed *
      (SIM_DT_MS / 1000);
  moveToward(player, advanceX, laneZ(meta.lane), stats.moveSpeed * 0.6);
}

export function clearBotIntents(): void {
  clearUnitMeta();
}