/**
 * MOBA battlefield — shared lane curves, structures, river, and navigation graph.
 * Client terrain and server simulation must use these helpers only.
 */

export type BfLane = "TOP" | "MID" | "BOT";
export type BfTeam = "BLUE" | "RED";
type Lane = BfLane;
type Team = BfTeam;

export const BF = {
  minX: -120,
  maxX: 120,
  minZ: -60,
  maxZ: 60,
} as const;

export const BASE = {
  BLUE: { x: -100, z: -48 },
  RED: { x: 100, z: 48 },
} as const;

/** Sparse control points (BLUE base → RED base). Curves are resampled identically everywhere. */
const LANE_CTRL: Record<Lane, ReadonlyArray<{ x: number; z: number }>> = {
  TOP: [
    { x: -100, z: -48 },
    { x: -102, z: -15 },
    { x: -101, z: 20 },
    { x: -94, z: 43 },
    { x: -65, z: 49 },
    { x: 0, z: 49 },
    { x: 65, z: 49 },
    { x: 100, z: 48 },
  ],
  MID: [
    { x: -100, z: -48 },
    { x: -75, z: -35 },
    { x: -40, z: -20 },
    { x: 0, z: 0 },
    { x: 40, z: 20 },
    { x: 75, z: 35 },
    { x: 100, z: 48 },
  ],
  BOT: [
    { x: -100, z: -48 },
    { x: -65, z: -49 },
    { x: 0, z: -49 },
    { x: 65, z: -49 },
    { x: 94, z: -43 },
    { x: 101, z: -20 },
    { x: 102, z: 15 },
    { x: 100, z: 48 },
  ],
};

export const RIVER_CTRL: ReadonlyArray<{ x: number; z: number }> = [
  { x: -70, z: 58 },
  { x: -46, z: 37 },
  { x: -15, z: 15 },
  { x: 0, z: 0 },
  { x: 15, z: -15 },
  { x: 46, z: -37 },
  { x: 70, z: -58 },
];

/** Jungle shortcut junctions (walkable connectors between lanes). */
const JUNGLE_LINKS: ReadonlyArray<{ id: string; x: number; z: number; lanes: Lane[] }> = [
  { id: "j-blue", x: -88, z: -22, lanes: ["TOP", "MID", "BOT"] },
  { id: "j-mid", x: 0, z: 0, lanes: ["TOP", "MID", "BOT"] },
  { id: "j-red", x: 88, z: 22, lanes: ["TOP", "MID", "BOT"] },
  { id: "j-top-mid", x: -48, z: 38, lanes: ["TOP", "MID"] },
  { id: "j-mid-bot", x: -48, z: -38, lanes: ["MID", "BOT"] },
  { id: "j-top-outer", x: 52, z: 42, lanes: ["TOP", "MID"] },
  { id: "j-bot-outer", x: 52, z: -42, lanes: ["MID", "BOT"] },
];

export const LANE_SAMPLES = 64;
export const CORRIDOR_HALF_WIDTH = 9;
export const MELEE_LEASH_OFF_ROUTE = 11;
export const RANGED_OFFROAD_MAX = 6;

const laneCache: Partial<Record<Lane, { x: number; z: number }[]>> = {};
const laneLenCache: Partial<Record<Lane, number[]>> = {};
let riverSampled: { x: number; z: number }[] | null = null;

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function sampleCentripetal(
  ctrl: ReadonlyArray<{ x: number; z: number }>,
  segments: number,
): { x: number; z: number }[] {
  if (ctrl.length < 2) return [...ctrl];
  const out: { x: number; z: number }[] = [];
  const n = ctrl.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)]!;
    const p1 = ctrl[i]!;
    const p2 = ctrl[i + 1]!;
    const p3 = ctrl[Math.min(n - 1, i + 2)]!;
    const steps = Math.max(4, Math.floor(segments / (n - 1)));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push({
        x: catmull(p0.x, p1.x, p2.x, p3.x, t),
        z: catmull(p0.z, p1.z, p2.z, p3.z, t),
      });
    }
  }
  out.push({ ...ctrl[n - 1]! });
  return out;
}

