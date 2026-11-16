import { useMemo } from "react";
import * as THREE from "three";
import {
  BASE,
  BF,
  decorAllowed,
  lanePolyline,
  riverPolyline,
} from "../../../shared/battlefield.js";
import { mulberry32 } from "../../utils/seeded.js";
import { serverToWorld } from "../../utils/coords.js";

function worldX(sx: number): number {
  return sx * 0.075;
}
function worldZ(sz: number): number {
  return sz * -0.18;
}

function LaneRibbon({ lane, color }: { lane: "TOP" | "MID" | "BOT"; color: string }) {
  const segments = useMemo(() => {
    const pts = lanePolyline(lane);
    const out: { mid: THREE.Vector3; len: number; rot: number }[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const [ax, , az] = serverToWorld(a.x, a.z);
      const [bx, , bz] = serverToWorld(b.x, b.z);
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      out.push({
        mid: new THREE.Vector3((ax + bx) / 2, 0.03, (az + bz) / 2),
        len: len + 0.02,
        rot: Math.atan2(dz, dx),
      });
    }
    return out;
  }, [lane]);

  return (
    <group>
      {segments.map((s, i) => (
        <mesh
          key={i}
          position={s.mid}
          rotation={[-Math.PI / 2, 0, -s.rot]}
          receiveShadow
        >
          <planeGeometry args={[s.len, lane === "MID" ? 0.42 : 0.36]} />
          <meshStandardMaterial color={color} roughness={0.82} />
        </mesh>
      ))}
      {segments.map((s, i) =>
        i % 5 === 0 ? (
          <mesh
            key={`edge-${i}`}
            position={[s.mid.x, 0.028, s.mid.z]}
            rotation={[-Math.PI / 2, 0, -s.rot]}
          >
            <planeGeometry args={[s.len, lane === "MID" ? 0.52 : 0.46]} />
            <meshStandardMaterial color="#4a4035" roughness={0.95} />
          </mesh>
        ) : null,
      )}
    </group>
  );
}

function RiverMesh() {
  const strip = useMemo(() => {
    const pts = riverPolyline();
    const positions: number[] = [];
    const indices: number[] = [];
    const halfW = 0.35;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const [ax, , az] = serverToWorld(a.x, a.z);
      const [bx, , bz] = serverToWorld(b.x, b.z);
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz) || 1;
      const px = (-dz / len) * halfW;
      const pz = (dx / len) * halfW;
      const base = positions.length / 3;
      positions.push(
        ax + px, 0.025, az + pz,
        ax - px, 0.025, az - pz,
        bx + px, 0.025, bz + pz,
        bx - px, 0.025, bz - pz,
      );
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <mesh geometry={strip} receiveShadow>
      <meshStandardMaterial
        color="#3d8cc4"
        transparent
        opacity={0.55}
        roughness={0.25}
        metalness={0.15}
      />
    </mesh>
  );
}

export function Terrain() {
  const wx0 = worldX(BF.minX);
  const wx1 = worldX(BF.maxX);
  const wz0 = worldZ(BF.maxZ);
  const wz1 = worldZ(BF.minZ);
  const w = Math.abs(wx1 - wx0);
  const h = Math.abs(wz1 - wz0);

  const trees = useMemo(() => {
    const rnd = mulberry32(0xca57e1e);
    const pts: { x: number; z: number; s: number; kind: "tree" | "rock" | "bush" }[] = [];
    for (let i = 0; i < 220; i++) {
      const sx = BF.minX + rnd() * (BF.maxX - BF.minX);
      const sz = BF.minZ + rnd() * (BF.maxZ - BF.minZ);
      if (!decorAllowed({ x: sx, z: sz })) continue;
      const roll = rnd();
      const kind = roll > 0.72 ? "rock" : roll > 0.35 ? "tree" : "bush";
      const [x, , z] = serverToWorld(sx, sz);
      pts.push({ x, z, s: 0.35 + rnd() * 0.65, kind });
    }
    return pts;
  }, []);

  const treeMesh = useMemo(() => {
    const cone = new THREE.ConeGeometry(0.35, 1.2, 5);
    const mat = new THREE.MeshStandardMaterial({ color: "#2f5c3a", flatShading: true });
    const m = new THREE.InstancedMesh(cone, mat, trees.filter((t) => t.kind === "tree").length);
    m.castShadow = true;
    const dummy = new THREE.Object3D();
    let i = 0;
    for (const t of trees) {
      if (t.kind !== "tree") continue;
      dummy.position.set(t.x, t.s * 0.6, t.z);
      dummy.scale.setScalar(t.s);
      dummy.updateMatrix();
      m.setMatrixAt(i++, dummy.matrix);
    }
    m.count = i;
    return m;
  }, [trees]);

  const rockMesh = useMemo(() => {
    const dode = new THREE.DodecahedronGeometry(0.4, 0);
    const mat = new THREE.MeshStandardMaterial({ color: "#5a5f68", flatShading: true });
    const rocks = trees.filter((t) => t.kind === "rock");
    const m = new THREE.InstancedMesh(dode, mat, rocks.length);
    m.castShadow = true;
    const dummy = new THREE.Object3D();
    rocks.forEach((t, i) => {
      dummy.position.set(t.x, t.s * 0.25, t.z);
      dummy.scale.setScalar(t.s);
      dummy.rotation.y = i * 0.7;
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.count = rocks.length;
    return m;
  }, [trees]);

  const [bx, , bz] = serverToWorld(BASE.BLUE.x, BASE.BLUE.z);
  const [rx, , rz] = serverToWorld(BASE.RED.x, BASE.RED.z);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, 0]} receiveShadow>
        <planeGeometry args={[w + 4, h + 4]} />
        <meshStandardMaterial color="#1a2838" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
        <planeGeometry args={[w + 1.5, h + 1.5]} />
        <meshStandardMaterial color="#2d4a3a" roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <ringGeometry
          args={[
            Math.min(w, h) * 0.32,
            Math.min(w, h) * 0.48,
            6,
            1,
            0,
            Math.PI * 2,
          ]}
        />
        <meshStandardMaterial color="#3a5248" roughness={0.88} side={THREE.DoubleSide} />
      </mesh>
      <LaneRibbon lane="TOP" color="#b8a484" />
      <LaneRibbon lane="MID" color="#c4ad84" />
      <LaneRibbon lane="BOT" color="#b8a484" />
      <RiverMesh />
      {trees
        .filter((t) => t.kind === "bush")
        .map((t, i) => (
          <mesh key={`b-${i}`} position={[t.x, 0.15, t.z]} castShadow>
            <sphereGeometry args={[t.s * 0.25, 5, 4]} />
            <meshStandardMaterial color="#3d6b42" flatShading />
          </mesh>
        ))}
      <primitive object={treeMesh} />
      <primitive object={rockMesh} />
      <mesh position={[bx, 0.02, bz]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.1, 12]} />
        <meshStandardMaterial color="#556b60" roughness={0.9} />
      </mesh>
      <mesh position={[rx, 0.02, rz]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.1, 12]} />
        <meshStandardMaterial color="#556b60" roughness={0.9} />
      </mesh>
    </group>
  );
}