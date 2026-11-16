import { useMemo } from "react";
import type { StructureState, Team } from "../../../shared/types.js";
import { serverToWorld } from "../../utils/coords.js";

const TEAM_COL = { BLUE: "#4a9fd4", RED: "#e06b5a" } as const;
const STONE = "#6b7280";

function CastleSide({
  structures,
  team,
}: {
  structures: StructureState[];
  team: Team;
}) {
  const mine = structures.filter((s) => s.team === team);
  const gate = mine.find((s) => s.kind === "gate");
  const core = mine.find((s) => s.kind === "core");
  const towers = mine.filter((s) => s.kind === "tower");

  const coreDead = !core || core.hp <= 0;
  const gateUp = gate && gate.hp > 0;
  const accent = TEAM_COL[team];

  if (!core) return null;
  const [cx, , cz] = serverToWorld(core.position.x, core.position.z);

  return (
    <group>
      <group position={[cx, 0, cz]}>
        <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.4, 2.4, 2.2]} />
          <meshStandardMaterial color={coreDead ? "#3a3f45" : STONE} flatShading />
        </mesh>
        <mesh position={[-0.9, 2.4, 0]} castShadow>
          <boxGeometry args={[0.7, 1.4, 0.7]} />
          <meshStandardMaterial color={STONE} flatShading />
        </mesh>
        <mesh position={[0.9, 2.4, 0]} castShadow>
          <boxGeometry args={[0.7, 1.4, 0.7]} />
          <meshStandardMaterial color={STONE} flatShading />
        </mesh>
        <mesh position={[0, 3.35, 0]}>
          <coneGeometry args={[0.55, 0.9, 4]} />
          <meshStandardMaterial color={accent} flatShading />
        </mesh>
        <mesh position={[0, 4.1, 0]}>
          <octahedronGeometry args={[coreDead ? 0.35 : 0.55, 0]} />
          <meshStandardMaterial
            color={accent}
            emissive={accent}
            emissiveIntensity={coreDead ? 0.1 : 0.45}
            transparent
            opacity={gateUp && !core.vulnerable ? 0.35 : 1}
          />
        </mesh>
        {coreDead && (
          <>
            <mesh position={[0.6, 0.3, 0.4]} rotation={[0, 0.3, 0]}>
              <boxGeometry args={[0.5, 0.35, 0.4]} />
              <meshStandardMaterial color="#444" />
            </mesh>
            <mesh position={[-0.5, 0.25, -0.3]}>
              <boxGeometry args={[0.6, 0.3, 0.5]} />
              <meshStandardMaterial color="#444" />
            </mesh>
          </>
        )}
      </group>
      {core.hp > 0 && !core.vulnerable && <mesh position={[cx, 2.2, cz]}><sphereGeometry args={[1.65, 12, 8]} /><meshBasicMaterial color={accent} wireframe transparent opacity={0.15} /></mesh>}
      {gate && gate.hp > 0 && (
        <group position={serverToWorld(gate.position.x, gate.position.z)}>
          <mesh position={[0, 0.9, 0]} castShadow>
            <boxGeometry args={[0.35, 1.8, 2.6]} />
            <meshStandardMaterial color="#5c4a38" flatShading />
          </mesh>
          <mesh position={[-0.5, 1.5, 0]}>
            <boxGeometry args={[0.25, 0.4, 0.25]} />
            <meshStandardMaterial color={STONE} />
          </mesh>
          <mesh position={[0.5, 1.5, 0]}>
            <boxGeometry args={[0.25, 0.4, 0.25]} />
            <meshStandardMaterial color={STONE} />
          </mesh>
        </group>
      )}
      {towers.map((t) => {
        if (t.hp <= 0) return null;
        const [tx, , tz] = serverToWorld(t.position.x, t.position.z);
        return (
          <group key={t.id} position={[tx, 0, tz]}>
            <mesh position={[0, 1.1, 0]} castShadow>
              <cylinderGeometry args={[0.45, 0.55, 2.2, 6]} />
              <meshStandardMaterial color={STONE} flatShading />
            </mesh>
            <mesh position={[0, 2.35, 0]}>
              <coneGeometry args={[0.6, 0.7, 4]} />
              <meshStandardMaterial color={accent} flatShading />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function Castles({ structures }: { structures: StructureState[] }) {
  const list = useMemo(() => structures, [structures]);
  return (
    <>
      <CastleSide structures={list} team="BLUE" />
      <CastleSide structures={list} team="RED" />
    </>
  );
}