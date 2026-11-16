import {
  CLASS_STATS,
  ENGINEER_REPAIR_RADIUS,
  LIVE_EVENT_LIMITS,
  MAGE_NOVA_STRUCTURE_RANGE,
  MAX_ENERGY,
  SKILL_ENERGY_THRESHOLD,
} from "../shared/config.js";
import type {
  CombatVfxEvent,
  PlayerState,
  StructureState,
  UnitClass,
} from "../shared/types.js";

const ASSIST_WINDOW_MS = 8000;
const MAX_LEVEL = 20;

export interface AssistRecord {
  attackers: Map<string, number>;
  lastHitAt: number;
}

export function effectiveAttack(player: PlayerState): number {
  let atk = player.attack;
  if (player.cooldowns.giftBuffRemainingMs > 0) {
    atk *= LIVE_EVENT_LIMITS.giftBuffAttackMul;
  }
  return atk;
}

export function damageToPlayer(raw: number, targetDefense: number): number {
  const mitigated = raw * (100 / (100 + targetDefense));
  return Math.max(1, Math.round(mitigated));
}

export function damageToStructure(raw: number): number {
  return Math.max(1, Math.round(raw));
}

export function clampEnergy(player: PlayerState): void {
  player.energy = Math.max(0, Math.min(MAX_ENERGY, player.energy));
}

export function applyPlayerDamage(
  attacker: PlayerState,
  target: PlayerState,
  assistTrack: Map<string, AssistRecord>,
  now: number,
  vfx?: CombatVfxEvent[],
): boolean {
  if (target.status !== "alive" || target.hp <= 0) return false;
  const raw = effectiveAttack(attacker);
  const dmg = damageToPlayer(raw, target.defense);
  target.hp -= dmg;

  let record = assistTrack.get(target.id);
  if (!record) {
    record = { attackers: new Map(), lastHitAt: now };
    assistTrack.set(target.id, record);
  }
  record.attackers.set(attacker.id, now);
  record.lastHitAt = now;

  vfx?.push({
    id: `${now}-${attacker.id}-${target.id}`,
    at: now,
    kind: "hit",
    sourceId: attacker.id,
    targetId: target.id,
  });

  if (target.hp <= 0) {
    target.hp = 0;
    target.status = "dead";
    return true;
  }
  return false;
}

export function finalizeKill(
  killer: PlayerState,
  targetId: string,
  players: Map<string, PlayerState>,
  assistTrack: Map<string, AssistRecord>,
  now: number,
  bonusScore = 10,
): void {
  killer.kills += 1;
  killer.score += bonusScore;
  killer.level = Math.min(MAX_LEVEL, killer.level + Math.floor(bonusScore / 10));

  const record = assistTrack.get(targetId);
  if (!record) return;
  for (const [pid, lastAt] of record.attackers) {
    if (pid === killer.id) continue;
    if (now - lastAt > ASSIST_WINDOW_MS) continue;
    const p = players.get(pid);
    if (!p) continue;
    p.assists += 1;
    p.score += 3;
  }
  assistTrack.delete(targetId);
}

export function rollClass(): UnitClass {
  const classes = Object.keys(CLASS_STATS) as UnitClass[];
  return classes[Math.floor(Math.random() * classes.length)]!;
}

export function createBotPlayer(
  id: string,
  team: import("../shared/types.js").Team,
  unitClass: UnitClass,
  lane: import("../shared/types.js").Lane,
  x: number,
  z: number,
): PlayerState {
  const st = CLASS_STATS[unitClass];
  return {
    id,
    displayName: `Bot-${id.slice(-4)}`,
    team,
    class: unitClass,
    level: 1,
    hp: st.maxHp,
    maxHp: st.maxHp,
    attack: st.attack,
    defense: st.defense,
    energy: 0,
    kills: 0,
    assists: 0,
    score: 0,
    lane,
    status: "alive",
    position: { x, z },
    cooldowns: {
      attackMs: 0,
      skillMs: 0,
      giftBuffRemainingMs: 0,
      giftBuffCooldownMs: 0,
    },
    isBot: true,
  };
}

function distance2D(
  a: { x: number; z: number },
  b: { x: number; z: number },
): number {
  return Math.hypot(b.x - a.x, b.z - a.z);
}

