import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { CombatVfxEvent } from "../../../shared/types.js";
import { MAX_COMBAT_VFX_EVENTS } from "../../../shared/config.js";
import { serverToWorld } from "../../utils/coords.js";

interface ActiveVfx {
  id: string;
  kind: CombatVfxEvent["kind"];
  x: number;
  z: number;
  born: number;
  life: number;
}

const LIFE_MS = { hit: 400, skill: 700, tower: 550, structure: 650 } as const;

export function CombatVfxLayer({
  events,
  playerPos,
}: {
  events: CombatVfxEvent[];
  playerPos: Map<string, { x: number; z: number }>;
}) {
  const seen = useRef(new Set<string>());
  const [active, setActive] = useState<ActiveVfx[]>([]);
  const pool = useRef<ActiveVfx[]>([]);

  useEffect(() => {
    for (const ev of events) {
      if (seen.current.has(ev.id)) continue;
      seen.current.add(ev.id);
      if (seen.current.size > MAX_COMBAT_VFX_EVENTS * 4) {
        const arr = [...seen.current];
        seen.current = new Set(arr.slice(-MAX_COMBAT_VFX_EVENTS * 2));
      }
      const pos =
        (ev.targetId && playerPos.get(ev.targetId)) ||
        (ev.sourceId && playerPos.get(ev.sourceId));
      const [x, , z] = pos
        ? [pos.x, 0, pos.z]
        : serverToWorld(0, 0);
      const life = LIFE_MS[ev.kind];
      const item: ActiveVfx = {
        id: ev.id,
        kind: ev.kind,
        x,
        z,
        born: ev.at || Date.now(),
        life,
      };
      pool.current.push(item);
    }
  }, [events, playerPos]);

  useFrame(() => {
    const now = Date.now();
    if (pool.current.length) {
      setActive((a) => {
        const merged = [...a, ...pool.current].slice(-MAX_COMBAT_VFX_EVENTS);
        pool.current = [];
        return merged.filter((v) => now - v.born < v.life);
      });
    } else {
      setActive((a) => a.filter((v) => now - v.born < v.life));
    }
  });

  return (
    <group>
      {active.map((v) => {
        const t = (Date.now() - v.born) / v.life;
        const scale = 0.35 + t * 0.9;
        const col =
          v.kind === "skill"
            ? "#a78bfa"
            : v.kind === "tower"
              ? "#fbbf24"
              : v.kind === "structure"
                ? "#f87171"
                : "#fef08a";
        return (
          <mesh key={v.id} position={[v.x, 0.9, v.z]}>
            <ringGeometry args={[scale * 0.3, scale * 0.45, 12]} />
            <meshBasicMaterial
              color={col}
              transparent
              opacity={1 - t}
              side={THREE.DoubleSide}
            />
          </mesh>
        );
      })}
    </group>
  );
}