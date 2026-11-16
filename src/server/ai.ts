import { CLASS_STATS, SIM_DT_MS } from "../shared/config.js";
import type { Lane, PlayerState, StructureState } from "../shared/types.js";
import {
  damageToStructure,
  effectiveAttack,
  tryBasicAttack,
} from "./combat.js";
import type { AssistRecord } from "./combat.js";
import {
  canEngageRanged,
  clearNavigationMeta,
  ensureRoute,
  meleeChaseAllowed,
  replanOnLaneSwitch,
  stepAlongRoute,
  type UnitIntent,
} from "./navigation.js";
import { pickStructureTarget } from "./structures.js";
import type { SpatialGrid } from "./spatial.js";

export type { UnitIntent };

const metaByUnit = new Map<string, { intent: UnitIntent; lane: Lane }>();

function initMeta(id: string, lane: Lane): void {
  const roll = Math.random();
  const intent: UnitIntent =
    roll < 0.12 ? "defend" : roll < 0.22 ? "gate" : "attack";
  metaByUnit.set(id, { intent, lane });
}

export function clearUnitMeta(): void {
  metaByUnit.clear();
  clearNavigationMeta();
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

function moveTowardDirect(
  player: PlayerState,
  tx: number,
  tz: number,
  moveSpeed: number,
): { fx: number; fz: number } {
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
  return { fx: dx / dist, fz: dz / dist };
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
  const prevLane = meta.lane;
  applyIntentOverride(meta, overrideIntent, player);
  if (player.lane !== prevLane) {
    meta.lane = player.lane;
    replanOnLaneSwitch(player, meta.intent);
  }

  const stats = CLASS_STATS[player.class];
  const isRanged = stats.range > 8;

  const enemiesInRange = grid
    .queryEnemies(player.position, player.team, stats.range + 2)
    .map((e) => players.get(e.id))
    .filter((p): p is PlayerState => !!p && p.status === "alive")
    .filter((p) =>
      isRanged ? canEngageRanged(player, p, stats.range) : meleeChaseAllowed(player, p.position, meta.lane),
    );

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
    } else if (meleeChaseAllowed(player, target.position, meta.lane)) {
      moveTowardDirect(player, target.position.x, target.position.z, stats.moveSpeed);
    } else {
      const route = ensureRoute(player, meta.intent, structures, null);
      stepAlongRoute(player, route, stats.moveSpeed);
    }
    return;
  }

  let prefer: "gate" | "core" | "tower" = "tower";
  if (meta.intent === "gate") prefer = "gate";
  else if (meta.intent === "core") prefer = "core";

  const structTarget = pickStructureTarget(structures, player.team, prefer, meta.lane);
  const route = ensureRoute(player, meta.intent, structures, structTarget);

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
      stepAlongRoute(player, route, stats.moveSpeed);
    }
    return;
  }

  stepAlongRoute(player, route, stats.moveSpeed);
}

export function clearBotIntents(): void {
  clearUnitMeta();
}