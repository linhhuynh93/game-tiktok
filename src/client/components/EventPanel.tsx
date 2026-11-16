import { useEffect, useState } from "react";
import type { CastleWarSocket } from "../hooks/useCastleWarSocket.js";
import type { LiveEvent } from "../../shared/types.js";

const ACK_VI = {
  accepted: "Đã chấp nhận",
  ignored: "Bỏ qua",
  pending: "Đang chờ",
  rejected: "Từ chối",
} as const;

export function EventPanel({
  socket,
  demoMode,
}: {
  socket: CastleWarSocket;
  demoMode: boolean;
}) {
  const [userId, setUserId] = useState("demo-user-1");
  const [displayName, setDisplayName] = useState("Khán giả mẫu");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const isAdmin = socket.role === "admin";
  const ack = socket.lastEventAck;
  const showAck =
    ack && (pendingId == null || ack.eventId === pendingId || ack.status !== "pending");

  useEffect(() => {
    if (ack?.status && ack.status !== "pending") setPendingId(null);
  }, [ack]);

  const inject = (
    build: (base: {
      source: "dashboard";
      eventId: string;
      userId: string;
      displayName: string;
    }) => LiveEvent,
  ) => {
    if (!isAdmin || !demoMode || !socket.live) return;
    const eventId = crypto.randomUUID();
    setPendingId(eventId);
    const event = build({
      source: "dashboard",
      eventId,
      userId: userId.slice(0, 128),
      displayName: displayName.slice(0, 64),
    });
    socket.send({ type: "admin", payload: { action: "injectMockEvent", event } });
  };

  return (
    <section className="panel-section">
      <h3>Sự kiện LIVE (mô phỏng)</h3>
      <p className="integration-label">
        TikTok LIVE: chưa kết nối — dùng mô phỏng
      </p>
      <p className="fine-print">
        Like cộng tối đa 3 năng lượng mỗi 2 giây. Gift tăng sức mạnh trong 12 giây, hồi 45 giây. Bật mô phỏng để dùng các nút bên dưới.
      </p>

      <input
        className="input"
        value={userId}
        onChange={(e) => setUserId(e.target.value)}
        placeholder="Mã người xem" aria-label="Mã người xem"
      />
      <input
        className="input"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        placeholder="Tên hiển thị" aria-label="Tên hiển thị"
      />

      <div className="btn-row wrap">
        <button
          type="button"
          className="btn"
          disabled={!isAdmin || !demoMode || !socket.live}
          onClick={() =>
            inject((b) => ({ kind: "follow", ...b }))
          }
        >
          Follow
        </button>
        <button
          type="button"
          className="btn"
          disabled={!isAdmin || !demoMode || !socket.live}
          onClick={() =>
            inject((b) => ({ kind: "like", ...b, count: 3 }))
          }
        >
          Like ×3
        </button>
        <button
          type="button"
          className="btn"
          disabled={!isAdmin || !demoMode || !socket.live}
          onClick={() =>
            inject((b) => ({
              kind: "gift",
              ...b,
              giftName: "castle",
              diamondValue: 50,
              comboFinal: true,
            }))
          }
        >
          Gift
        </button>
        <button
          type="button"
          className="btn"
          disabled={!isAdmin || !demoMode || !socket.live}
          onClick={() =>
            inject((b) => ({ kind: "comment", ...b, text: "ATTACK" }))
          }
        >
          Comment ATTACK
        </button>
      </div>

      {(showAck || pendingId) && (
        <div
          className={`ack ack-${ack?.status ?? "pending"}`}
        >
          {pendingId && (!ack || ack.eventId === pendingId)
            ? ACK_VI.pending
            : ack
              ? `${ACK_VI[ack.status]}${ack.reason ? ` — ${ack.reason}` : ""}`
              : ""}
        </div>
      )}
    </section>
  );
}