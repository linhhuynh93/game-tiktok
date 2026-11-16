import { SIM_DT_MS } from "../shared/config.js";
import {
  CORRIDOR_HALF_WIDTH,
  MELEE_LEASH_OFF_ROUTE,
  RANGED_OFFROAD_MAX,
  BF,
  defendGoal,
  dijkstraPath,
  clearPathCache,
  formationOffset,
  isWalkableCorridor,
  laneAdvanceGoal,
  projectToLane,
  spawnPosition,
  structureGatePos,
  structureCorePos,
  tangentAt,
} from "../shared/battlefield.js";
import type { Lane, PlayerState, StructureState, Team } from "../shared/types.js";

export type UnitIntent = "attack" | "defend" | "lane" | "gate" | "core";

export interface RouteMeta {
  intent: UnitIntent;
  lane: Lane;
  path: { x: number; z: number }[];
  pathIndex: number;
  goalKey: string;
}

const metaByUnit = new Map<string, RouteMeta>();

export function clearNavigationMeta(): void {
  metaByUnit.clear();
  clearPathCache();
}

export function deleteNavigationMeta(id: string): void {
  metaByUnit.delete(id);
}

function clampPos(p: { x: number; z: number }): void {
  p.x = Math.max(BF.minX, Math.min(BF.maxX, p.x));
  p.z = Math.max(BF.minZ, Math.min(BF.maxZ, p.z));
}

function goalFor(
  player: PlayerState,
  intent: UnitIntent,
  structures: StructureState[],
  structTarget: StructureState | null,
): { x: number; z: number; key: string } {
  const lane = player.lane;
  if (intent === "defend") {
    const g = defendGoal(player.team, lane);
    return { ...g, key: `def:${lane}` };
  }
  if (structTarget && (intent === "attack" || intent === "lane" || intent === "gate" || intent === "core")) {
    return {
      x: structTarget.position.x,
      z: structTarget.position.z,
      key: `s:${structTarget.id}`,
    };
  }
  if (intent === "gate") {
    const g = structureGatePos(player.team === "BLUE" ? "RED" : "BLUE");
    return { ...g, key: "gate" };
  }
  if (intent === "core") {
    const g = structureCorePos(player.team === "BLUE" ? "RED" : "BLUE");
    return { ...g, key: "core" };
  }
  const adv = laneAdvanceGoal(player.team, lane);
  return { ...adv, key: `adv:${lane}` };
}

function buildLaneMarch(
  team: Team,
  lane: Lane,
  from: { x: number; z: number },
  to: { x: number; z: number },
): { x: number; z: number }[] {
  const proj = projectToLane(lane, from);
  const startT = proj.t;
  const endProj = projectToLane(lane, to);
  const endT = endProj.t;
  const steps = Math.max(6, Math.ceil(Math.abs(endT - startT) * 24));
  const pts: { x: number; z: number }[] = [{ x: from.x, z: from.z }];
  const dir = team === "BLUE" ? 1 : -1;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    let t = startT + (endT - startT) * u;
    if (Math.sign(endT - startT) !== dir && Math.abs(endT - startT) < 0.02) {
      t = startT + dir * u * 0.35;
    }
    const tang = tangentAt(lane, Math.max(0, Math.min(1, t)));
    const base = projectToLane(lane, { x: to.x * u + from.x * (1 - u), z: to.z * u + from.z * (1 - u) });
    pts.push({ x: base.x, z: base.z });
    void tang;
  }
  pts.push({ x: to.x, z: to.z });
  return pts;
}

export function ensureRoute(
  player: PlayerState,
  intent: UnitIntent,
  structures: StructureState[],
  structTarget: StructureState | null,
): RouteMeta {
  let meta = metaByUnit.get(player.id);
  const goal = goalFor(player, intent, structures, structTarget);

  const laneChanged = meta && meta.lane !== player.lane;
  const needsReplan =
    !meta ||
    laneChanged ||
    meta.intent !== intent ||
    meta.goalKey !== goal.key;

  if (needsReplan) {
    const useConnector =
      laneChanged ||
      (meta && meta.lane !== player.lane) ||
      projectToLane(player.lane, player.position).dist > CORRIDOR_HALF_WIDTH * 1.2;

    let path: { x: number; z: number }[];
    if (useConnector || intent === "defend") {
      path = dijkstraPath(player.position, { x: goal.x, z: goal.z });
    } else if (intent === "attack" || intent === "lane" || intent === "gate" || intent === "core") {
      if (structTarget && (intent === "gate" || intent === "core" || intent === "attack")) {
        path = dijkstraPath(player.position, { x: goal.x, z: goal.z });
      } else {
        path = buildLaneMarch(player.team, player.lane, player.position, {
          x: goal.x,
          z: goal.z,
        });
      }
    } else {
      path = buildLaneMarch(player.team, player.lane, player.position, {
        x: goal.x,
        z: goal.z,
      });
    }

    meta = {
      intent,
      lane: player.lane,
      path,
      pathIndex: 0,
      goalKey: goal.key,
    };
    metaByUnit.set(player.id, meta);
  } else {
    meta.intent = intent;
  }
  return meta;
}

