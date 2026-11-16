import { CLASS_STATS } from "../shared/config.js";
import type { PlayerState, StructureState, UnitClass } from "../shared/types.js";

export function effectiveAttack(player: PlayerState): number {
  let atk = player.attack;
  if (player.cooldowns.giftBuffMs > 0) {
    atk *= 1.25;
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

export function applyPlayerDamage(
  attacker: PlayerState,
  target: PlayerState,
  assistTrack: Map<string, Set<string>>,
): boolean {
  if (target.status !== "alive" || target.hp <= 0) return false;
  const raw = effectiveAttack(attacker);
  const dmg = damageToPlayer(raw, target.defense);
  target.hp -= dmg;
  let killed = false;
  if (target.hp <= 0) {
    target.hp = 0;
    target.status = "dead";
    attacker.kills += 1;
    attacker.score += 10;
    killed = true;
    for (const [pid, helpers] of assistTrack) {
      if (pid === attacker.id || pid === target.id) continue;
      if (helpers.has(target.id)) {
        const p = helpers as Set<string>;
        void p;
      }
    }
  } else {
    let set = assistTrack.get(attacker.id);
    if (!set) {
      set = new Set();
      assistTrack.set(attacker.id, set);
    }
    set.add(target.id);
  }
  return killed;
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
    cooldowns: { skillMs: 0, giftBuffMs: 0 },
    isBot: true,
  };
}

export function tryUseSkill(
  player: PlayerState,
  nearbyEnemies: PlayerState[],
  structures: StructureState[],
  structureBatch: { structureId: string; amount: number }[],
): void {
  if (player.status !== "alive" || player.cooldowns.skillMs > 0) return;
  const stats = CLASS_STATS[player.class];

  switch (player.class) {
    case "WARRIOR": {
      for (const e of nearbyEnemies) {
        if (e.status === "alive") {
          const dmg = damageToPlayer(effectiveAttack(player) * 1.4, e.defense);
          e.hp -= dmg;
          if (e.hp <= 0) {
            e.hp = 0;
            e.status = "dead";
            player.kills += 1;
            player.score += 12;
          }
        }
      }
      break;
    }
    case "ARCHER": {
      const target = nearbyEnemies[0];
      if (target) {
        const dmg = damageToPlayer(effectiveAttack(player) * 1.6, target.defense);
        target.hp -= dmg;
        if (target.hp <= 0) {
          target.hp = 0;
          target.status = "dead";
          player.kills += 1;
          player.score += 12;
        }
      }
      break;
    }
    case "MAGE": {
      for (const e of nearbyEnemies) {
        const dmg = damageToPlayer(effectiveAttack(player) * 0.9, e.defense);
        e.hp -= dmg;
        if (e.hp <= 0) {
          e.hp = 0;
          e.status = "dead";
          player.kills += 1;
        }
      }
      const struct = structures.find(
        (s) => s.team !== player.team && s.hp > 0 && s.vulnerable,
      );
      if (struct) {
        structureBatch.push({
          structureId: struct.id,
          amount: damageToStructure(effectiveAttack(player) * 1.2),
        });
      }
      break;
    }
    case "ENGINEER": {
      const allyStruct = structures.find(
        (s) => s.team === player.team && s.hp > 0 && s.hp < s.maxHp,
      );
      if (allyStruct) {
        allyStruct.hp = Math.min(
          allyStruct.maxHp,
          allyStruct.hp + Math.round(allyStruct.maxHp * 0.08),
        );
      }
      for (const e of nearbyEnemies) {
        const dmg = damageToPlayer(effectiveAttack(player) * 0.5, e.defense);
        e.hp -= dmg;
      }
      break;
    }
  }

  player.cooldowns.skillMs = stats.skillCooldownMs;
}