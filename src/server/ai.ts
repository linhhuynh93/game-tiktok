import { CLASS_STATS, FIELD, SIM_DT_MS } from "../shared/config.js";
import type { Lane, PlayerState, StructureState, Team } from "../shared/types.js";
import { effectiveAttack, damageToPlayer, damageToStructure } from "./combat.js";
import { pickStructureTarget } from "./structures.js";
import type { SpatialGrid } from "./spatial.js";

export type BotIntent = "attack" | "defend" | "lane" | "gate" | "core";

const intentByBot = new Map<string, { intent: BotIntent; lane: Lane }>();

function laneZ(lane: Lane): number {
  return FIELD.laneZ[lane];
}

function initIntent(id: string, lane: Lane): void {
  const intents: BotIntent[] = ["attack", "defend", "lane", "gate"];
  intentByBot.set(id, {
    intent: intents[Math.floor(Math.random() * intents.length)]!,
    lane,
  });
}

export function tickBot(
  bot: PlayerState,
  players: Map<string, PlayerState>,
  structures: StructureState[],
  grid: SpatialGrid,
  structureBatch: { structureId: string; amount: number }[],
  overrideIntent?: string,
): void {
  if (bot.status !== "alive") return;

  if (!intentByBot.has(bot.id)) {
    initIntent(bot.id, bot.lane);
  }
  const meta = intentByBot.get(bot.id)!;
  const external = overrideIntent?.toLowerCase();
  if (external === "attack" || external === "lane") meta.intent = "lane";
  if (external === "defend") meta.intent = "defend";
  if (external === "gate") meta.intent = "gate";
  if (external === "core") meta.intent = "core";

  const stats = CLASS_STATS[bot.class];
  const enemyTeam: Team = bot.team === "BLUE" ? "RED" : "BLUE";
  const forward = bot.team === "BLUE" ? 1 : -1;

  const enemy = grid.nearestEnemy(bot.position, bot.team, stats.range + 4);

  if (enemy) {
    const target = players.get(enemy.id);
    if (target && target.status === "alive") {
      const dist =
        Math.hypot(
          target.position.x - bot.position.x,
          target.position.z - bot.position.z,
        ) || 1;
      if (dist <= stats.range) {
        const dmg = damageToPlayer(effectiveAttack(bot), target.defense);
        target.hp -= dmg;
        if (target.hp <= 0) {
          target.hp = 0;
          target.status = "dead";
          bot.kills += 1;
          bot.score += 10;
        }
      } else {
        bot.position.x += (forward * stats.moveSpeed * SIM_DT_MS) / 1000;
        bot.position.z +=
          ((target.position.z - bot.position.z) / dist) *
          stats.moveSpeed *
          (SIM_DT_MS / 1000) *
          0.5;
      }
      grid.set({ id: bot.id, team: bot.team, position: bot.position });
      return;
    }
  }

  let structTarget: StructureState | null = null;
  switch (meta.intent) {
    case "gate":
      structTarget = pickStructureTarget(structures, bot.team, "gate");
      break;
    case "core":
      structTarget = pickStructureTarget(structures, bot.team, "core");
      break;
    case "defend": {
      const homeX = bot.team === "BLUE" ? FIELD.blueBaseX : FIELD.redBaseX;
      const distHome = Math.abs(bot.position.x - homeX);
      if (distHome > 25) {
        bot.position.x -= forward * stats.moveSpeed * (SIM_DT_MS / 1000);
      }
      grid.set({ id: bot.id, team: bot.team, position: bot.position });
      return;
    }
    default:
      structTarget =
        pickStructureTarget(structures, bot.team, "tower", meta.lane) ??
        pickStructureTarget(structures, bot.team, "gate");
  }

  if (structTarget) {
    const dx = structTarget.position.x - bot.position.x;
    const dz = structTarget.position.z - bot.position.z;
    const dist = Math.hypot(dx, dz) || 1;
    if (dist <= stats.range) {
      structureBatch.push({
        structureId: structTarget.id,
        amount: damageToStructure(effectiveAttack(bot)),
      });
    } else {
      bot.position.x += (dx / dist) * stats.moveSpeed * (SIM_DT_MS / 1000);
      bot.position.z += (dz / dist) * stats.moveSpeed * (SIM_DT_MS / 1000);
    }
  } else {
    bot.position.x += forward * stats.moveSpeed * (SIM_DT_MS / 1000);
    bot.position.z +=
      ((laneZ(meta.lane) - bot.position.z) * 0.1 * stats.moveSpeed * SIM_DT_MS) /
      1000;
  }

  bot.position.x = Math.max(FIELD.minX, Math.min(FIELD.maxX, bot.position.x));
  bot.position.z = Math.max(FIELD.minZ, Math.min(FIELD.maxZ, bot.position.z));
  grid.set({ id: bot.id, team: bot.team, position: bot.position });
}

export function clearBotIntents(): void {
  intentByBot.clear();
}