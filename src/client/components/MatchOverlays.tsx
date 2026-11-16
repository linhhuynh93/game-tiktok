import type { MatchPhase } from "../../shared/types.js";

export function MatchOverlays({
  phase,
  winner,
  disconnected,
}: {
  phase: MatchPhase;
  winner?: "BLUE" | "RED" | "DRAW";
  disconnected: boolean;
}) {
  return (
    <>
      {disconnected && (
        <div className="overlay overlay-warn">
          <h2>Mất kết nối</h2>
          <p>Đang chờ máy chủ… Dữ liệu trận có thể không còn mới.</p>
        </div>
      )}
      {phase === "lobby" && !disconnected && (
        <div className="overlay overlay-lobby">
          <h2>Sảnh chờ</h2>
          <p>Chủ phòng bấm Bắt đầu trận để mở cổng chiến.</p>
        </div>
      )}
      {phase === "paused" && (
        <div className="overlay overlay-pause">
          <h2>Tạm dừng</h2>
        </div>
      )}
      {phase === "finished" && (
        <div className="overlay overlay-finish">
          <h2>
            {winner === "DRAW"
              ? "Hòa"
              : winner === "BLUE"
                ? "LAM thắng!"
                : winner === "RED"
                  ? "ĐỎ thắng!"
                  : "Kết thúc"}
          </h2>
        </div>
      )}
    </>
  );
}