function cumulLengths(pts: { x: number; z: number }[]): number[] {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    acc.push(acc[i - 1]! + Math.hypot(b.x - a.x, b.z - a.z));
  }
  return acc;
}

function getLanePolyline(lane: Lane): { x: number; z: number }[] {
  if (!laneCache[lane]) {
    laneCache[lane] = sampleCentripetal(LANE_CTRL[lane], LANE_SAMPLES);
    laneLenCache[lane] = cumulLengths(laneCache[lane]!);
  }
  return laneCache[lane]!;
}

function getLaneLengths(lane: Lane): number[] {
  getLanePolyline(lane);
  return laneLenCache[lane]!;
}

export function lanePolyline(lane: Lane): ReadonlyArray<{ x: number; z: number }> {
  return getLanePolyline(lane);
}

export function riverPolyline(): ReadonlyArray<{ x: number; z: number }> {
  if (!riverSampled) riverSampled = sampleCentripetal(RIVER_CTRL, 48);
  return riverSampled;
}

/** t ∈ [0,1] from BLUE base to RED base along lane centerline. */
export function pointAt(lane: Lane, t: number): { x: number; z: number } {
  const pts = getLanePolyline(lane);
  const lens = getLaneLengths(lane);
  const total = lens[lens.length - 1]! || 1;
  const target = Math.max(0, Math.min(1, t)) * total;
  let i = 1;
  while (i < lens.length && lens[i]! < target) i++;
  const i0 = Math.max(0, i - 1);
  const segLen = (lens[i] ?? total) - lens[i0]!;
  const frac = segLen > 1e-6 ? (target - lens[i0]!) / segLen : 0;
  const a = pts[i0]!;
  const b = pts[Math.min(pts.length - 1, i)]!;
  return { x: a.x + (b.x - a.x) * frac, z: a.z + (b.z - a.z) * frac };
}

export function tangentAt(lane: Lane, t: number): { x: number; z: number } {
  const eps = 0.008;
  const a = pointAt(lane, Math.max(0, t - eps));
  const b = pointAt(lane, Math.min(1, t + eps));
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  return { x: dx / len, z: dz / len };
}

/** Closest point on lane + parameter t and lateral distance. */
export function projectToLane(
  lane: Lane,
  pos: { x: number; z: number },
): { x: number; z: number; t: number; dist: number } {
  const pts = getLanePolyline(lane);
  const lens = getLaneLengths(lane);
  const total = lens[lens.length - 1]! || 1;
  let best = { x: pts[0]!.x, z: pts[0]!.z, t: 0, dist: Infinity };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const seg2 = abx * abx + abz * abz || 1;
    let u = ((pos.x - a.x) * abx + (pos.z - a.z) * abz) / seg2;
    u = Math.max(0, Math.min(1, u));
    const px = a.x + abx * u;
    const pz = a.z + abz * u;
    const d = Math.hypot(pos.x - px, pos.z - pz);
  const segT = (lens[i - 1]! + u * (lens[i]! - lens[i - 1]!)) / total;
    if (d < best.dist) best = { x: px, z: pz, t: segT, dist: d };
  }
  return best;
}

export function spawnPosition(team: Team, lane: Lane): { x: number; z: number } {
  const t = team === "BLUE" ? 0.04 : 0.96;
  const p = pointAt(lane, t);
  const tang = tangentAt(lane, t);
  const side = team === "BLUE" ? 1 : -1;
  return {
    x: p.x + tang.z * side * 2.5,
    z: p.z - tang.x * side * 2.5,
  };
}

export function structureCorePos(team: Team): { x: number; z: number } {
  return team === "BLUE" ? { ...BASE.BLUE } : { ...BASE.RED };
}

export function structureGatePos(team: Team): { x: number; z: number } {
  return pointAt("MID", team === "BLUE" ? 0.07 : 0.93);
}

/** tier 0 = inner (near base), 1 = forward (toward river). */
export function structureTowerPos(team: Team, lane: Lane, tier: 0 | 1): { x: number; z: number } {
  const innerT = team === "BLUE" ? 0.14 : 0.86;
  const forwardT = team === "BLUE" ? 0.32 : 0.68;
  const t = tier === 0 ? innerT : forwardT;
  return pointAt(lane, t);
}

