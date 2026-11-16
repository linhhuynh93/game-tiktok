import {
  BOT_POPULATION_OPTIONS,
} from "../../shared/config.js";
import type { AdminAction, BotPopulation, MatchPhase } from "../../shared/types.js";
import type { CastleWarSocket } from "../hooks/useCastleWarSocket.js";
import { IconCastle } from "./Icons.js";

export function OperatorPanel({
  socket,
  phase,
  demoMode,
  resetConfirm,
  onResetConfirm,
}: {
  socket: CastleWarSocket;
  phase: MatchPhase;
  demoMode: boolean;
  resetConfirm: boolean;
  onResetConfirm: (v: boolean) => void;
}) {
  const isAdmin = socket.role === "admin";
  const offline = !socket.live;

  const admin = (payload: AdminAction) => {
    if (!isAdmin || offline) return;
    socket.send({ type: "admin", payload });
  };

  return (
    <aside className="panel operator-panel">
      <h2>
        <IconCastle /> Điều khiển trận
      </h2>
      <p className="panel-hint">
        Trạng thái:{" "}
        <strong>{isAdmin ? "Chủ phòng" : "Khán giả"}</strong>
      </p>

      {socket.ownerBusy && !isAdmin && (
        <div className="callout">
          <p>Đã có chủ phòng khác trên máy chủ local.</p>
          <button type="button" className="btn primary" onClick={socket.claimOwner}>
            Yêu cầu quyền điều khiển
          </button>
        </div>
      )}

      <div className="btn-row">
        <button
          type="button"
          className="btn primary"
          disabled={
            !isAdmin || offline || phase !== "lobby"
          }
          onClick={() => admin({ action: "matchStart" })}
        >
          Bắt đầu trận
        </button>
        <button
          type="button"
          className="btn"
          disabled={!isAdmin || offline || phase !== "running"}
          onClick={() => admin({ action: "matchPause" })}
        >
          Tạm dừng
        </button>
        <button
          type="button"
          className="btn"
          disabled={!isAdmin || offline || phase !== "paused"}
          onClick={() => admin({ action: "matchResume" })}
        >
          Tiếp tục
        </button>
      </div>

      <div className="btn-row">
        {!resetConfirm ? (
          <button
            type="button"
            className="btn danger"
            disabled={!isAdmin || offline}
            onClick={() => onResetConfirm(true)}
          >
            Reset trận
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn danger"
              disabled={!isAdmin || offline}
              onClick={() => {
                admin({ action: "matchReset" });
                onResetConfirm(false);
              }}
            >
              Xác nhận reset
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => onResetConfirm(false)}
            >
              Hủy
            </button>
          </>
        )}
      </div>

      <label className="field-label">Quy mô trận (chỉ phòng chờ)</label>
      <div className="btn-row wrap">
        {BOT_POPULATION_OPTIONS.map((n) => (
          <button
            key={n}
            type="button"
            className="btn chip"
            disabled={!isAdmin || offline || phase !== "lobby"}
            onClick={() =>
              admin({
                action: "setBotPopulation",
                count: n as BotPopulation,
              })
            }
          >
            {n}
          </button>
        ))}
      </div>

      <label className="toggle">
        <input
          type="checkbox"
          checked={demoMode}
          disabled={!isAdmin || offline}
          onChange={(e) =>
            admin({ action: "setDemoMode", enabled: e.target.checked })
          }
        />
        <span>Chế độ demo (sự kiện mô phỏng)</span>
      </label>

      <p className="fine-print">
        Trận đấu được lưu trong phiên hiện tại. Khởi động lại máy chủ sẽ bắt đầu phiên mới.
      </p>
    </aside>
  );
}
