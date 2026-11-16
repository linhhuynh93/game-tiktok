import {
  FIELD,
  LANES,
  STRUCTURE_MAX_HP,
  STRUCTURE_OFFSETS,
  TOWERS_PER_LANE,
  TEAMS,
} from "../shared/config.js";
import type { StructureState, Team } from "../shared/types.js";

/** X offset from base toward map center (gate/tower in front of core). */
function towardCenterOffset(team: Team): number {
  return team === "BLUE" ? STRUCTURE_OFFSETS.gateTowardCenter : -STRUCTURE_OFFSETS.gateTowardCenter;
}

function towerOffset(team: Team): number {
  return team === "BLUE"
    ? STRUCTURE_OFFSETS.towerTowardCenter
    : -STRUCTURE_OFFSETS.towerTowardCenter;
}

export function createInitialStructures(): StructureState[] {
  const structures: StructureState[] = [];

  for (const team of TEAMS) {
    const baseX = team === "BLUE" ? FIELD.blueBaseX : FIELD.redBaseX;

    structures.push({
      id: `${team}-gate`,
      team,
      kind: "gate",
      hp: STRUCTURE_MAX_HP.gate,
      maxHp: STRUCTURE_MAX_HP.gate,
      position: { x: baseX + towardCenterOffset(team), z: 0 },
      vulnerable: true,
    });

    structures.push({
      id: `${team}-core`,
      team,
      kind: "core",
      hp: STRUCTURE_MAX_HP.core,
      maxHp: STRUCTURE_MAX_HP.core,
      position: { x: baseX, z: 0 },
      vulnerable: false,
    });

    for (const lane of LANES) {
      for (let t = 0; t < TOWERS_PER_LANE; t++) {
        structures.push({
          id: `${team}-tower-${lane}-${t}`,
          team,
          kind: "tower",
          lane,
          hp: STRUCTURE_MAX_HP.tower,
          maxHp: STRUCTURE_MAX_HP.tower,
          position: {
            x: baseX + towerOffset(team),
            z: FIELD.laneZ[lane],
          },
          vulnerable: true,
        });
      }
    }
  }

  refreshStructureVulnerability(structures);
  return structures;
}

export function refreshStructureVulnerability(structures: StructureState[]): void {
  for (const team of TEAMS) {
    const gate = structures.find((s) => s.team === team && s.kind === "gate");
    const core = structures.find((s) => s.team === team && s.kind === "core");
    const gateDown = !gate || gate.hp <= 0;
    if (core) {
      core.vulnerable = gateDown;
    }
  }
}

export interface StructureDamageBatch {
  structureId: string;
  amount: number;
  sourceId?: string;
}

/** Apply all structure damage for one tick; simultaneous core zero → both teams checked after batch. */
export function applyStructureDamageBatch(
  structures: StructureState[],
  batch: StructureDamageBatch[],
): void {
  const byId = new Map(structures.map((s) => [s.id, s]));

  for (const hit of batch) {
    const s = byId.get(hit.structureId);
    if (!s || hit.amount <= 0) continue;
    if (!s.vulnerable && s.kind === "core") continue;
    if (s.hp <= 0) continue;
    s.hp = Math.max(0, s.hp - hit.amount);
  }

  refreshStructureVulnerability(structures);
}

export function enemyStructuresForTeam(
  structures: StructureState[],
  attackingTeam: Team,
): StructureState[] {
  const enemy: Team = attackingTeam === "BLUE" ? "RED" : "BLUE";
  return structures.filter((s) => s.team === enemy && s.hp > 0);
}

export function pickStructureTarget(
  structures: StructureState[],
  attackingTeam: Team,
  prefer: "gate" | "core" | "tower",
  lane?: string,
): StructureState | null {
  const enemy = enemyStructuresForTeam(structures, attackingTeam);
  const gate = enemy.find((s) => s.kind === "gate");

  if (prefer === "gate") {
    if (gate && gate.hp > 0) return gate;
    const core = enemy.find((s) => s.kind === "core" && s.vulnerable);
    if (core && core.hp > 0) return core;
    return null;
  }
  if (prefer === "core") {
    if (gate && gate.hp > 0) {
      prefer = "gate";
      return gate;
    }
    const core = enemy.find((s) => s.kind === "core" && s.vulnerable);
    return core && core.hp > 0 ? core : null;
  }
  const towers = enemy.filter(
    (s) => s.kind === "tower" && (!lane || s.lane === lane),
  );
  towers.sort((a, b) => a.hp - b.hp);
  if (towers[0]) return towers[0];
  if (gate && gate.hp > 0) return gate;
  const core = enemy.find((s) => s.kind === "core" && s.vulnerable);
  return core && core.hp > 0 ? core : null;
}

export function normalizeAudienceKey(source: string, userId: string): string {
  return JSON.stringify([source, userId]);
}