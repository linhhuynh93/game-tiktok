import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ClientMessage,
  MatchSnapshot,
  ServerMessage,
} from "../../shared/types.js";
import {
  dashboardWsSessionKey,
  obsWsSessionKey,
} from "./useObsMode.js";

export type ConnectionState =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

export interface CastleWarSocket {
  connectionState: ConnectionState;
  live: boolean;
  sessionId: string | null;
  playerId: string | null;
  role: "spectator" | "admin";
  snapshot: MatchSnapshot | null;
  lastError: string | null;
  toasts: string[];
  dismissToast: (i: number) => void;
  send: (msg: ClientMessage) => void;
  claimOwner: () => void;
  ownerClaimAttempted: boolean;
  ownerBusy: boolean;
  lastEventAck: {
    status: "accepted" | "ignored" | "pending" | "rejected";
    reason?: string;
    eventId?: string;
  } | null;
}

const RECONNECT_BASE_MS = 800;
const RECONNECT_MAX_MS = 12_000;
const STALE_MS = 4_000;

function wsUrl(): string {
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws`;
}

export function useCastleWarSocket(obsMode: boolean): CastleWarSocket {
  const storageKey = obsMode ? obsWsSessionKey() : dashboardWsSessionKey();
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("connecting");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [role, setRole] = useState<"spectator" | "admin">("spectator");
  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<string[]>([]);
  const [ownerClaimAttempted, setOwnerClaimAttempted] = useState(false);
  const [ownerBusy, setOwnerBusy] = useState(false);
  const [lastSnapAt, setLastSnapAt] = useState(0);
  const [lastEventAck, setLastEventAck] = useState<CastleWarSocket["lastEventAck"]>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttempt = useRef(0);
  const unmounted = useRef(false);
  const claimSent = useRef(false);
  const joined = useRef(false);

  const pushToast = useCallback((msg: string) => {
    setToasts((t) => [...t.slice(-4), msg]);
  }, []);

  const dismissToast = useCallback((i: number) => {
    setToasts((t) => t.filter((_, idx) => idx !== i));
  }, []);

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try { ws.send(JSON.stringify(msg)); } catch { /* close handler reconnects */ }
  }, []);

  const claimOwner = useCallback(() => {
    send({ type: "admin", payload: { action: "claimOwner" } });
    setOwnerClaimAttempted(true);
  }, [send]);

  const handleMessage = useCallback(
    (raw: string) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(raw) as ServerMessage;
      } catch {
        return;
      }
      switch (msg.type) {
        case "welcome":
          setSessionId(msg.sessionId);
          setRole(msg.role);
          setPlayerId(msg.playerId ?? null);
          try {
            sessionStorage.setItem(storageKey, msg.sessionId);
          } catch {
            /* ignore */
          }
          if (
            !obsMode &&
            msg.role === "spectator" &&
            !claimSent.current
          ) {
            claimSent.current = true;
            setOwnerClaimAttempted(true);
            send({ type: "admin", payload: { action: "claimOwner" } });
          }
          break;
        case "snapshot":
          setSnapshot(msg.snapshot);
          setLastSnapAt(Date.now());
          setLastError(null);
          break;
        case "error":
          setLastError(msg.message);
          pushToast(msg.message);
          break;
        case "adminAck":
          if (!msg.ok && /owner/i.test(msg.message)) {
            setOwnerBusy(true);
          } else if (msg.ok && msg.message === "Owner claimed") {
            setOwnerBusy(false);
            setRole("admin");
          } else if (msg.ok) {
            setOwnerBusy(false);
          }
          if (!msg.ok && msg.message) pushToast(msg.message);
          break;
        case "eventAck":
          setLastEventAck({
            status: msg.status,
            reason: msg.reason,
            eventId: msg.eventId,
          });
          break;
        case "pong":
          break;
      }
    },
    [obsMode, pushToast, send, storageKey],
  );

  const connect = useCallback(() => {
    if (unmounted.current) return;
    setConnectionState((s) =>
      s === "connected" ? s : reconnectAttempt.current > 0 ? "reconnecting" : "connecting",
    );
    const ws = new WebSocket(wsUrl());
    wsRef.current = ws;
    joined.current = false;
    claimSent.current = false;
    setOwnerBusy(false);
    setRole("spectator");

    ws.onopen = () => {
      if (unmounted.current || wsRef.current !== ws) {
        ws.close();
        return;
      }
      reconnectAttempt.current = 0;
      setConnectionState("connected");
      let reconnectSessionId: string | undefined;
      try {
        reconnectSessionId = sessionStorage.getItem(storageKey) ?? undefined;
      } catch {
        reconnectSessionId = undefined;
      }
      send({
        type: "join",
        observeOnly: true,
        displayName: obsMode ? "OBS" : "Điều khiển",
        reconnectSessionId,
      });
      joined.current = true;
    };

    ws.onmessage = (ev) => {
      if (wsRef.current === ws && typeof ev.data === "string") handleMessage(ev.data);
    };

    ws.onerror = () => {
      setLastError("Lỗi kết nối WebSocket");
    };

    ws.onclose = () => {
      if (wsRef.current !== ws) return;
      wsRef.current = null;
      setRole("spectator");
      if (unmounted.current) return;
      setConnectionState("reconnecting");
      const delay = Math.min(
        RECONNECT_MAX_MS,
        RECONNECT_BASE_MS * 2 ** reconnectAttempt.current,
      );
      reconnectAttempt.current += 1;
      reconnectTimer.current = setTimeout(connect, delay);
    };
  }, [handleMessage, obsMode, send, storageKey]);

  useEffect(() => {
    unmounted.current = false;
    connect();
    return () => {
      unmounted.current = true;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, [connect]);

  const [liveTick, setLiveTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setLiveTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);
  void liveTick;
  const live =
    connectionState === "connected" &&
    lastSnapAt > 0 &&
    Date.now() - lastSnapAt < STALE_MS;

  return {
    connectionState,
    live,
    sessionId,
    playerId,
    role,
    snapshot,
    lastError,
    toasts,
    dismissToast,
    send,
    claimOwner,
    ownerClaimAttempted,
    ownerBusy,
    lastEventAck,
  };
}