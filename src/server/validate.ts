import { BOT_POPULATION_OPTIONS } from "../shared/config.js";
import type {
  AdminAction,
  ClientMessage,
  LiveEvent,
} from "../shared/types.js";

const MAX_JSON_BYTES = 64_000;

export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > MAX_JSON_BYTES) return null;
  try {
    const data = JSON.parse(raw) as unknown;
    if (!data || typeof data !== "object") return null;
    const msg = data as Record<string, unknown>;
    const type = msg.type;
    if (type === "join") {
      return {
        type: "join",
        displayName:
          typeof msg.displayName === "string"
            ? msg.displayName.slice(0, 48)
            : undefined,
        reconnectSessionId:
          typeof msg.reconnectSessionId === "string"
            ? msg.reconnectSessionId.slice(0, 64)
            : undefined,
      };
    }
    if (type === "ping") {
      return {
        type: "ping",
        at: typeof msg.at === "number" ? msg.at : undefined,
      };
    }
    if (type === "spectator" && msg.payload && typeof msg.payload === "object") {
      const p = msg.payload as Record<string, unknown>;
      if (p.action === "ping") {
        return { type: "spectator", payload: { action: "ping", at: typeof p.at === "number" ? p.at : undefined } };
      }
      if (p.action === "command" && typeof p.playerId === "string" && typeof p.text === "string") {
        return {
          type: "spectator",
          payload: {
            action: "command",
            playerId: p.playerId.slice(0, 64),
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
          if (typeof p.count === "number") payload = { action, count: p.count as AdminAction extends { action: "setBotPopulation" } ? AdminAction["count"] : never };
          break;
        case "setDemoMode":
          if (typeof p.enabled === "boolean") payload = { action, enabled: p.enabled };
          break;
      }
      if (!payload) return null;
      return {
        type: "admin",
        payload,
        ownerToken:
          typeof msg.ownerToken === "string"
            ? msg.ownerToken.slice(0, 128)
            : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function validateAdminAction(payload: AdminAction): string | null {
  switch (payload.action) {
    case "matchStart":
    case "matchReset":
    case "matchPause":
    case "matchResume":
    case "claimOwner":
      return null;
    case "setBotPopulation": {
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
  const source = typeof o.source === "string" ? o.source.slice(0, 32) : "mock";
  const userId = typeof o.userId === "string" ? o.userId.slice(0, 64) : null;
  const displayName =
    typeof o.displayName === "string" ? o.displayName.slice(0, 64) : "User";
  if (!userId) return null;

  if (kind === "comment") {
    const eventId = typeof o.eventId === "string" ? o.eventId : null;
    const text = typeof o.text === "string" ? o.text.slice(0, 200) : null;
    if (!eventId || !text) return null;
    return { kind, source, eventId, userId, displayName, text };
  }
  if (kind === "like") {
    const eventId = typeof o.eventId === "string" ? o.eventId : null;
    const count = typeof o.count === "number" ? Math.min(1000, Math.max(1, o.count)) : 1;
    if (!eventId) return null;
    return { kind, source, eventId, userId, displayName, count };
  }
  if (kind === "follow") {
    const eventId = typeof o.eventId === "string" ? o.eventId : null;
    if (!eventId) return null;
    return { kind, source, eventId, userId, displayName };
  }
  const giftName = typeof o.giftName === "string" ? o.giftName.slice(0, 64) : "gift";
  const diamondValue =
    typeof o.diamondValue === "number" ? Math.min(1_000_000, Math.max(0, o.diamondValue)) : 1;
  return {
    kind: "gift",
    source,
    eventId: typeof o.eventId === "string" ? o.eventId : undefined,
    comboId: typeof o.comboId === "string" ? o.comboId : undefined,
    comboFinal: o.comboFinal === true,
    userId,
    displayName,
    giftName,
    diamondValue,
  };
}