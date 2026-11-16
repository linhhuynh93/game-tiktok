import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { PlayerState, UnitClass } from "../../../shared/types.js";
import type { SmoothedPlayer } from "../../hooks/useSmoothedPlayers.js";
import { useSmoothedPlayers } from "../../hooks/useSmoothedPlayers.js";

const MAX = 520;
const TEAM_COLOR = { BLUE: "#4a9fd4", RED: "#e06b5a" } as const;

type BucketKey = `${PlayerState["team"]}:${UnitClass}`;

const BUCKETS: BucketKey[] = [];
for (const team of ["BLUE", "RED"] as const) {
  for (const cl of ["WARRIOR", "ARCHER", "MAGE", "ENGINEER"] as const) {
    BUCKETS.push(`${team}:${cl}`);
  }
}

const dummy = new THREE.Object3D();
const color = new THREE.Color();

function bucketOf(p: SmoothedPlayer): BucketKey {
  return `${p.team}:${p.class}`;
}

export function InstancedUnits({
  players,
  selectedId,
  onSelect,
  shadows,
}: {
  players: PlayerState[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  shadows: boolean;
}) {
  const mapRef = useSmoothedPlayers(players);
  const bodyRefs = useRef<Partial<Record<BucketKey, THREE.InstancedMesh | null>>>({});
  const headRefs = useRef<Partial<Record<BucketKey, THREE.InstancedMesh | null>>>({});
  const weaponRefs = useRef<Partial<Record<BucketKey, THREE.InstancedMesh | null>>>({});
  const counts = useRef<Record<BucketKey, number>>(Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<BucketKey, number>);
  const idBySlot = useRef<Map<string, { key: BucketKey; index: number }>>(new Map());
  const time = useRef(0);
  const { raycaster, pointer, camera } = useThree();

  const bodyGeo = useMemo(() => new THREE.CapsuleGeometry(0.22, 0.35, 4, 6), []);
  const headGeo = useMemo(() => new THREE.SphereGeometry(0.18, 6, 5), []);
  const weaponGeos = useMemo(
    () => ({
      WARRIOR: new THREE.BoxGeometry(0.08, 0.45, 0.06),
      ARCHER: new THREE.TorusGeometry(0.15, 0.04, 4, 8),
      MAGE: new THREE.ConeGeometry(0.08, 0.5, 4),
      ENGINEER: new THREE.BoxGeometry(0.15, 0.35, 0.12),
    }),
    [],
  );

  useFrame((_, dt) => {
    time.current += dt;
    const assignments: Record<BucketKey, SmoothedPlayer[]> = Object.fromEntries(
      BUCKETS.map((b) => [b, [] as SmoothedPlayer[]]),
    ) as Record<BucketKey, SmoothedPlayer[]>;

    for (const p of mapRef.current.values()) {
      assignments[bucketOf(p)].push(p);
    }

    idBySlot.current.clear();
    for (const key of BUCKETS) {
      const list = assignments[key].slice(0, MAX);
      counts.current[key] = list.length;
      const body = bodyRefs.current[key];
      const head = headRefs.current[key];
      const weapon = weaponRefs.current[key];
      if (!body || !head || !weapon) continue;

      for (let i = 0; i < list.length; i++) {
        const p = list[i]!;
        idBySlot.current.set(p.id, { key, index: i });
        const ghost = p.status !== "alive";
        const bob = ghost ? 0 : Math.sin(time.current * 6 + i) * 0.04;
        const swing = ghost ? 0 : Math.sin(time.current * 4 + i * 0.3) * 0.25;
        const scale = ghost ? 0.35 : 1;
        dummy.position.set(p.x, 0.55 * scale + bob, p.z);
        dummy.rotation.set(0, p.team === "BLUE" ? Math.PI / 2 : -Math.PI / 2, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        body.setMatrixAt(i, dummy.matrix);
        color.set(TEAM_COLOR[p.team]);
        if (ghost) color.multiplyScalar(0.45);
        body.setColorAt(i, color);

        dummy.position.set(p.x, 1.05 * scale + bob, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        head.setMatrixAt(i, dummy.matrix);

        dummy.position.set(
          p.x + (p.team === "BLUE" ? 0.35 : -0.35),
          0.75 * scale + bob,
          p.z,
        );
        dummy.rotation.set(swing, 0, 0);
        dummy.scale.setScalar(scale * 0.7);
        dummy.updateMatrix();
        weapon.setMatrixAt(i, dummy.matrix);
      }

      body.count = list.length;
      head.count = list.length;
      weapon.count = list.length;
      body.instanceMatrix.needsUpdate = true;
      head.instanceMatrix.needsUpdate = true;
      weapon.instanceMatrix.needsUpdate = true;
      if (body.instanceColor) body.instanceColor.needsUpdate = true;
    }
  });

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const el = e.target as HTMLElement;
      if (el.tagName !== "CANVAS") return;
      const rect = el.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      let best: { id: string; dist: number } | null = null;
      for (const key of BUCKETS) {
        const mesh = bodyRefs.current[key];
        if (!mesh || mesh.count === 0) continue;
        const hit = raycaster.intersectObject(mesh, false);
        if (hit[0]?.instanceId != null) {
          const idx = hit[0].instanceId;
          for (const [id, slot] of idBySlot.current) {
            if (slot.key === key && slot.index === idx) {
              if (!best || hit[0].distance < best.dist) {
                best = { id, dist: hit[0].distance };
              }
            }
          }
        }
      }
      onSelect(best?.id ?? null);
    };
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, [camera, onSelect, pointer, raycaster]);

  return (
    <group>
      {BUCKETS.map((key) => {
        const [, cl] = key.split(":") as [string, UnitClass];
        const weaponGeo = weaponGeos[cl];
        return (
          <group key={key}>
            <instancedMesh
              ref={(r) => {
                bodyRefs.current[key] = r;
              }}
              args={[bodyGeo, undefined, MAX]}
              castShadow={shadows}
              frustumCulled={false}
            >
              <meshStandardMaterial flatShading vertexColors />
            </instancedMesh>
            <instancedMesh
              ref={(r) => {
                headRefs.current[key] = r;
              }}
              args={[headGeo, undefined, MAX]}
              castShadow={shadows}
              frustumCulled={false}
            >
              <meshStandardMaterial color="#e8dcc8" flatShading />
            </instancedMesh>
            <instancedMesh
              ref={(r) => {
                weaponRefs.current[key] = r;
              }}
              args={[weaponGeo, undefined, MAX]}
              frustumCulled={false}
            >
              <meshStandardMaterial color="#c9a227" flatShading />
            </instancedMesh>
          </group>
        );
      })}
      {selectedId && mapRef.current.get(selectedId) && (
        <SelectionRing target={mapRef.current.get(selectedId)!} />
      )}
    </group>
  );
}

function SelectionRing({ target }: { target: SmoothedPlayer }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 2;
  });
  return (
    <mesh ref={ref} position={[target.x, 0.08, target.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.45, 0.55, 24]} />
      <meshBasicMaterial color="#e8c547" transparent opacity={0.85} side={THREE.DoubleSide} />
    </mesh>
  );
}