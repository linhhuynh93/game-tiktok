import type { MatchSnapshot } from "../../shared/types.js";
import { BattlefieldScene } from "./game/BattlefieldScene.js";
import { BattleHud } from "./BattleHud.js";
import { MatchOverlays } from "./MatchOverlays.js";

export function GameFrame({
  snapshot,
  live,
  demo,
  selectedId,
  selectedName,
  onSelect,
  obsMode,
}: {
  snapshot: MatchSnapshot | null;
  live: boolean;
  demo: boolean;
  selectedId: string | null;
  selectedName: string | null;
  onSelect: (id: string | null) => void;
  obsMode: boolean;
}) {
  const phase = snapshot?.phase ?? "lobby";
  return (
    <div className={`game-frame ${obsMode ? "obs" : ""}`}>
      <BattleHud
        snapshot={snapshot}
        live={live}
        connectionLabel={live ? "Trực tiếp" : "Ngoại tuyến"}
        demo={demo}
        selectedName={selectedName}
      />
      <div className="canvas-shell">
        <BattlefieldScene
          snapshot={snapshot}
          selectedId={selectedId}
          onSelect={onSelect}
          population={snapshot?.players.length ?? 0}
        />
        <div className="lane-labels" aria-label="Ba tuyến chiến đấu"><span>TOP <small>TIỀN TUYẾN</small></span><span>MID <small>CÔNG THÀNH</small></span><span>BOT <small>HẬU CẦN</small></span></div>
        <MatchOverlays
          phase={phase}
          winner={snapshot?.winner}
          disconnected={!live}
        />
      </div>
      <footer className="frame-footer">
        <span>ATTACK · DEFEND · TOP · MID · BOT · SKILL</span>
        {!obsMode && (
          <a
            className="obs-link"
            href={`${window.location.origin}${window.location.pathname}?obs=1`}
            target="_blank"
            rel="noreferrer"
          >
            Mở OBS (?obs=1)
          </a>
        )}
      </footer>
    </div>
  );
}