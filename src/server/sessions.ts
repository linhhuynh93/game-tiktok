import { randomBytes } from "node:crypto";

export type ClientRole = "spectator" | "admin";

export interface Session {
  sessionId: string;
  displayName: string;
  role: ClientRole;
  isOwner: boolean;
  connectedAt: number;
}

const sessions = new Map<string, Session>();
const connectionToSession = new Map<object, string>();

let ownerSessionId: string | null = null;

export function createSession(
  displayName: string,
  reconnectSessionId?: string,
): Session {
  if (reconnectSessionId) {
    const existing = sessions.get(reconnectSessionId);
    if (existing) {
      return { ...existing };
    }
  }

  const sessionId = randomBytes(12).toString("hex");
  const role: ClientRole = "spectator";
  const session: Session = {
    sessionId,
    displayName: displayName.slice(0, 48) || "Spectator",
    role,
    isOwner: false,
    connectedAt: Date.now(),
  };
  sessions.set(sessionId, session);
  return session;
}

export function bindConnection(ws: object, sessionId: string): void {
  const prev = connectionToSession.get(ws);
  if (prev && prev !== sessionId) {
    connectionToSession.delete(ws);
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

export function isOwner(sessionId: string): boolean {
  return ownerSessionId === sessionId;
}

export function sessionCount(): number {
  return connectionToSession.size;
}