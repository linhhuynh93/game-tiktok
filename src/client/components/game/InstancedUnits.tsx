import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { PlayerState, UnitClass } from "../../../shared/types.js";
import { useSmoothedPlayers, type SmoothedPlayer } from "../../hooks/useSmoothedPlayers.js";

const MAX = 520;
const TEAM = {
  BLUE: { cloth: "#4a9fd4", metal: "#8eb4c8", leather: "#6a5a48" },
  RED: { cloth: "#e06b5a", metal: "#d4a090", leather: "#6a4a42" },
} as const;
const SKIN = "#e8dcc8";

type BucketKey = `${PlayerState["team"]}:${UnitClass}`;
type PartKey = "torso" | "head" | "legL" | "legR" | "armL" | "armR" | "weapon" | "extra";

const BUCKETS: BucketKey[] = [];
for (const team of ["BLUE", "RED"] as const) {
  for (const cl of ["WARRIOR", "ARCHER", "MAGE", "ENGINEER"] as const) {
    BUCKETS.push(`${team}:${cl}`);
  }
}

const PARTS: PartKey[] = ["torso", "head", "legL", "legR", "armL", "armR", "weapon", "extra"];

const dummy = new THREE.Object3D();
const color = new THREE.Color();

function bucketOf(p: { team: PlayerState["team"]; class: UnitClass }): BucketKey {
  return `${p.team}:${p.class}`;
}

function classPose(
  cl: UnitClass,
  time: number,
  i: number,
  moving: boolean,
  ghost: boolean,
): { swing: number; bob: number; breathe: number } {
  const bob = ghost ? 0 : moving ? Math.sin(time * 9 + i) * 0.05 : Math.sin(time * 2 + i) * 0.015;
  const swing = ghost ? 0 : Math.sin(time * 5 + i * 0.3) * (moving ? 0.35 : 0.08);
  const breathe = ghost ? 0 : Math.sin(time * 3 + i) * 0.02;
  return { swing, bob, breathe };
}

function partOffset(
  part: PartKey,
  cl: UnitClass,
  swing: number,
  bob: number,
  breathe: number,
): THREE.Vector3 {
  const v = new THREE.Vector3();
  switch (part) {
    case "torso":
      v.set(0, 0.52 + bob + breathe, 0);
      break;
    case "head":
      v.set(0, 0.95 + bob, 0);
      break;
    case "legL":
      v.set(-0.12, 0.22 + (movingLeg(swing) ? swing * 0.12 : 0), 0.04);
      break;
    case "legR":
      v.set(0.12, 0.22 + (movingLeg(swing) ? -swing * 0.12 : 0), -0.04);
      break;
    case "armL":
      v.set(-0.28, 0.58 + breathe, 0);
      break;
    case "armR":
      v.set(0.28, 0.58 + swing * 0.15, 0);
      break;
    case "weapon":
      if (cl === "ARCHER") v.set(0.32, 0.62, -0.12);
      else if (cl === "MAGE") v.set(0.22, 0.55, 0);
      else v.set(0.35, 0.55 + swing * 0.2, 0.08);
      break;
    case "extra":
      if (cl === "WARRIOR") v.set(-0.38, 0.5, 0.05);
      else if (cl === "ARCHER") v.set(-0.28, 0.7, -0.08);
      else if (cl === "MAGE") v.set(0, 1.15, 0);
      else v.set(-0.22, 0.72, -0.12);
      break;
  }
  return v;
}