export function laneLabelAnchor(lane: Lane): { x: number; z: number } {
  if (lane === "TOP") return pointAt("TOP", 0.38);
  if (lane === "BOT") return pointAt("BOT", 0.38);
  return pointAt("MID", 0.5);
}

export function isWalkableCorridor(pos: { x: number; z: number }, lane?: Lane): boolean {
  const lanes: Lane[] = lane ? [lane] : ["TOP", "MID", "BOT"];
  for (const ln of lanes) {
    if (projectToLane(ln, pos).dist <= CORRIDOR_HALF_WIDTH) return true;
  }
  for (const j of JUNGLE_LINKS) {
    if (Math.hypot(pos.x - j.x, pos.z - j.z) <= CORRIDOR_HALF_WIDTH * 0.85) return true;
  }
  return false;
}

export function decorAllowed(pos: { x: number; z: number }): boolean {
  if (!isWalkableCorridor(pos)) {
    for (const ln of ["TOP", "MID", "BOT"] as Lane[]) {
      if (projectToLane(ln, pos).dist < CORRIDOR_HALF_WIDTH + 4) return false;
    }
    const coreB = BASE.BLUE;
    const coreR = BASE.RED;
    if (Math.hypot(pos.x - coreB.x, pos.z - coreB.z) < 18) return false;
    if (Math.hypot(pos.x - coreR.x, pos.z - coreR.z) < 18) return false;
    return true;
  }
  return false;
}

// --- Navigation graph (built once) ---

export interface NavNode {
  id: string;
  x: number;
  z: number;
  lane?: Lane;
  laneT?: number;
}

export interface NavEdge {
  a: string;
  b: string;
  w: number;
}

let navNodes: NavNode[] = [];
let navEdges: NavEdge[] = [];
let navAdj: Map<string, { id: string; w: number }[]> = new Map();

