import type { IncomingMessage } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import {
  MAX_WS_CONNECTIONS,
  PROTOCOL_VERSION,
  RATE_LIMITS,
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
  sessionCount,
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

export function attachWebSocketServer(
  server: import("node:http").Server,
  match: MatchEngine,
  liveEvents: LiveEventProcessor,
): WsBridge {
  const wss = new WebSocketServer({ server, path: "/ws" });
  const msgLimiter = new RateLimiter(
    RATE_LIMITS.wsMessagesPerSecond,
    1000,
    MAX_WS_CONNECTIONS * 2,
  );
  const clients = new Set<WebSocket>();

  wss.on("connection", (ws, req: IncomingMessage) => {
    if (sessionCount() >= MAX_WS_CONNECTIONS) {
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

    clients.add(ws);

    ws.on("message", (data) => {
      const bound = getSessionForConnection(ws);
      const key = bound?.sessionId ?? "anon";
      if (!msgLimiter.allow(key)) {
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
        const session = createSession(
          msg.displayName ?? "Spectator",
          msg.reconnectSessionId,
        );
        bindConnection(ws, session.sessionId);
        const welcome: ServerMessage = {
          type: "welcome",
          protocolVersion: PROTOCOL_VERSION,
          sessionId: session.sessionId,
          role: session.role,
          matchId: match.matchId,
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
          const err = match.applySpectatorCommand(
            msg.payload.playerId,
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
            safeSend(ws, {
              type: "adminAck",
              ok,
              message: ok ? "Owner claimed" : "Owner already assigned",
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

        const v = validateAdminAction(msg.payload);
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
              liveEvents.reset();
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
            case "claimOwner":
              break;
          }
          safeSend(ws, { type: "adminAck", ok: true, message: "ok" });
        } catch (e) {
          const message = e instanceof Error ? e.message : "error";
          safeSend(ws, { type: "adminAck", ok: false, message });
        }
      }
    });

    ws.on("close", () => {
      unbindConnection(ws);
      clients.delete(ws);
    });
  });

  return {
    broadcastSnapshot(snapshot) {
      for (const ws of clients) {
        if (ws.bufferedAmount > 256_000) {
          continue;
        }
        safeSend(ws, snapshot);
      }
    },
  };
}

function isLocalOrigin(origin: string): boolean {
  return (
    origin.startsWith("http://127.0.0.1:") ||
    origin.startsWith("http://localhost:") ||
    origin.startsWith("http://[::1]:")
  );
}