function movingLeg(swing: number): boolean {
  return Math.abs(swing) > 0.05;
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
  const partRefs = useRef<Partial<Record<BucketKey, Partial<Record<PartKey, THREE.InstancedMesh | null>>>>>({});
  const counts = useRef<Record<BucketKey, number>>(
    Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<BucketKey, number>,
  );
  const idBySlot = useRef<Map<string, { key: BucketKey; index: number }>>(new Map());
  const time = useRef(0);
  const { raycaster, pointer, camera } = useThree();

  const geos = useMemo(() => {
    return {
      torso: {
        WARRIOR: new THREE.BoxGeometry(0.38, 0.42, 0.28),
        ARCHER: new THREE.BoxGeometry(0.26, 0.4, 0.22),
        MAGE: new THREE.ConeGeometry(0.22, 0.55, 6),
        ENGINEER: new THREE.BoxGeometry(0.34, 0.38, 0.3),
      },
      head: {
        WARRIOR: new THREE.BoxGeometry(0.22, 0.22, 0.22),
        ARCHER: new THREE.ConeGeometry(0.14, 0.2, 5),
        MAGE: new THREE.ConeGeometry(0.16, 0.32, 4),
        ENGINEER: new THREE.BoxGeometry(0.24, 0.18, 0.22),
      },
      limb: new THREE.BoxGeometry(0.1, 0.28, 0.1),
      weapon: {
        WARRIOR: new THREE.BoxGeometry(0.07, 0.55, 0.12),
        ARCHER: new THREE.TorusGeometry(0.16, 0.035, 4, 10),
        MAGE: new THREE.CylinderGeometry(0.04, 0.05, 0.65, 5),
        ENGINEER: new THREE.BoxGeometry(0.14, 0.4, 0.1),
      },
      extra: {
        WARRIOR: new THREE.CylinderGeometry(0.2, 0.22, 0.06, 6),
        ARCHER: new THREE.BoxGeometry(0.08, 0.22, 0.06),
        MAGE: new THREE.TorusGeometry(0.18, 0.02, 4, 12),
        ENGINEER: new THREE.BoxGeometry(0.22, 0.2, 0.14),
      },
    };
  }, []);

  useFrame((_, dt) => {
    time.current += dt;
    const assignments = Object.fromEntries(BUCKETS.map((b) => [b, [] as SmoothedPlayer[]])) as Record<
      BucketKey,
      SmoothedPlayer[]
    >;

    for (const p of mapRef.current.values()) {
      assignments[bucketOf(p)].push(p);
    }

    idBySlot.current.clear();
    for (const key of BUCKETS) {
      const list = assignments[key].slice(0, MAX);
      counts.current[key] = list.length;
      const [, cl] = key.split(":") as [string, UnitClass];
      const team = key.startsWith("BLUE") ? "BLUE" : "RED";
      const pal = TEAM[team];

      for (const part of PARTS) {
        const mesh = partRefs.current[key]?.[part];
        if (!mesh) continue;

        for (let i = 0; i < list.length; i++) {
          const p = list[i]!;
          idBySlot.current.set(p.id, { key, index: i });
          const ghost = p.status !== "alive";
          const pose = classPose(cl, time.current, i, p.moving, ghost);
          const scale = ghost ? 0.38 : 1;
          const off = partOffset(part, cl, pose.swing, pose.bob, pose.breathe);
          dummy.position.set(p.x + off.x * scale, off.y * scale, p.z + off.z * scale);
          dummy.rotation.set(
            part === "weapon" ? pose.swing : 0,
            p.facingY,
            0,
          );
          if (part === "weapon" && cl === "ARCHER") {
            dummy.rotation.x = Math.PI / 2 + pose.swing * 0.2;
          }
          dummy.scale.setScalar(scale);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);

          if (part === "torso" && mesh.instanceColor) {
            color.set(pal.cloth);
            if (ghost) color.multiplyScalar(0.45);
            mesh.setColorAt(i, color);
          }
        }
        mesh.count = list.length;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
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
        const mesh = partRefs.current[key]?.torso;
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

  useEffect(() => {
    return () => {
      for (const g of Object.values(geos.torso)) g.dispose();
      for (const g of Object.values(geos.head)) g.dispose();
      geos.limb.dispose();
      for (const g of Object.values(geos.weapon)) g.dispose();
      for (const g of Object.values(geos.extra)) g.dispose();
    };
  }, [geos]);

  return (
    <group>
      {BUCKETS.map((key) => {
        const [, cl] = key.split(":") as [string, UnitClass];
        const team = key.startsWith("BLUE") ? "BLUE" : "RED";
        const pal = TEAM[team];
        const setRef = (part: PartKey) => (r: THREE.InstancedMesh | null) => {
          if (!partRefs.current[key]) partRefs.current[key] = {};
          partRefs.current[key]![part] = r;
        };
        const geoFor = (part: PartKey) => {
          if (part === "torso" || part === "head" || part === "weapon" || part === "extra") {
            return geos[part][cl];
          }
          return geos.limb;
        };
        const matFor = (part: PartKey) => {
          if (part === "torso") return <meshStandardMaterial flatShading vertexColors />;
          if (part === "head") return <meshStandardMaterial color={part === "head" && cl === "ENGINEER" ? pal.metal : SKIN} flatShading />;
          if (part === "weapon") return <meshStandardMaterial color={cl === "MAGE" ? "#a78bfa" : "#c9a227"} flatShading emissive={cl === "MAGE" ? "#6b4fa8" : "#000"} emissiveIntensity={cl === "MAGE" ? 0.35 : 0} />;
          if (part === "extra") return <meshStandardMaterial color={cl === "WARRIOR" ? pal.metal : pal.leather} flatShading />;
          return <meshStandardMaterial color={part === "legL" || part === "legR" ? pal.leather : pal.metal} flatShading />;
        };

        return (
          <group key={key}>
            {PARTS.map((part) => (
              <instancedMesh
                key={part}
                ref={setRef(part)}
                args={[geoFor(part), undefined, MAX]}
                castShadow={shadows && (part === "torso" || part === "head")}
                frustumCulled={false}
              >
                {matFor(part)}
              </instancedMesh>
            ))}
          </group>
        );
      })}
      {selectedId && mapRef.current.get(selectedId) && (
        <SelectionRing target={mapRef.current.get(selectedId)!} />
      )}
    </group>
  );
}

function SelectionRing({ target }: { target: import("../../hooks/useSmoothedPlayers.js").SmoothedPlayer }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z += dt * 2;
  });
  return (
    <mesh ref={ref} position={[target.x, 0.08, target.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.42, 0.52, 24]} />
      <meshBasicMaterial color="#e8c547" transparent opacity={0.85} side={THREE.DoubleSide} />
    </mesh>
  );
}