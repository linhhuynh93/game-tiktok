import type { MatchSnapshot, PlayerState } from "../../shared/types.js";

export function ActivityPanel({ snapshot }: { snapshot: MatchSnapshot | null }) {
  const feed = snapshot?.feed ?? [];
  const players = snapshot?.players ?? [];
  const leaderboard = [...players]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  const blue = players.filter((p) => p.team === "BLUE").length;
  const red = players.filter((p) => p.team === "RED").length;

  return (
    <aside className="panel activity-panel">
      <h2>Hoạt động & BXH</h2>
      <div className="team-counts">
        <span className="c-blue">LAM: {blue}</span>
        <span className="c-red">ĐỎ: {red}</span>
      </div>

      <h3>Top 10 điểm</h3>
      <ol className="leaderboard">
        {leaderboard.map((p, i) => (
          <li key={p.id}>
            <span className="rank">{i + 1}</span>
            <span>{p.displayName}</span>
            <span className="score">{p.score}</span>
          </li>
        ))}
      </ol>

      <h3>Nhật ký gần đây</h3>
      <ul className="feed">
        {feed
          .slice()
          .reverse()
          .map((e) => (
            <li key={e.id}>
              <span className="feed-kind">{e.kind}</span>
              {e.message}
            </li>
          ))}
      </ul>

      <h3>Tìm nhanh</h3>
      <ParticipantSearch players={players} />
    </aside>
  );
}

function ParticipantSearch({ players }: { players: PlayerState[] }) {
  return (
    <ul className="participant-list">
      {players.slice(0, 40).map((p) => (
        <li key={p.id}>
          <span className={p.team === "BLUE" ? "c-blue" : "c-red"}>{p.team}</span>{" "}
          {p.displayName}{" "}
          <span className="muted">
            {p.class}/{p.lane}
          </span>
        </li>
      ))}
      {players.length > 40 && (
        <li className="muted">… và {players.length - 40} người khác</li>
      )}
    </ul>
  );
}