function dist(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function addEdge(a: string, b: string, w?: number): void {
  const na = navNodes.find((n) => n.id === a);
  const nb = navNodes.find((n) => n.id === b);
  if (!na || !nb) return;
  const weight = w ?? dist(na, nb);
  navEdges.push({ a, b, w: weight });
  navEdges.push({ a: b, b: a, w: weight });
  if (!navAdj.has(a)) navAdj.set(a, []);
  if (!navAdj.has(b)) navAdj.set(b, []);
  navAdj.get(a)!.push({ id: b, w: weight });
  navAdj.get(b)!.push({ id: a, w: weight });
}

export function buildNavigationGraph(): void {
  if (navNodes.length > 0) return;
  navNodes = [];
  navEdges = [];
  navAdj = new Map();

  for (const lane of ["TOP", "MID", "BOT"] as Lane[]) {
    const pts = getLanePolyline(lane);
    const lens = getLaneLengths(lane);
    const total = lens[lens.length - 1]! || 1;
    const step = Math.max(3, Math.floor(pts.length / 14));
    for (let i = 0; i < pts.length; i += step) {
      const p = pts[i]!;
      const id = `${lane}-${i}`;
      navNodes.push({
        id,
        x: p.x,
        z: p.z,
        lane,
        laneT: (lens[i] ?? 0) / total,
      });
    }
    const last = pts.length - 1;
    if (last % step !== 0) {
      const p = pts[last]!;
      navNodes.push({
        id: `${lane}-end`,
        x: p.x,
        z: p.z,
        lane,
        laneT: 1,
      });
    }
  }

  for (const j of JUNGLE_LINKS) {
    navNodes.push({ id: j.id, x: j.x, z: j.z });
  }

  const byLane = (lane: Lane) =>
    navNodes.filter((n) => n.lane === lane).sort((a, b) => (a.laneT ?? 0) - (b.laneT ?? 0));

  for (const lane of ["TOP", "MID", "BOT"] as Lane[]) {
    const chain = byLane(lane);
    for (let i = 0; i < chain.length - 1; i++) {
      addEdge(chain[i]!.id, chain[i + 1]!.id);
    }
  }

  for (const j of JUNGLE_LINKS) {
    let best: { id: string; d: number }[] = [];
    for (const n of navNodes) {
      if (!n.lane) continue;
      if (!j.lanes.includes(n.lane)) continue;
      const d = dist(j, n);
      best.push({ id: n.id, d });
    }
    best.sort((a, b) => a.d - b.d);
    for (const hit of best.slice(0, 2)) {
      addEdge(j.id, hit.id);
    }
  }
}

function nearestNode(pos: { x: number; z: number }): NavNode {
  buildNavigationGraph();
  let best = navNodes[0]!;
  let bd = Infinity;
  for (const n of navNodes) {
    const d = dist(pos, n);
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}

const pathCache = new Map<string, { x: number; z: number }[]>();

function cacheKey(from: string, to: string): string {
  return `${from}|${to}`;
}

export function dijkstraPath(
  from: { x: number; z: number },
  to: { x: number; z: number },
): { x: number; z: number }[] {
  buildNavigationGraph();
  const start = nearestNode(from);
  const goal = nearestNode(to);
  if (start.id === goal.id) return [{ x: to.x, z: to.z }];

  const ck = cacheKey(start.id, goal.id);
  const cached = pathCache.get(ck);
  if (cached) {
    return [{ x: from.x, z: from.z }, ...cached, { x: to.x, z: to.z }];
  }

  const distMap = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const open = new Set(navNodes.map((n) => n.id));
  for (const n of navNodes) {
    distMap.set(n.id, Infinity);
    prev.set(n.id, null);
  }
  distMap.set(start.id, 0);

  while (open.size > 0) {
    let u: string | null = null;
    let bestD = Infinity;
    for (const id of open) {
      const d = distMap.get(id) ?? Infinity;
      if (d < bestD) {
        bestD = d;
        u = id;
      }
    }
    if (u === null || bestD === Infinity) break;
    if (u === goal.id) break;
    open.delete(u);
    for (const e of navAdj.get(u) ?? []) {
      if (!open.has(e.id)) continue;
      const alt = bestD + e.w;
      if (alt < (distMap.get(e.id) ?? Infinity)) {
        distMap.set(e.id, alt);
        prev.set(e.id, u);
      }
    }
  }

  const rev: string[] = [];
  let cur: string | null = goal.id;
  while (cur) {
    rev.push(cur);
    cur = prev.get(cur) ?? null;
    if (cur === start.id) {
      rev.push(start.id);
      break;
    }
  }
  if (!rev.includes(start.id)) {
    return [{ x: from.x, z: from.z }, { x: to.x, z: to.z }];
  }
  rev.reverse();
  const waypoints = rev
    .map((id) => navNodes.find((n) => n.id === id)!)
    .filter(Boolean)
    .map((n) => ({ x: n.x, z: n.z }));

  if (waypoints.length >= 2) {
    pathCache.set(ck, waypoints.slice(1));
  }
  return [{ x: from.x, z: from.z }, ...waypoints, { x: to.x, z: to.z }];
}

export function laneAdvanceGoal(team: Team, lane: Lane): { x: number; z: number } {
  const t = team === "BLUE" ? 0.92 : 0.08;
  return pointAt(lane, t);
}

export function defendGoal(team: Team, lane: Lane): { x: number; z: number } {
  return structureTowerPos(team, lane, 0);
}

/** Deterministic formation offset in corridor (meters). */
export function formationOffset(unitId: string, lane: Lane, t: number): { x: number; z: number } {
  let h = 0;
  for (let i = 0; i < unitId.length; i++) h = (h * 31 + unitId.charCodeAt(i)) | 0;
  const tang = tangentAt(lane, t);
  const side = ((h >>> 0) % 1000) / 1000 - 0.5;
  const along = (((h >>> 10) % 1000) / 1000 - 0.5) * 0.6;
  const perpX = tang.z;
  const perpZ = -tang.x;
  const mag = Math.min(2.8, Math.abs(side) * 5);
  return {
    x: perpX * side * mag * 2 + tang.x * along * 1.2,
    z: perpZ * side * mag * 2 + tang.z * along * 1.2,
  };
}

export function clearPathCache(): void {
  pathCache.clear();
}

buildNavigationGraph();