export function replanOnLaneSwitch(player: PlayerState, intent: UnitIntent): void {
  const spawn = spawnPosition(player.team, player.lane);
  const path = dijkstraPath(player.position, spawn);
  metaByUnit.set(player.id, {
    intent,
    lane: player.lane,
    path,
    pathIndex: 0,
    goalKey: `lane-switch:${player.lane}`,
  });
}

export function stepAlongRoute(
  player: PlayerState,
  meta: RouteMeta,
  moveSpeed: number,
): { fx: number; fz: number } {
  const step = (moveSpeed * SIM_DT_MS) / 1000;
  if (meta.path.length === 0) {
    const adv = laneAdvanceGoal(player.team, meta.lane);
    return { fx: adv.x, fz: adv.z };
  }

  while (meta.pathIndex < meta.path.length - 1) {
    const wp = meta.path[meta.pathIndex + 1]!;
    const dx = wp.x - player.position.x;
    const dz = wp.z - player.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= step + 0.15) {
      player.position.x = wp.x;
      player.position.z = wp.z;
      meta.pathIndex += 1;
      continue;
    }
    const proj = projectToLane(meta.lane, player.position);
    const off = formationOffset(player.id, meta.lane, proj.t);
    const tx = wp.x + off.x * 0.35;
    const tz = wp.z + off.z * 0.35;
    const ddx = tx - player.position.x;
    const ddz = tz - player.position.z;
    const d = Math.hypot(ddx, ddz) || 1;
    player.position.x += (ddx / d) * step;
    player.position.z += (ddz / d) * step;
    clampPos(player.position);
    return { fx: ddx / d, fz: ddz / d };
  }

  const tail = meta.path[meta.path.length - 1]!;
  const dx = tail.x - player.position.x;
  const dz = tail.z - player.position.z;
  const dist = Math.hypot(dx, dz) || 1;
  if (dist > 0.2) {
    player.position.x += (dx / dist) * Math.min(step, dist);
    player.position.z += (dz / dist) * Math.min(step, dist);
    clampPos(player.position);
  }
  return { fx: dx / dist, fz: dz / dist };
}

export function canEngageRanged(
  attacker: PlayerState,
  target: PlayerState,
  range: number,
): boolean {
  const d = Math.hypot(
    attacker.position.x - target.position.x,
    attacker.position.z - target.position.z,
  );
  if (d > range) return false;
  const ap = projectToLane(attacker.lane, attacker.position);
  const tp = projectToLane(target.lane, target.position);
  if (ap.dist > RANGED_OFFROAD_MAX && tp.dist > RANGED_OFFROAD_MAX) {
    if (!isWalkableCorridor(attacker.position) || !isWalkableCorridor(target.position)) {
      return false;
    }
  }
  if (ap.dist > CORRIDOR_HALF_WIDTH + 2 || tp.dist > CORRIDOR_HALF_WIDTH + 2) {
    return false;
  }
  return true;
}

export function meleeChaseAllowed(
  player: PlayerState,
  target: { x: number; z: number },
  lane: Lane,
): boolean {
  const on = projectToLane(lane, player.position);
  const near = projectToLane(lane, target);
  if (on.dist <= MELEE_LEASH_OFF_ROUTE && near.dist <= MELEE_LEASH_OFF_ROUTE) return true;
  return on.dist <= MELEE_LEASH_OFF_ROUTE;
}

export function resetUnitAtSpawn(player: PlayerState): void {
  const sp = spawnPosition(player.team, player.lane);
  player.position.x = sp.x;
  player.position.z = sp.z;
  deleteNavigationMeta(player.id);
}

export function getMeta(id: string): RouteMeta | undefined {
  return metaByUnit.get(id);
}

export function touchStructureDestroyed(id: string): void {
  const m = metaByUnit.get(id);
  if (m) m.goalKey = "";
}