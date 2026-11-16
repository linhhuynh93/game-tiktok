import { useCallback, useEffect, useMemo, useState } from "react";
import { useCastleWarSocket } from "./hooks/useCastleWarSocket.js";
import { useObsMode } from "./hooks/useObsMode.js";
import { useSound } from "./hooks/useSound.js";
import { GameFrame } from "./components/GameFrame.js";
import { OperatorPanel } from "./components/OperatorPanel.js";
import { ActivityPanel } from "./components/ActivityPanel.js";
import { PlayerPanel } from "./components/PlayerPanel.js";
import { EventPanel } from "./components/EventPanel.js";

export function App() {
  const obsMode = useObsMode();
  const socket = useCastleWarSocket(obsMode);
  const sound = useSound();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resetConfirm, setResetConfirm] = useState(false);

  const snapshot = socket.snapshot;
  const phase = snapshot?.phase ?? "lobby";
  const demoMode = snapshot?.demoMode ?? true;

  useEffect(() => {
    if (!snapshot) return;
    if (selectedId && snapshot.players.some(p => p.id === selectedId)) return;
    setSelectedId(socket.playerId ?? snapshot.players[0]?.id ?? null);
  }, [snapshot?.matchId, snapshot?.players, selectedId, socket.playerId]);

  const selectedName = useMemo(() => {
    const p = snapshot?.players.find((x) => x.id === selectedId);
    return p?.displayName ?? null;
  }, [selectedId, snapshot?.players]);

  const sendCommand = useCallback(
    (text: string) => {
      if (!selectedId || !socket.live) return;
      socket.send({
        type: "spectator",
        payload: { action: "command", playerId: selectedId, text },
      });
      if (text === "SKILL") sound.playSkill();
      else sound.playClick();
    },
    [selectedId, socket, sound],
  );

  if (obsMode) {
    return (
      <div className="app obs-root">
        <GameFrame
          snapshot={snapshot}
          live={socket.live}
          demo={demoMode}
          selectedId={selectedId}
          selectedName={selectedName}
          onSelect={setSelectedId}
          obsMode
        />
      </div>
    );
  }

  return (
    <div className="app dashboard">
      {socket.toasts.length > 0 && (
        <MotionToasts items={socket.toasts} onDismiss={socket.dismissToast} />
      )}
      <OperatorPanel
        socket={socket}
        phase={phase}
        demoMode={demoMode}
        resetConfirm={resetConfirm}
        onResetConfirm={setResetConfirm}
      />
      <main className="center-column">
        <GameFrame
          snapshot={snapshot}
          live={socket.live}
          demo={demoMode}
          selectedId={selectedId}
          selectedName={selectedName}
          onSelect={setSelectedId}
          obsMode={false}
        />
        <div className="lower-panels">
          <PlayerPanel
            socket={socket}
            snapshot={snapshot}
            selectedId={selectedId}
            onSelectId={setSelectedId}
            onCommand={sendCommand}
          />
          <EventPanel socket={socket} demoMode={demoMode} />
          <label className="toggle sound-toggle">
            <input type="checkbox" checked={sound.enabled} onChange={sound.toggle} />
            <span>Âm thanh UI (tắt mặc định)</span>
          </label>
        </div>
      </main>
      <ActivityPanel snapshot={snapshot} />
    </div>
  );
}

function MotionToasts({
  items,
  onDismiss,
}: {
  items: string[];
  onDismiss: (i: number) => void;
}) {
  return (
    <div className="toasts">
      {items.map((t, i) => (
        <div key={`${i}-${t}`} className="toast">
          {t}
          <button type="button" className="toast-x" onClick={() => onDismiss(i)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}