import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { PlayerState } from "../../shared/types.js";
import { serverToWorld } from "../utils/coords.js";

export interface SmoothedPlayer {
  id: string;
  team: PlayerState["team"];
  class: PlayerState["class"];
  status: PlayerState["status"];
  displayName: string;
  hp: number;
  maxHp: number;
  lane: PlayerState["lane"];
  x: number;
  y: number;
  z: number;
  /** Y rotation (facing) in world space. */
  facingY: number;
  moving: boolean;
}

const LERP = 12;

export function useSmoothedPlayers(players: PlayerState[] | undefined) {
  const mapRef = useRef(new Map<string, SmoothedPlayer>());

  useFrame((_, dt) => {
    const ids = new Set<string>();
    if (players) {
      for (const p of players) {
        ids.add(p.id);
        const [wx, , wz] = serverToWorld(p.position.x, p.position.z);
        let entry = mapRef.current.get(p.id);
        if (!entry) {
          entry = {
            id: p.id,
            team: p.team,
            class: p.class,
            status: p.status,
            displayName: p.displayName,
            hp: p.hp,
            maxHp: p.maxHp,
            lane: p.lane,
            x: wx,
            y: 0,
            z: wz,
            facingY: 0,
            moving: false,
          };
          mapRef.current.set(p.id, entry);
        } else {
          const prevX = entry.x;
          const prevZ = entry.z;
          entry.team = p.team;
          entry.class = p.class;
          entry.status = p.status;
          entry.displayName = p.displayName;
          entry.hp = p.hp;
          entry.maxHp = p.maxHp;
          entry.lane = p.lane;
          const t = 1 - Math.exp(-LERP * dt);
          entry.x += (wx - entry.x) * t;
          entry.z += (wz - entry.z) * t;
          const vx = entry.x - prevX;
          const vz = entry.z - prevZ;
          const speed = Math.hypot(vx, vz);
          entry.moving = speed > 0.002 && p.status === "alive";
          if (speed > 0.0008) {
            const target = Math.atan2(vx, vz);
            let diff = target - entry.facingY;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            entry.facingY += diff * Math.min(1, t * 1.4);
          }
        }
      }
    }
    for (const id of [...mapRef.current.keys()]) {
      if (!ids.has(id)) mapRef.current.delete(id);
    }
  });

  return mapRef;
}