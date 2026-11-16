import { useState } from "react";
import {
  CLASS_STATS,
  CLASSES,
  LANES,
  MAX_PLAYERS,
  SKILL_ENERGY_THRESHOLD,
  TEAMS,
} from "../../shared/config.js";
import type {
  ClientMessage,
  MatchSnapshot,
  PlayerState,
  UnitClass,
} from "../../shared/types.js";
import type { CastleWarSocket } from "../hooks/useCastleWarSocket.js";

const CMDS = [
  "ATTACK",
  "DEFEND",
  "TOP",
  "MID",
  "BOT",
  "GATE",
  "CORE",
  "SKILL",
] as const;

export function PlayerPanel({
  socket,
  snapshot,
  selectedId,
  onSelectId,
  onCommand,
}: {
  socket: CastleWarSocket;
  snapshot: MatchSnapshot | null;
  selectedId: string | null;
  onSelectId: (id: string) => void;
  onCommand: (text: string) => void;
}) {
  const [joinName, setJoinName] = useState("");
  const [joinTeam, setJoinTeam] = useState<PlayerState["team"]>("BLUE");
  const [joinClass, setJoinClass] = useState<UnitClass>("WARRIOR");
  const [joinLane, setJoinLane] = useState<PlayerState["lane"]>("MID");

  const players = snapshot?.players ?? [];
  const selected = players.find((p) => p.id === selectedId) ?? null;
  const isAdmin = socket.role === "admin";
  const canCmd =
    socket.live &&
    selected &&
    snapshot?.phase !== "paused" && snapshot?.phase !== "finished" &&
    (isAdmin || socket.playerId === selected.id);

  const sendJoin = () => {
    const msg: ClientMessage = {
      type: "join",
      observeOnly: false,
      displayName: joinName || "Người chơi",
      reconnectSessionId: socket.sessionId ?? undefined,
      team: joinTeam,
      unitClass: joinClass,
      lane: joinLane,
    };
    socket.send(msg);
  };

  return (
    <section className="panel-section">
      <h3>Người chơi & lệnh</h3>

      <label className="field-label">Chọn từ danh sách</label>
      <select
        className="select"
        value={selectedId ?? ""}
        onChange={(e) => e.target.value && onSelectId(e.target.value)}
      >
        <option value="">—</option>
        {players.map((p) => (
          <option key={p.id} value={p.id}>
            {p.displayName} ({p.team}/{p.class})
          </option>
        ))}
      </select>

      {selected && (
        <div className="stat-card">
          <div className="stat-head">
            <strong>{selected.displayName}</strong>
            <span className={selected.team === "BLUE" ? "c-blue" : "c-red"}>
              {selected.team} · {selected.lane}
            </span>
          </div>
          <div className="stat-grid">
            <span>Lớp {selected.class}</span>
            <span>Cấp {selected.level}</span>
            <span>Công {selected.attack}</span>
            <span>Thủ {selected.defense}</span>
            <span>
              HP {Math.round(selected.hp)}/{selected.maxHp}
            </span>
            <span>
              Năng lượng {Math.round(selected.energy)}/100
            </span>
            <span>
              K/A {selected.kills}/{selected.assists}
            </span>
            <span>Điểm {selected.score}</span>
            <span>Trạng thái {selected.status}</span>
            <span>
              Skill CD {Math.ceil(selected.cooldowns.skillMs / 1000)}s (cần ≥
              {SKILL_ENERGY_THRESHOLD} năng lượng)
            </span>
          </div>
          <div className="btn-row wrap">
            {CMDS.map((c) => (
              <button
                key={c}
                type="button"
                className="btn chip"
                disabled={!canCmd || selected.status !== "alive" || (c === "SKILL" && (selected.energy < SKILL_ENERGY_THRESHOLD || selected.cooldowns.skillMs > 0))}
                title={
                  c === "SKILL"
                    ? `Cần năng lượng ${SKILL_ENERGY_THRESHOLD}, hồi ${CLASS_STATS[selected.class].skillCooldownMs / 1000}s`
                    : undefined
                }
                onClick={() => onCommand(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      <h4>Tham gia cá nhân (tùy chọn)</h4>
      <p className="fine-print">
        Hiện {players.length}/{MAX_PLAYERS} người. Chọn đội và lớp trước khi tham gia. Mỗi phiên chỉ tạo một nhân vật.
      </p>
      <input
        className="input"
        placeholder="Tên hiển thị"
        value={joinName}
        onChange={(e) => setJoinName(e.target.value)}
      />
      <div className="btn-row wrap">
        {TEAMS.map((t) => (
          <button
            key={t}
            type="button"
            className={`btn chip ${joinTeam === t ? "active" : ""}`}
            onClick={() => setJoinTeam(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <MotionSelect
        label="Lớp"
        value={joinClass}
        options={CLASSES}
        onChange={(v) => setJoinClass(v as UnitClass)}
      />
      <MotionSelect
        label="Làn"
        value={joinLane}
        options={LANES}
        onChange={(v) => setJoinLane(v as PlayerState["lane"])}
      />
      <button
        type="button"
        className="btn primary"
        disabled={!socket.live || !!socket.playerId || players.length >= MAX_PLAYERS || snapshot?.phase === "paused" || snapshot?.phase === "finished"}
        onClick={sendJoin}
      >
        {socket.playerId ? "Đã tham gia trận" : "Tham gia chiến đấu"}
      </button>
    </section>
  );
}

function MotionSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="field-label">
      {label}
      <select className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}