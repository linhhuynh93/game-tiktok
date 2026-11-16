import { CLASSES, LANES } from "../shared/config.js";
import type { Lane, PlayerState } from "../shared/types.js";

export type ParsedCommand =
  | { kind: "ATTACK" }
  | { kind: "DEFEND" }
  | { kind: "LANE"; lane: Lane }
  | { kind: "GATE" }
  | { kind: "CORE" }
  | { kind: "SKILL" };

export function normalizeCommandText(text: string): string {
  let t = text.trim();
  if (t.startsWith("!")) {
    t = t.slice(1).trim();
  }
  return t.toUpperCase();
}

const LANE_MAP: Record<string, Lane> = {
  TOP: "TOP",
  MID: "MID",
  BOT: "BOT",
  MIDDLE: "MID",
};

export function parseSpectatorCommand(text: string): ParsedCommand | null {
  const parts = normalizeCommandText(text).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;

  const head = parts[0]!;
  if (head === "ATTACK") return { kind: "ATTACK" };
  if (head === "DEFEND") return { kind: "DEFEND" };
  if (head === "GATE") return { kind: "GATE" };
  if (head === "CORE") return { kind: "CORE" };
  if (head === "SKILL") return { kind: "SKILL" };

  const lane = LANE_MAP[head];
  if (lane && LANES.includes(lane)) {
    return { kind: "LANE", lane };
  }
  if (head === "LANE" && parts[1]) {
    const l = LANE_MAP[parts[1]!];
    if (l) return { kind: "LANE", lane: l };
  }

  return null;
}

export function applyCommandToPlayer(
  player: PlayerState,
  cmd: ParsedCommand,
  onIntent?: (id: string, intent: string) => void,
): boolean {
  switch (cmd.kind) {
    case "ATTACK":
      onIntent?.(player.id, "attack");
      return true;
    case "DEFEND":
      onIntent?.(player.id, "defend");
      return true;
    case "GATE":
      onIntent?.(player.id, "gate");
      return true;
    case "CORE":
      onIntent?.(player.id, "core");
      return true;
    case "LANE":
      player.lane = cmd.lane;
      onIntent?.(player.id, "lane");
      return true;
    case "SKILL":
      return true;
    default:
      return false;
  }
}

export function isValidClass(c: string): c is import("../shared/types.js").UnitClass {
  return (CLASSES as readonly string[]).includes(c);
}