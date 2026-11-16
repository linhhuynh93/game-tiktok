import { BOT_POPULATION_OPTIONS, CLASSES, LANES } from "../shared/config.js";
import type {
  AdminAction,
  ClientMessage,
  LiveEvent,
  MatchPhase,
} from "../shared/types.js";

const MAX_JSON_BYTES = 64_000;
const MAX_ID_LEN = 128;

export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > MAX_JSON_BYTES) return null;
  try {
    const data = JSON.parse(raw) as unknown;
    if (!data || typeof data !== "object") return null;
    const msg = data as Record<string, unknown>;
    const type = msg.type;
    if (type === "join") {
      const team = typeof msg.team === "string" ? msg.team : undefined;
      const unitClass =
        typeof msg.unitClass === "string" ? msg.unitClass : undefined;
      const lane = typeof msg.lane === "string" ? msg.lane : undefined;
      return {
        type: "join",
        observeOnly: msg.observeOnly === true,
        displayName:
          typeof msg.displayName === "string"
            ? msg.displayName.slice(0, 48)
            : undefined,
        reconnectSessionId:
          typeof msg.reconnectSessionId === "string"
            ? msg.reconnectSessionId.slice(0, MAX_ID_LEN)
            : undefined,
        team:
          team === "BLUE" || team === "RED"
            ? team
            : undefined,
        unitClass:
          unitClass && (CLASSES as readonly string[]).includes(unitClass)
            ? (unitClass as import("../shared/types.js").UnitClass)
            : undefined,
        lane:
          lane && (LANES as readonly string[]).includes(lane)
            ? (lane as import("../shared/types.js").Lane)
            : undefined,
      };
    }
    if (type === "ping") {
      return {
        type: "ping",
        at: typeof msg.at === "number" && Number.isFinite(msg.at) ? msg.at : undefined,
      };
    }
    if (type === "spectator" && msg.payload && typeof msg.payload === "object") {
      const p = msg.payload as Record<string, unknown>;
      if (p.action === "ping") {
        return {
          type: "spectator",
          payload: {
            action: "ping",
            at: typeof p.at === "number" ? p.at : undefined,
          },
        };
      }
      if (p.action === "command" && typeof p.playerId === "string" && typeof p.text === "string") {
        return {
          type: "spectator",
          payload: {
            action: "command",
            playerId: p.playerId.slice(0, MAX_ID_LEN),
            text: p.text.slice(0, 200),
          },
        };
      }
      return null;
    }
    if (type === "admin" && msg.payload && typeof msg.payload === "object") {
      const p = msg.payload as Record<string, unknown>;
      const action = p.action;
      if (typeof action !== "string") return null;
      let payload: AdminAction | null = null;
      switch (action) {
        case "matchStart":
        case "matchReset":
        case "matchPause":
        case "matchResume":
        case "claimOwner":
          payload = { action };
          break;
        case "setBotPopulation":
          if (typeof p.count === "number" && Number.isFinite(p.count)) {
            payload = {
              action,
              count: p.count as import("../shared/types.js").BotPopulation,
            };
          }
          break;
        case "setDemoMode":
          if (typeof p.enabled === "boolean") payload = { action, enabled: p.enabled };
          break;
        case "injectMockEvent":
          if (p.event) {
            const ev = parseLiveEvent(p.event);
            if (ev) payload = { action, event: ev };
          }
          break;
      }
      if (!payload) return null;
      return {
        type: "admin",
        payload,
        ownerToken:
          typeof msg.ownerToken === "string"
            ? msg.ownerToken.slice(0, MAX_ID_LEN)
            : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function validateAdminAction(
  payload: AdminAction,
  phase: MatchPhase,
): string | null {
  switch (payload.action) {
    case "matchStart":
      if (phase === "finished") return "match_finished_reset_required";
      return null;
    case "matchReset":
    case "matchPause":
    case "matchResume":
    case "claimOwner":
    case "injectMockEvent":
      return null;
    case "setBotPopulation": {
      if (phase !== "lobby") return "bot_population_lobby_only";
      if (!(BOT_POPULATION_OPTIONS as readonly number[]).includes(payload.count)) {
        return "invalid_bot_count";
      }
      return null;
    }
    case "setDemoMode": {
      if (typeof payload.enabled !== "boolean") return "invalid_demo_flag";
      return null;
    }
    default:
      return "unknown_admin_action";
  }
}

export function parseLiveEvent(body: unknown): LiveEvent | null {
  if (!body || typeof body !== "object") return null;
  const o = body as Record<string, unknown>;
  const kind = o.kind;
  if (kind !== "comment" && kind !== "like" && kind !== "follow" && kind !== "gift") {
    return null;
  }
  const source = typeof o.source === "string" && o.source.length > 0 && o.source.length <= 32 ? o.source : null;
  const userId = typeof o.userId === "string" && o.userId.length > 0 && o.userId.length <= MAX_ID_LEN ? o.userId : null;
  if (!source || !userId) return null;
  const displayName =
    typeof o.displayName === "string" ? o.displayName.slice(0, 64) : "User";
  if (!userId || userId.length === 0) return null;

  const sliceId = (id: unknown): string | null =>
    typeof id === "string" && id.length > 0 && id.length <= MAX_ID_LEN
      ? id
      : null;

  if (kind === "comment") {
    const eventId = sliceId(o.eventId);
    const text = typeof o.text === "string" ? o.text.slice(0, 200) : null;
    if (!eventId || !text) return null;
    return { kind, source, eventId, userId, displayName, text };
  }
  if (kind === "like") {
    const eventId = sliceId(o.eventId);
    const countRaw = o.count;
    if (!eventId) return null;
    if (typeof countRaw !== "number" || !Number.isFinite(countRaw) || countRaw <= 0) return null;
    const count = Math.min(1000, Math.max(1, Math.floor(countRaw)));
    return { kind, source, eventId, userId, displayName, count };
  }
  if (kind === "follow") {
    const eventId = sliceId(o.eventId);
    if (!eventId) return null;
    return { kind, source, eventId, userId, displayName };
  }
  const giftName = typeof o.giftName === "string" ? o.giftName.slice(0, 64) : "gift";
  const diamondRaw = o.diamondValue;
  if (typeof diamondRaw === "number" && !Number.isFinite(diamondRaw)) return null;
  const diamondValue =
    typeof diamondRaw === "number"
      ? Math.min(1_000_000, Math.max(0, diamondRaw))
      : 1;
  if (o.comboId !== undefined && !sliceId(o.comboId)) return null;
  if (o.eventId !== undefined && !sliceId(o.eventId)) return null;
  const comboId = typeof o.comboId === "string" ? o.comboId : undefined;
  if (!o.eventId && !(comboId && o.comboFinal === true)) {
    if (!comboId) return null;
  }
  return {
    kind: "gift",
    source,
    eventId: typeof o.eventId === "string" ? o.eventId : undefined,
    comboId,
    comboFinal: o.comboFinal === true,
    userId,
    displayName,
    giftName,
    diamondValue,
  };
}