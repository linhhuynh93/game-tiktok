# Map design — MAP 02 MOBA layout

## Source of truth

All lane geometry, structure anchors, river, jungle junctions, and navigation graph live in `src/shared/battlefield.ts`. Server simulation and client rendering must import helpers from this module only (no duplicate curves).

## Layout (server X/Z)

- Bounds: x ∈ [−120, 120], z ∈ [−60, 60]
- World scale (client): `x * 0.075`, `z * -0.18` (see `src/client/utils/coords.ts`)
- **BLUE** base: (−100, −48) — lower-left on portrait board
- **RED** base: (100, 48) — upper-right

### Lanes

Three **curved** routes from BLUE nexus to RED nexus (not parallel horizontal strips):

| Lane | Character |
|------|-----------|
| **TOP** | Outer arc: up the left edge, across the top |
| **MID** | Straight diagonal southwest → northeast through (0, 0) |
| **BOT** | Mirror of TOP across the origin (bottom / right arc) |

Control points are Catmull–Rom sampled to fixed polylines (`LANE_SAMPLES`) so client ribbons and server `pointAt` / `projectToLane` stay identical.

### River & jungle

- River polyline runs NW→SE through the map center with translucent client mesh and shallow crossings where lane samples pass near `(0,0)`.
- Jungle **junction nodes** connect lanes (Dijkstra edges); lane changes use these connectors — no teleport or straight-line forest cuts.

### Structures

- **Core** at each base corner position
- **Gate** on MID at ~7% / 93% route parameter (before core damage)
- **Two towers per lane per team** at inner (~0.14/0.86) and forward (~0.32/0.68) fractions along that lane

Tower HP: 480 (modest increase vs MAP 01).

## Navigation (server)

`src/server/navigation.ts`:

- Per-unit cached Dijkstra paths on a pre-built lane + junction graph
- Lane march waypoints when staying on assigned lane; connector replan on **TOP/MID/BOT** change
- Formation offsets from `formationOffset(id, lane, t)` — deterministic, clamped corridor
- Melee **leash** off lane center; ranged requires corridor proximity (`canEngageRanged`)

Intents: default AI pushes forward towers in-lane, then gate/core when commanded. **DEFEND** paths to own inner tower on current lane.

## Visuals (client)

- `Terrain.tsx`: island ground, cobble lane ribbons, river, instanced trees/rocks outside corridors (`decorAllowed`)
- `Castles.tsx`: corner keeps, gate, towers with team crystals / rubble
- `InstancedUnits.tsx`: multi-part procedural heroes (four classes), facing from smoothed velocity
- `MapMinimap.tsx`: SVG HUD minimap (lanes + river + unit dots)

## Limitations

- Neutral camps / brush stealth not simulated (decorative clearings only)
- Path cache is node-pair keyed; extreme unit density may replan often on destruction
- Ranged LOS is corridor-heuristic, not full physics raycast
- No external MOBA art assets — all geometry procedural

## Version label

HUD: **MAP 02 · MOBA**