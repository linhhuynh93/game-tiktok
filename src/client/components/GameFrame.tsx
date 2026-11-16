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
        selectedId={selectedId}
      />
      <div className="canvas-shell">
        <BattlefieldScene
          snapshot={snapshot}
          selectedId={selectedId}
          onSelect={onSelect}
          population={snapshot?.players.length ?? 0}
        />
        <MatchOverlays
          phase={phase}
          winner={snapshot?.winner}
          disconnected={!live}
        />
      </div>
      <footer className="frame-footer">
        <span>ATTACK · DEFEND · GATE · CORE · TOP/MID/BOT · SKILL — làn cong MOBA</span>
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