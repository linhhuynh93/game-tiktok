import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CombatVfxEvent, StructureState } from "../../../shared/types.js";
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
  structures,
}: {
  events: CombatVfxEvent[];
  playerPos: Map<string, { x: number; z: number }>;
  structures?: StructureState[];
}) {
  const seen = useRef(new Set<string>());
  const active = useRef<ActiveVfx[]>([]);
  const group = useRef<THREE.Group>(null);
  const meshPool = useRef<THREE.Mesh[]>([]);

  const structPos = useMemo(() => {
    const m = new Map<string, { x: number; z: number }>();
    for (const s of structures ?? []) {
      const [x, , z] = serverToWorld(s.position.x, s.position.z);
      m.set(s.id, { x, z });
    }
    return m;
  }, [structures]);

  useEffect(() => {
    for (const ev of events) {
      if (seen.current.has(ev.id)) continue;
      seen.current.add(ev.id);
      if (seen.current.size > MAX_COMBAT_VFX_EVENTS * 4) {
        const arr = [...seen.current];
        seen.current = new Set(arr.slice(-MAX_COMBAT_VFX_EVENTS * 2));
      }
      let pos =
        (ev.targetId && playerPos.get(ev.targetId)) ||
        (ev.structureId && structPos.get(ev.structureId)) ||
        (ev.sourceId && playerPos.get(ev.sourceId));
      const [x, , z] = pos
        ? [pos.x, 0, pos.z]
        : serverToWorld(0, 0);
      const life = LIFE_MS[ev.kind];
      active.current.push({
        id: ev.id,
        kind: ev.kind,
        x,
        z,
        born: ev.at || Date.now(),
        life,
      });
      if (active.current.length > MAX_COMBAT_VFX_EVENTS) {
        active.current = active.current.slice(-MAX_COMBAT_VFX_EVENTS);
      }
    }
  }, [events, playerPos, structPos]);

  useFrame(() => {
    const now = Date.now();
    const live = active.current.filter((v) => now - v.born < v.life);
    active.current = live;
    const g = group.current;
    if (!g) return;

    while (meshPool.current.length < live.length) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.12, 0.2, 12),
        new THREE.MeshBasicMaterial({
          transparent: true,
          side: THREE.DoubleSide,
        }),
      );
      meshPool.current.push(m);
      g.add(m);
    }
    for (let i = 0; i < meshPool.current.length; i++) {
      const mesh = meshPool.current[i]!;
      if (i >= live.length) {
        mesh.visible = false;
        continue;
      }
      const v = live[i]!;
      const t = (now - v.born) / v.life;
      const scale = 0.35 + t * 0.9;
      mesh.visible = true;
      mesh.position.set(v.x, 0.9, v.z);
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.setScalar(scale);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(
        v.kind === "skill"
          ? "#a78bfa"
          : v.kind === "tower"
            ? "#fbbf24"
            : v.kind === "structure"
              ? "#f87171"
              : "#fef08a",
      );
      mat.opacity = 1 - t;
    }
  });

  return <group ref={group} />;
}