function nearestEnemyStructureInRange(
  player: PlayerState,
  structures: StructureState[],
  range: number,
): StructureState | null {
  let best: StructureState | null = null;
  let bestD = range;
  for (const s of structures) {
    if (s.team === player.team || s.hp <= 0) continue;
    if (s.kind === "core" && !s.vulnerable) continue;
    const d = distance2D(player.position, s.position);
    if (d <= range && d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function nearestAllyStructureForRepair(
  player: PlayerState,
  structures: StructureState[],
  radius: number,
): StructureState | null {
  let best: StructureState | null = null;
  let bestD = radius;
  for (const s of structures) {
    if (s.team !== player.team || s.hp <= 0 || s.hp >= s.maxHp) continue;
    const d = distance2D(player.position, s.position);
    if (d <= radius && d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function tryUseSkill(
  player: PlayerState,
  nearbyEnemies: PlayerState[],
  structures: StructureState[],
  structureBatch: { structureId: string; amount: number; sourceId?: string }[],
  players: Map<string, PlayerState>,
  assistTrack: Map<string, AssistRecord>,
  now: number,
  forced: boolean,
  vfx?: CombatVfxEvent[],
): boolean {
  if (player.status !== "alive") return false;
  if (player.cooldowns.skillMs > 0) return false;
  if (player.energy < SKILL_ENERGY_THRESHOLD) return false;
  void forced;

  const stats = CLASS_STATS[player.class];
  player.energy = Math.max(0, player.energy - SKILL_ENERGY_THRESHOLD);

  switch (player.class) {
    case "WARRIOR": {
      const prevAtk = player.attack;
      player.attack *= 1.4;
      for (const e of nearbyEnemies) {
        if (e.status !== "alive") continue;
        if (applyPlayerDamage(player, e, assistTrack, now, vfx)) {
          finalizeKill(player, e.id, players, assistTrack, now, 12);
        }
      }
      player.attack = prevAtk;
      break;
    }
    case "ARCHER": {
      const target = nearbyEnemies[0];
      if (target && target.status === "alive") {
        const prevAtk = player.attack;
        player.attack *= 1.6;
        if (applyPlayerDamage(player, target, assistTrack, now, vfx)) {
          finalizeKill(player, target.id, players, assistTrack, now, 12);
        }
        player.attack = prevAtk;
      }
      break;
    }
    case "MAGE": {
      for (const e of nearbyEnemies) {
        if (e.status !== "alive") continue;
        const dmg = damageToPlayer(effectiveAttack(player) * 0.9, e.defense);
        e.hp -= dmg;
        if (e.hp <= 0) {
          e.hp = 0;
          e.status = "dead";
          finalizeKill(player, e.id, players, assistTrack, now, 10);
        }
      }
      const struct = nearestEnemyStructureInRange(
        player,
        structures,
        stats.range + MAGE_NOVA_STRUCTURE_RANGE,
      );
      if (struct) {
        structureBatch.push({
          structureId: struct.id,
          amount: damageToStructure(effectiveAttack(player) * 1.2),
          sourceId: player.id,
        });
      }
      break;
    }
    case "ENGINEER": {
      const allyStruct = nearestAllyStructureForRepair(
        player,
        structures,
        ENGINEER_REPAIR_RADIUS,
      );
      if (allyStruct) {
        allyStruct.hp = Math.min(
          allyStruct.maxHp,
          allyStruct.hp + Math.round(allyStruct.maxHp * 0.08),
        );
      }
      for (const e of nearbyEnemies) {
        if (e.status !== "alive") continue;
        const dmg = damageToPlayer(effectiveAttack(player) * 0.5, e.defense);
        e.hp -= dmg;
        if (e.hp <= 0) {
          e.hp = 0;
          e.status = "dead";
          finalizeKill(player, e.id, players, assistTrack, now, 10);
        }
      }
      break;
    }
  }

  player.cooldowns.skillMs = stats.skillCooldownMs;
  vfx?.push({
    id: `${now}-skill-${player.id}`,
    at: now,
    kind: "skill",
    sourceId: player.id,
  });
  return true;
}

export function tryBasicAttack(
  attacker: PlayerState,
  target: PlayerState,
  players: Map<string, PlayerState>,
  assistTrack: Map<string, AssistRecord>,
  now: number,
  vfx?: CombatVfxEvent[],
): boolean {
  if (attacker.cooldowns.attackMs > 0) return false;
  const stats = CLASS_STATS[attacker.class];
  const killed = applyPlayerDamage(attacker, target, assistTrack, now, vfx);
  if (killed) {
    finalizeKill(attacker, target.id, players, assistTrack, now);
  }
  attacker.cooldowns.attackMs = stats.attackMs;
  return true;
}