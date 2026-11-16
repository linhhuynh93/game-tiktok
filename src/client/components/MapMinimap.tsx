import { useMemo } from "react";
import type { PlayerState } from "../../shared/types.js";
import { BF, lanePolyline, riverPolyline } from "../../shared/battlefield.js";

function toSvg(x: number, z: number): { sx: number; sy: number } {
  const sx = ((x - BF.minX) / (BF.maxX - BF.minX)) * 100;
  const sy = ((BF.maxZ - z) / (BF.maxZ - BF.minZ)) * 100;
  return { sx, sy };
}

function polyPath(pts: ReadonlyArray<{ x: number; z: number }>): string {
  return pts
    .map((p, i) => {
      const { sx, sy } = toSvg(p.x, p.z);
      return `${i === 0 ? "M" : "L"}${sx.toFixed(2)},${sy.toFixed(2)}`;
    })
    .join(" ");
}

export function MapMinimap({
  players,
  selectedId,
}: {
  players: PlayerState[];
  selectedId?: string | null;
}) {
  const lanes = useMemo(
    () => ({
      TOP: polyPath(lanePolyline("TOP")),
      MID: polyPath(lanePolyline("MID")),
      BOT: polyPath(lanePolyline("BOT")),
      RIVER: polyPath(riverPolyline()),
    }),
    [],
  );

  const dots = useMemo(() => {
    const sample = players.filter((p) => p.status === "alive").slice(0, 80);
    return sample.map((p) => {
      const { sx, sy } = toSvg(p.position.x, p.position.z);
      return { id: p.id, sx, sy, team: p.team, sel: p.id === selectedId };
    });
  }, [players, selectedId]);

  return (
    <svg
      className="map-minimap"
      viewBox="0 0 100 100"
      role="img"
      aria-label="Bản đồ MOBA ba làn"
    >
      <rect width="100" height="100" fill="#0f1a14" rx="4" />
      <path d={lanes.RIVER} fill="none" stroke="#3d8cc4" strokeWidth="2.2" opacity="0.75" />
      <path d={lanes.TOP} fill="none" stroke="#8a7a5c" strokeWidth="2.4" />
      <path d={lanes.MID} fill="none" stroke="#c4ad84" strokeWidth="2.6" />
      <path d={lanes.BOT} fill="none" stroke="#8a7a5c" strokeWidth="2.4" />
      {dots.map((d) => (
        <circle
          key={d.id}
          cx={d.sx}
          cy={d.sy}
          r={d.sel ? 1.8 : 1.1}
          fill={d.team === "BLUE" ? "#4a9fd4" : "#e06b5a"}
          stroke={d.sel ? "#e8c547" : "none"}
          strokeWidth={0.6}
        />
      ))}
      <text x="4" y="12" fill="#9cae9c" fontSize="5.5" fontFamily="system-ui">
        TOP
      </text>
      <text x="46" y="52" fill="#c9a227" fontSize="5.5" fontFamily="system-ui">
        MID
      </text>
      <text x="78" y="92" fill="#9cae9c" fontSize="5.5" fontFamily="system-ui">
        BOT
      </text>
    </svg>
  );
}