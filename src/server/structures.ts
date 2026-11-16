import {
  LANES,
  STRUCTURE_MAX_HP,
  TOWERS_PER_LANE,
  TEAMS,
} from "../shared/config.js";
import {
  pointAt,
  projectToLane,
  structureCorePos,
  structureGatePos,
  structureTowerPos,
} from "../shared/battlefield.js";
import type { Lane, StructureState, Team } from "../shared/types.js";

export function createInitialStructures(): StructureState[] {
  const structures: StructureState[] = [];

  for (const team of TEAMS) {
    const corePos = structureCorePos(team);
    const gatePos = structureGatePos(team);

    structures.push({
      id: `${team}-gate`,
      team,
      kind: "gate",
      hp: STRUCTURE_MAX_HP.gate,
      maxHp: STRUCTURE_MAX_HP.gate,
      position: { x: gatePos.x, z: gatePos.z },
      vulnerable: true,
    });

    structures.push({
      id: `${team}-core`,
      team,
      kind: "core",
      hp: STRUCTURE_MAX_HP.core,
      maxHp: STRUCTURE_MAX_HP.core,
      position: { x: corePos.x, z: corePos.z },
      vulnerable: false,
    });

    for (const lane of LANES) {
      for (let t = 0; t < TOWERS_PER_LANE; t++) {
        const tier = (TOWERS_PER_LANE === 1 ? 0 : t === 0 ? 0 : 1) as 0 | 1;
        const pos = structureTowerPos(team, lane, tier);
        structures.push({
          id: `${team}-tower-${lane}-${t}`,
          team,
          kind: "tower",
          lane,
          hp: STRUCTURE_MAX_HP.tower,
          maxHp: STRUCTURE_MAX_HP.tower,
          position: { x: pos.x, z: pos.z },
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

function towerProgressOnLane(lane: Lane, pos: { x: number; z: number }): number {
  return projectToLane(lane, pos).t;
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
      return gate;
    }
    const core = enemy.find((s) => s.kind === "core" && s.vulnerable);
    return core && core.hp > 0 ? core : null;
  }
  const towers = enemy.filter(
    (s) => s.kind === "tower" && (!lane || s.lane === lane),
  );
  towers.sort((a, b) => {
    const ta = a.lane ? towerProgressOnLane(a.lane, a.position) : 0.5;
    const tb = b.lane ? towerProgressOnLane(b.lane, b.position) : 0.5;
    return attackingTeam === "BLUE" ? ta - tb : tb - ta;
  });
  if (towers[0]) return towers[0];
  if (gate && gate.hp > 0) return gate;
  const core = enemy.find((s) => s.kind === "core" && s.vulnerable);
  return core && core.hp > 0 ? core : null;
}

export function normalizeAudienceKey(source: string, userId: string): string {
  return JSON.stringify([source, userId]);
}