import { Canvas } from "@react-three/fiber";
import { useMemo } from "react";
import type { MatchSnapshot } from "../../../shared/types.js";
import { InstancedUnits } from "./InstancedUnits.js";
import { Terrain } from "./Terrain.js";
import { Castles } from "./Castles.js";
import { FixedBattleCamera } from "./FixedBattleCamera.js";
import { CombatVfxLayer } from "./CombatVfxLayer.js";
import { serverToWorld } from "../../utils/coords.js";

export function BattlefieldScene({
  snapshot,
  selectedId,
  onSelect,
  population,
}: {
  snapshot: MatchSnapshot | null;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  population: number;
}) {
  const shadows = population <= 120;
  const structures = snapshot?.structures ?? [];
  const players = snapshot?.players ?? [];

  const playerPos = useMemo(() => {
    const m = new Map<string, { x: number; z: number }>();
    for (const p of players) {
      const [x, , z] = serverToWorld(p.position.x, p.position.z);
      m.set(p.id, { x, z });
    }
    return m;
  }, [players]);

  return (
    <Canvas
      orthographic
      dpr={[1, 1.5]}
      shadows={shadows}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ position: [0, 32, 18], zoom: 1, near: 0.1, far: 200 }}
      onCreated={({ gl }) => {
        gl.shadowMap.enabled = shadows;
        gl.setClearColor("#0b1220");
      }}
    >
      <FixedBattleCamera />
      <ambientLight intensity={0.45} color="#c4d4e8" />
      <directionalLight
        position={[8, 24, 12]}
        intensity={1.1}
        color="#ffe8c8"
        castShadow={shadows}
        shadow-mapSize={shadows ? [1024, 1024] : [0, 0]}
      />
      <Terrain />
      <Castles structures={structures} />
      <InstancedUnits
        players={players}
        selectedId={selectedId}
        onSelect={onSelect}
        shadows={shadows}
      />
      <CombatVfxLayer
        events={snapshot?.combatVfx ?? []}
        playerPos={playerPos}
        structures={structures}
      />
    </Canvas>
  );
}