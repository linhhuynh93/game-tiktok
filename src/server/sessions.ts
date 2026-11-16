import { randomBytes } from "node:crypto";
import { SESSION_MAX_ENTRIES, SESSION_TTL_MS } from "../shared/config.js";

export type ClientRole = "spectator" | "admin";

export interface Session {
  sessionId: string;
  displayName: string;
  role: ClientRole;
  isOwner: boolean;
  connectedAt: number;
  lastSeenAt: number;
}

const sessions = new Map<string, Session>();
const connectionToSession = new Map<object, string>();

let ownerSessionId: string | null = null;

function pruneSessions(now: number): void {
  for (const [id, s] of sessions) {
    if (now - s.lastSeenAt > SESSION_TTL_MS) {
      sessions.delete(id);
      if (ownerSessionId === id) {
        ownerSessionId = null;
        s.isOwner = false;
        s.role = "spectator";
      }
    }
  }
  while (sessions.size > SESSION_MAX_ENTRIES) {
    const k = sessions.keys().next().value;
    if (k) {
      if (ownerSessionId === k) ownerSessionId = null;
      sessions.delete(k);
    }
  }
}

export function createSession(
  displayName: string,
  reconnectSessionId?: string,
): Session {
  const now = Date.now();
  pruneSessions(now);

  if (reconnectSessionId) {
    const existing = sessions.get(reconnectSessionId);
    if (existing) {
      existing.lastSeenAt = now;
      return existing;
    }
  }

  if (sessions.size >= SESSION_MAX_ENTRIES) {
    pruneSessions(now);
  }

  const sessionId = randomBytes(12).toString("hex");
  const session: Session = {
    sessionId,
    displayName: displayName.slice(0, 48) || "Spectator",
    role: "spectator",
    isOwner: false,
    connectedAt: now,
    lastSeenAt: now,
  };
  sessions.set(sessionId, session);
  return session;
}

export function touchSession(sessionId: string): void {
  const s = sessions.get(sessionId);
  if (s) s.lastSeenAt = Date.now();
}

export function bindConnection(ws: object, sessionId: string): void {
  const prev = connectionToSession.get(ws);
  if (prev && prev !== sessionId) {
    connectionToSession.delete(ws);
  }
  for (const [conn, sid] of connectionToSession) {
    if (sid === sessionId && conn !== ws) {
      connectionToSession.delete(conn);
    }
  }
  connectionToSession.set(ws, sessionId);
}

export function unbindConnection(ws: object): void {
  connectionToSession.delete(ws);
}

export function getSessionForConnection(ws: object): Session | undefined {
  const id = connectionToSession.get(ws);
  return id ? sessions.get(id) : undefined;
}

export function claimOwner(sessionId: string): boolean {
  if (ownerSessionId && ownerSessionId !== sessionId) {
    return false;
  }
  const s = sessions.get(sessionId);
  if (!s) return false;
  ownerSessionId = sessionId;
  s.isOwner = true;
  s.role = "admin";
  return true;
}

export function releaseOwnerIfSession(sessionId: string): void {
  if (ownerSessionId === sessionId) {
    ownerSessionId = null;
    const s = sessions.get(sessionId);
    if (s) {
      s.isOwner = false;
      s.role = "spectator";
    }
  }
}

export function isOwner(sessionId: string): boolean {
  return ownerSessionId === sessionId;
}

export function sessionCount(): number {
  return connectionToSession.size;
}