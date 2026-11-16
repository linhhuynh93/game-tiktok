import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import {
  MAX_WS_CONNECTIONS,
  PROTOCOL_VERSION,
  RATE_LIMITS,
  WS_MAX_PAYLOAD_BYTES,
} from "../shared/config.js";
import type { ServerMessage } from "../shared/types.js";
import type { LiveEventProcessor } from "./events.js";
import type { MatchEngine } from "./match.js";
import { RateLimiter } from "./rate-limit.js";
import {
  bindConnection,
  claimOwner,
  createSession,
  getSessionForConnection,
  isOwner,
  releaseOwnerIfSession,
  sessionCount,
  touchSession,
  unbindConnection,
} from "./sessions.js";
import { parseClientMessage, validateAdminAction } from "./validate.js";

export interface WsBridge {
  broadcastSnapshot(snapshot: ServerMessage & { type: "snapshot" }): void;
}

function safeSend(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  if (ws.bufferedAmount > 512_000) {
    return;
  }
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    /* closed */
  }
}

export function isLocalOrigin(origin: string): boolean {
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    if (host !== "localhost" && host !== "127.0.0.1" && host !== "[::1]") {
      return false;
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    return true;
  } catch {
    return false;
  }
}

export function isLocalHostHeader(host: string | undefined): boolean {
  if (!host) return true;
  try { return isLocalOrigin(`http://${host}`); } catch { return false; }
}

