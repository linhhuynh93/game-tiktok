import type { MatchSnapshot } from "../../shared/types.js";
import { MAX_PLAYERS, STRUCTURE_MAX_HP } from "../../shared/config.js";
import { formatTimeMs } from "../utils/coords.js";
import { IconWifi } from "./Icons.js";
import { MapMinimap } from "./MapMinimap.js";

function structHp(
  structures: MatchSnapshot["structures"],
  team: "BLUE" | "RED",
  kind: "core" | "gate",
): { hp: number; max: number } {
  const s = structures.find((x) => x.team === team && x.kind === kind);
  return {
    hp: s?.hp ?? 0,
    max: s?.maxHp ?? STRUCTURE_MAX_HP[kind],
  };
}

export function BattleHud({
  snapshot,
  live,
  connectionLabel,
  demo,
  selectedName,
  selectedId,
}: {
  snapshot: MatchSnapshot | null;
  live: boolean;
  connectionLabel: string;
  demo: boolean;
  selectedName: string | null;
  selectedId?: string | null;
}) {
  const phase = snapshot?.phase ?? "lobby";
  const remaining = snapshot?.remainingMs ?? 0;
  const elapsed = snapshot?.elapsedMs ?? 0;
  const blueCore = structHp(snapshot?.structures ?? [], "BLUE", "core");
  const redCore = structHp(snapshot?.structures ?? [], "RED", "core");
  const blueGate = structHp(snapshot?.structures ?? [], "BLUE", "gate");
  const redGate = structHp(snapshot?.structures ?? [], "RED", "gate");
  const blueTot = snapshot?.teamTotals.find((t) => t.team === "BLUE");
  const redTot = snapshot?.teamTotals.find((t) => t.team === "RED");
  const pop = snapshot?.players.length ?? 0;

  const phaseVi: Record<string, string> = {
    lobby: "Sảnh chờ",
    running: "Đang đấu",
    paused: "Tạm dừng",
    finished: "Kết thúc",
  };

  return (
    <div className="battle-hud">
      <header className="hud-top">
        <button type="button" className="title-chip" aria-label="Castle War">
          <span className="title-main">CASTLE WAR</span>
          <span className="badge map-ver">MAP 02 · MOBA</span>
          <span className={`badge ${live ? "live" : "off"}`}>
            <IconWifi size={14} connected={live} />
            {connectionLabel}
          </span>
          <span className="badge demo">{demo ? "MÔ PHỎNG" : "LOCAL"}</span>
        </button>
        <div className="timer-block">
          <span className="timer-label">Thời gian</span>
          <span className="timer-value">
            {phase === "lobby"
              ? "—"
              : phase === "finished"
                ? formatTimeMs(elapsed)
                : formatTimeMs(remaining)}
          </span>
        </div>
      </header>

      <div className="hud-teams">
        <TeamStrip
          team="BLUE"
          label="XANH"
          core={blueCore}
          gate={blueGate}
          totals={blueTot}
        />
        <div className="hud-center-meta">
          <span className="phase-pill">{phaseVi[phase] ?? phase}</span>
          <span className="pop-pill">
            {pop} / {MAX_PLAYERS} chiến binh
          </span>
        </div>
        <TeamStrip
          team="RED"
          label="ĐỎ"
          core={redCore}
          gate={redGate}
          totals={redTot}
        />
      </div>

      <div className="hud-minimap-row">
        <MapMinimap players={snapshot?.players ?? []} selectedId={selectedId} />
        <div className="route-legend">
          <span className="legend-top">TOP — tiền tuyến (trên trái)</span>
          <span className="legend-mid">MID — chéo căn cứ</span>
          <span className="legend-bot">BOT — hậu cần (dưới phải)</span>
        </div>
      </div>

      {selectedName && (
        <div className="hud-selected">Đang chọn: {selectedName}</div>
      )}
    </div>
  );
}

function TeamStrip({
  team,
  label,
  core,
  gate,
  totals,
}: {
  team: "BLUE" | "RED";
  label: string;
  core: { hp: number; max: number };
  gate: { hp: number; max: number };
  totals?: { score: number; kills: number; playersAlive: number };
}) {
  const cls = team === "BLUE" ? "team-blue" : "team-red";
  return (
    <div className={`team-strip ${cls}`}>
      <div className="team-name">{label}</div>
      <HpBar label="Lõi" hp={core.hp} max={core.max} />
      <HpBar label="Cổng" hp={gate.hp} max={gate.max} />
      <div className="team-stats">
        <span>Điểm {totals?.score ?? 0}</span>
        <span>Hạ {totals?.kills ?? 0}</span>
        <span>Sống {totals?.playersAlive ?? 0}</span>
      </div>
    </div>
  );
}

function HpBar({ label, hp, max }: { label: string; hp: number; max: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  return (
    <div className="hp-row">
      <span>{label}</span>
      <div className="hp-track">
        <div className="hp-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="hp-num">
        {Math.round(hp)}/{max}
      </span>
    </div>
  );
}