import { useMemo } from "react";
import * as THREE from "three";
import { FIELD } from "../../../shared/config.js";
import { mulberry32 } from "../../utils/seeded.js";
import { serverToWorld } from "../../utils/coords.js";

function worldX(sx: number): number {
  return sx * 0.075;
}
function worldZ(sz: number): number {
  return sz * -0.18;
}

export function Terrain() {
  const decor = useMemo(() => {
    const rnd = mulberry32(0xca57e1e);
    const items: { x: number; z: number; s: number; kind: "tree" | "rock" }[] =
      [];
    for (let i = 0; i < 48; i++) {
      const sx = FIELD.minX + rnd() * (FIELD.maxX - FIELD.minX);
      const sz = FIELD.minZ + rnd() * (FIELD.maxZ - FIELD.minZ);
      if (Math.abs(sz - FIELD.laneZ.TOP) < 8) continue;
      if (Math.abs(sz - FIELD.laneZ.MID) < 6) continue;
      if (Math.abs(sz - FIELD.laneZ.BOT) < 8) continue;
      if (Math.abs(sx) < 35 && Math.abs(sz) < 25) continue;
      const [x, , z] = serverToWorld(sx, sz);
      items.push({
        x,
        z,
        s: 0.4 + rnd() * 0.6,
        kind: rnd() > 0.55 ? "tree" : "rock",
      });
    }
    return items;
  }, []);

  const wx0 = worldX(FIELD.minX);
  const wx1 = worldX(FIELD.maxX);
  const wz0 = worldZ(FIELD.maxZ);
  const wz1 = worldZ(FIELD.minZ);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[Math.abs(wx1 - wx0) + 3, Math.abs(wz1 - wz0) + 3]} />
        <meshStandardMaterial color="#2d4a3a" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]}>
        <planeGeometry args={[Math.abs(wx1 - wx0) + 6, Math.abs(wz1 - wz0) + 6]} />
        <meshStandardMaterial color="#1a2838" roughness={1} />
      </mesh>
      {[
        FIELD.laneZ.TOP,
        FIELD.laneZ.MID,
        FIELD.laneZ.BOT,
      ].map((lz) => (
        <mesh
          key={lz}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.01, worldZ(lz)]}
        >
          <planeGeometry args={[Math.abs(wx1 - wx0) - 1, 1.1]} />
          <meshStandardMaterial color="#3e5e48" roughness={0.85} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <planeGeometry args={[1.8, Math.abs(wz1 - wz0)]} />
        <meshStandardMaterial color="#4a7aa8" transparent opacity={0.65} />
      </mesh>
      {decor.map((d, i) =>
        d.kind === "tree" ? (
          <group key={i} position={[d.x, 0, d.z]}>
            <mesh position={[0, d.s * 0.8, 0]} castShadow>
              <coneGeometry args={[d.s * 0.45, d.s * 1.6, 5]} />
              <meshStandardMaterial color="#2f5c3a" flatShading />
            </mesh>
            <mesh position={[0, d.s * 0.25, 0]}>
              <cylinderGeometry args={[d.s * 0.12, d.s * 0.14, d.s * 0.5, 4]} />
              <meshStandardMaterial color="#4a3528" flatShading />
            </mesh>
          </group>
        ) : (
          <mesh key={i} position={[d.x, d.s * 0.25, d.z]} castShadow>
            <dodecahedronGeometry args={[d.s * 0.35, 0]} />
            <meshStandardMaterial color="#5a5f68" flatShading />
          </mesh>
        ),
      )}
    </group>
  );
}