export function attachWebSocketServer(
  server: import("node:http").Server,
  match: MatchEngine,
  liveEvents: LiveEventProcessor,
): WsBridge {
  const wss = new WebSocketServer({
    server,
    path: "/ws",
    maxPayload: WS_MAX_PAYLOAD_BYTES,
  });
  const preJoinLimiter = new RateLimiter(
    RATE_LIMITS.wsMessagesPerSecond,
    1000,
    MAX_WS_CONNECTIONS * 2,
  );
  const msgLimiter = new RateLimiter(
    RATE_LIMITS.wsMessagesPerSecond,
    1000,
    MAX_WS_CONNECTIONS * 2,
  );
  const clients = new Set<WebSocket>();

  wss.on("connection", (ws, req: IncomingMessage) => {
    ws.on("error", () => {
      unbindConnection(ws);
      clients.delete(ws);
    });

    if (clients.size >= MAX_WS_CONNECTIONS) {
      safeSend(ws, {
        type: "error",
        code: "capacity",
        message: "Connection limit reached",
      });
      ws.close();
      return;
    }

    const origin = req.headers.origin;
    if (origin && !isLocalOrigin(origin)) {
      safeSend(ws, {
        type: "error",
        code: "origin",
        message: "Origin not allowed",
      });
      ws.close();
      return;
    }
    if (!isLocalHostHeader(req.headers.host)) {
      safeSend(ws, {
        type: "error",
        code: "host",
        message: "Host not allowed",
      });
      ws.close();
      return;
    }

    clients.add(ws);
    const connectionKey = randomUUID();

    ws.on("message", (data) => {
      try {
      const bound = getSessionForConnection(ws);
      const key = bound?.sessionId ?? `anon:${connectionKey}`;
      const limiter = bound ? msgLimiter : preJoinLimiter;
      if (!limiter.allow(key)) {
        safeSend(ws, {
          type: "error",
          code: "rate",
          message: "Too many messages",
        });
        return;
      }

      const raw = typeof data === "string" ? data : data.toString("utf8");
      const msg = parseClientMessage(raw);
      if (!msg) {
        safeSend(ws, {
          type: "error",
          code: "invalid",
          message: "Malformed message",
        });
        return;
      }

      const now = Date.now();

      if (msg.type === "join") {
        const session = bound ?? createSession(
          msg.displayName ?? "Spectator",
          msg.reconnectSessionId,
        );
        bindConnection(ws, session.sessionId);
        touchSession(session.sessionId);

        let playerId: string | undefined = match.getPlayerIdForSession(session.sessionId);
        const audience = msg.observeOnly ? { ok: false as const } : match.createSessionAudiencePlayer(
          session.sessionId,
          session.displayName,
          {
            team: msg.team,
            unitClass: msg.unitClass,
            lane: msg.lane,
          },
        );
        if (audience.ok) {
          playerId = audience.player.id;
        } else if (!msg.observeOnly) {
          safeSend(ws, { type: "error", code: "capacity", message: "Trận đã đủ người hoặc đội đã đầy" });
        }

        const welcome: ServerMessage = {
          type: "welcome",
          protocolVersion: PROTOCOL_VERSION,
          sessionId: session.sessionId,
          role: session.role,
          matchId: match.matchId,
          playerId,
        };
        safeSend(ws, welcome);
        safeSend(ws, {
          type: "snapshot",
          snapshot: match.buildSnapshot(now),
        });
        return;
      }

      const session = getSessionForConnection(ws);
      if (!session) {
        safeSend(ws, {
          type: "error",
          code: "unjoined",
          message: "Send join first",
        });
        return;
      }
      touchSession(session.sessionId);

      if (msg.type === "ping") {
        safeSend(ws, { type: "pong", at: now });
        return;
      }

      if (msg.type === "spectator") {
        if (msg.payload.action === "ping") {
          safeSend(ws, { type: "pong", at: now });
          return;
        }
        if (msg.payload.action === "command") {
          let targetId = msg.payload.playerId;
          if (!isOwner(session.sessionId)) {
            const own = match.getPlayerIdForSession(session.sessionId);
            if (!own || own !== msg.payload.playerId) {
              safeSend(ws, {
                type: "error",
                code: "forbidden_player",
                message: "Command only allowed for your player",
              });
              return;
            }
            targetId = own;
          }
          const err = match.applySpectatorCommand(
            targetId,
            msg.payload.text,
            now,
          );
          if (err) {
            safeSend(ws, {
              type: "error",
              code: err,
              message: "Command rejected",
            });
          }
        }
        return;
      }

      if (msg.type === "admin") {
        if (!isOwner(session.sessionId)) {
          if (msg.payload.action === "claimOwner") {
            const ok = claimOwner(session.sessionId);
            if (ok) {
              session.role = "admin";
            }
            safeSend(ws, {
              type: "adminAck",
              ok,
              message: ok ? "Owner claimed" : "Owner already assigned",
            });
            safeSend(ws, {
              type: "welcome",
              protocolVersion: PROTOCOL_VERSION,
              sessionId: session.sessionId,
              role: session.role,
              matchId: match.matchId,
              playerId: match.getPlayerIdForSession(session.sessionId),
            });
            return;
          }
          safeSend(ws, {
            type: "adminAck",
            ok: false,
            message: "Admin requires owner session",
          });
          return;
        }

        const v = validateAdminAction(msg.payload, match.phase);
        if (v) {
          safeSend(ws, { type: "adminAck", ok: false, message: v });
          return;
        }

        try {
          switch (msg.payload.action) {
            case "matchStart":
              match.startMatch(now);
              break;
            case "matchReset":
              match.resetMatch();
              match.clearEngineTransientState();
              liveEvents.resetMatchCaches();
              break;
            case "matchPause":
              match.pauseMatch(now);
              break;
            case "matchResume":
              match.resumeMatch(now);
              break;
            case "setBotPopulation":
              match.setBotPopulation(msg.payload.count);
              break;
            case "setDemoMode":
              match.setDemoMode(msg.payload.enabled);
              break;
            case "injectMockEvent":
              if (!match.demoMode) {
                throw new Error("demo_mode_disabled");
              }
              safeSend(ws, { type: "eventAck", ...liveEvents.ingest(msg.payload.event, now) });
              break;
            case "claimOwner":
              break;
          }
          safeSend(ws, { type: "adminAck", ok: true, message: "ok" });
        } catch (e) {
          const message = e instanceof Error ? e.message : "error";
          safeSend(ws, { type: "adminAck", ok: false, message });
        }
      }
      } catch {
        safeSend(ws, { type: "error", code: "request_failed", message: "Unable to process request" });
      }
    });

    ws.on("close", () => {
      const session = getSessionForConnection(ws);
      if (session) {
        releaseOwnerIfSession(session.sessionId);
      }
      unbindConnection(ws);
      clients.delete(ws);
    });
  });

  return {
    broadcastSnapshot(snapshot) {
      const payload = JSON.stringify(snapshot);
      for (const ws of clients) {
        if (ws.bufferedAmount > 256_000) {
          continue;
        }
        if (ws.readyState !== WebSocket.OPEN) continue;
        try {
          ws.send(payload);
        } catch {
          /* closed */
        }
      }
    },
  };
}