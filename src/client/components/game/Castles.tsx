import { useMemo } from "react";
import type { StructureState, Team } from "../../../shared/types.js";
import { serverToWorld } from "../../utils/coords.js";

const TEAM_COL = { BLUE: "#4a9fd4", RED: "#e06b5a" } as const;
const STONE = "#6b7280";
const WALL = "#5c5f66";

function TowerModel({
  t,
  accent,
}: {
  t: StructureState;
  accent: string;
}) {
  const [tx, , tz] = serverToWorld(t.position.x, t.position.z);
  const pct = t.maxHp > 0 ? t.hp / t.maxHp : 0;
  if (t.hp <= 0) {
    return (
      <group position={[tx, 0, tz]}>
        <mesh position={[0.2, 0.2, 0.1]} rotation={[0, 0.4, 0]}>
          <boxGeometry args={[0.35, 0.25, 0.3]} />
          <meshStandardMaterial color="#444" />
        </mesh>
        <mesh position={[-0.15, 0.15, -0.1]}>
          <boxGeometry args={[0.4, 0.2, 0.35]} />
          <meshStandardMaterial color="#3a3a3a" />
        </mesh>
      </group>
    );
  }
  return (
    <group position={[tx, 0, tz]}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.48, 1.1, 8]} />
        <meshStandardMaterial color={STONE} flatShading />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow>
        <cylinderGeometry args={[0.52, 0.38, 0.55, 8]} />
        <meshStandardMaterial color={WALL} flatShading />
      </mesh>
      <mesh position={[0, 1.65, 0]}>
        <octahedronGeometry args={[0.22, 0]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={0.35 + pct * 0.35}
        />
      </mesh>
      {pct < 0.45 && (
        <mesh position={[0.25, 0.4, 0.2]} rotation={[0.2, 0.3, 0.5]}>
          <boxGeometry args={[0.2, 0.15, 0.15]} />
          <meshStandardMaterial color="#333" />
        </mesh>
      )}
    </group>
  );
}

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
  const accent = TEAM_COL[team];

  if (!core) return null;
  const [cx, , cz] = serverToWorld(core.position.x, core.position.z);
  const coreDead = core.hp <= 0;
  const gateUp = gate && gate.hp > 0;

  return (
    <group>
      <group position={[cx, 0, cz]}>
        <mesh position={[0, 0.35, 0]} receiveShadow>
          <cylinderGeometry args={[2.2, 2.5, 0.35, 10]} />
          <meshStandardMaterial color="#4a5548" roughness={0.95} />
        </mesh>
        <mesh position={[-0.95, 1.1, 0]} castShadow>
          <boxGeometry args={[0.75, 2.2, 0.75]} />
          <meshStandardMaterial color={STONE} flatShading />
        </mesh>
        <mesh position={[0.95, 1.1, 0]} castShadow>
          <boxGeometry args={[0.75, 2.2, 0.75]} />
          <meshStandardMaterial color={STONE} flatShading />
        </mesh>
        <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.6, 2.3, 2.1]} />
          <meshStandardMaterial color={coreDead ? "#3a3f45" : STONE} flatShading />
        </mesh>
        {[-1.35, 1.35].map((x) => (
          <mesh key={x} position={[x, 0.75, 0.9]} castShadow>
            <boxGeometry args={[0.2, 1.05, 0.2]} />
            <meshStandardMaterial color={WALL} />
          </mesh>
        ))}
        <mesh position={[0, 2.75, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 1.4, 4]} />
          <meshStandardMaterial color="#5c4a38" />
        </mesh>
        <mesh position={[0, 3.5, 0]}>
          <boxGeometry args={[0.5, 0.35, 0.08]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.2} />
        </mesh>
        <mesh position={[0, 4.25, 0]}>
          <octahedronGeometry args={[coreDead ? 0.32 : 0.5, 0]} />
          <meshStandardMaterial
            color={accent}
            emissive={accent}
            emissiveIntensity={coreDead ? 0.1 : 0.55}
            transparent
            opacity={gateUp && !core.vulnerable ? 0.35 : 1}
          />
        </mesh>
      </group>
      {core.hp > 0 && !core.vulnerable && (
        <mesh position={[cx, 2.2, cz]}>
          <sphereGeometry args={[1.75, 12, 8]} />
          <meshBasicMaterial color={accent} wireframe transparent opacity={0.14} />
        </mesh>
      )}
      {gate && gate.hp > 0 && (
        <group position={serverToWorld(gate.position.x, gate.position.z)}>
          <mesh position={[0, 0.95, 0]} castShadow>
            <boxGeometry args={[0.4, 1.9, 2.8]} />
            <meshStandardMaterial color="#5c4a38" flatShading />
          </mesh>
          <mesh position={[-0.55, 1.35, 0]}>
            <boxGeometry args={[0.28, 2.6, 0.28]} />
            <meshStandardMaterial color={STONE} />
          </mesh>
          <mesh position={[0.55, 1.35, 0]}>
            <boxGeometry args={[0.28, 2.6, 0.28]} />
            <meshStandardMaterial color={STONE} />
          </mesh>
          <mesh position={[0, 2.65, 0]}>
            <boxGeometry args={[1.35, 0.25, 0.35]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.15} />
          </mesh>
        </group>
      )}
      {gate && gate.hp <= 0 && (
        <group position={serverToWorld(gate.position.x, gate.position.z)}>
          <mesh position={[0.3, 0.2, 0.2]} rotation={[0, 0.5, 0.2]}>
            <boxGeometry args={[0.6, 0.35, 0.35]} />
            <meshStandardMaterial color="#444" />
          </mesh>
        </group>
      )}
      {towers.map((t) => (
        <TowerModel key={t.id} t={t} accent={accent} />
      ))}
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