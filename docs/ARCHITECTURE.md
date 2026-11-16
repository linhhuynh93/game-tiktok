# Castle War — Phase 1 Architecture

## Scope

Phase 1 delivers an **authoritative local game server** and **shared TypeScript protocol** under `src/shared/` and `src/server/`. The React/Vite/React Three Fiber client is **Phase 2** (`src/client/` is a stub).

**Trust boundary:** bind `127.0.0.1` only. No public deployment assumptions. One **owner** session may claim the local admin dashboard via WebSocket. Optional `EVENT_INGEST_TOKEN` protects HTTP event injection (never sent to browsers).

**Deferred:** automated tests, CI, TikTok Live connector package, production credentials.

## Layout

| Path | Role |
|------|------|
| `src/shared/config.ts` | Tick rates, limits, class stats, field geometry, structure offsets |
| `src/shared/types.ts` | Protocol types, snapshots, live events |
| `src/server/index.ts` | HTTP + WS entry, simulation loop (catch-up capped) |
| `src/server/match.ts` | Match state machine, unified unit tick, towers |
| `src/server/ai.ts` | Unified movement/targeting/combat for all alive units |
| `src/server/spatial.ts` | Grid spatial index for enemy queries |
| `src/server/structures.ts` | Gate/core/tower placement, batched structure damage |
| `src/server/events.ts` | Live event ingest, dedup ledger, rate limits |
| `src/server/mock-adapter.ts` | Optional periodic mock likes when `demoMode` is on |

## Field & structures

| Team | Core X | Gate X | Tower X (per lane) |
|------|--------|--------|---------------------|
| BLUE | −100 | −86 | −65 |
| RED | +100 | +86 | +65 |

Lanes use curved polylines in `src/shared/battlefield.ts` (TOP outer arc, MID diagonal, BOT mirrored bottom arc). Legacy flat `laneZ` removed.

**Gate rule:** enemy **core** is not damageable until that team’s **gate** HP is 0 (`core.vulnerable === false` until then).

**AI targeting:** default structure focus prefers lane **towers**, then **gate**; after gate falls, **gate** intent falls through to **core**. Simultaneous core destruction on the same tick → unconditional **`DRAW`** (no tie-break). Match **timeout** still uses documented tie-break.

## Simulation defaults

| Constant | Value |
|----------|--------|
| Host | `127.0.0.1` |
| Port | `3001` or `PORT` / `SERVER_PORT` (1024–65535) |
| Simulation | 20 Hz |
| Snapshots | 10 Hz |
| Match duration | 180 s |
| Max players | 500 (250 per team) |
| Demo bots default | 20 (`demoMode` default **false**) |
| Bot options | 20 / 100 / 250 / 500 (lobby only) |
| Sim catch-up | max 8 ticks per frame |
| WS max payload | 64 KB |

**Basic attack cooldowns** (`cooldowns.attackMs`): WARRIOR 800 ms, ARCHER 1000 ms, MAGE 1300 ms, ENGINEER 1100 ms.

**Skills:** auto-fire when `energy >= 30` and `skillMs === 0`; `!SKILL` queues intent but still requires energy + cooldown. Passive energy regen; clamp 0..100.

**Gifts:** `giftBuffRemainingMs` 12 s attack buff; `giftBuffCooldownMs` 45 s before next gift reward. No energy/buff while cooldown active.

**Pause:** `phase === "paused"` — simulation and match clock frozen; live ingest **rejected**.

**Finished:** elapsed time frozen; `matchStart` from `finished` requires `matchReset` first; `running` + `matchStart` is a no-op (clock not reset).

**Start:** server boots in **lobby**; owner sends `matchStart` after `claimOwner`.

## WebSocket protocol

**URL:** `ws://127.0.0.1:3001/ws` (Phase 2: Vite proxy `/ws`).

JSON only. `protocolVersion` = `1`.

**Origin policy:** exact `localhost`, `127.0.0.1`, or `[::1]` via `URL` parse (no `startsWith` slack). `Host` header checked on WS handshake.

### Client → Server

**Join (first message):**

```json
{
  "type": "join",
  "displayName": "Caster",
  "reconnectSessionId": "abc123optional",
  "team": "BLUE",
  "unitClass": "MAGE",
  "lane": "MID"
}
```

`team` / `unitClass` / `lane` are optional; server spawns one audience unit bound to the session when capacity allows.

**Spectator command:**

```json
{
  "type": "spectator",
  "payload": {
    "action": "command",
    "playerId": "aud-blue-3",
    "text": "!ATTACK"
  }
}
```

Non-owner clients may only command **their** `playerId` from `welcome`.

**Admin (owner):**

```json
{ "type": "admin", "payload": { "action": "matchStart" } }
```

| `action` | Effect |
|----------|--------|
| `claimOwner` | First claim wins; role becomes `admin` (welcome resent) |
| `matchStart` | `lobby` → `running` |
| `matchReset` | Reset field + bots; preserve audience players; clear engine intents/cooldowns; **does not** clear global event dedup |
| `matchPause` / `matchResume` | Freeze / resume simulation clock |
| `setBotPopulation` | `{ "count": 20 \| 100 \| 250 \| 500 }` (**lobby only**) |
| `setDemoMode` | `{ "enabled": true \| false }` — gates mock adapter + `injectMockEvent` |
| `injectMockEvent` | `{ "event": { ...LiveEvent } }` when demo on (use HTTP ingest when token off) |

### Server → Client

**Welcome:**

```json
{
  "type": "welcome",
  "protocolVersion": 1,
  "sessionId": "…",
  "role": "spectator",
  "matchId": "…",
  "playerId": "aud-blue-1"
}
```

**Snapshot** (~10 Hz; single JSON serialize per broadcast):

```json
{
  "type": "snapshot",
  "snapshot": {
    "protocolVersion": 1,
    "timestamp": 1731772800123,
    "matchId": "…",
    "phase": "running",
    "elapsedMs": 45000,
    "remainingMs": 135000,
    "demoMode": false,
    "winner": "BLUE",
    "players": [],
    "structures": [],
    "teamTotals": [],
    "feed": [],
    "combatVfx": []
  }
}
```

Snapshots **exclude** `externalUserId`, `audienceKey`, and ingest secrets. Player `cooldowns` include `attackMs`, `skillMs`, `giftBuffRemainingMs`, `giftBuffCooldownMs`.

## HTTP ingest (trusted local adapter)

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/health` | Liveness |
| `POST` | `/api/events` | Inject `LiveEvent` (JSON body, max 32/batch) |

Requires `Content-Type: application/json`. Rejects non-local `Origin`/`Host` (same rules as WS). Optional `Authorization: Bearer <EVENT_INGEST_TOKEN>`.

Browsers should **not** call this directly in production UI; use owner `injectMockEvent` when a token is enabled, or a local proxy without exposing the token.

## Live event identity

Canonical player key: `normalizeAudienceKey(source, userId)` → `source\u001fuserId` (display names are not identity).

| Kind | Behavior |
|------|----------|
| **comment** | Auto-join viewer if needed; `applySpectatorCommand` |
| **like** | 2 s fixed window, max **3** energy per window; clamp 100 |
| **follow** | Once per key per match; capacity → `rejected` (no throw) |
| **gift** | Combo partials → `pending`; final dedup `source\u001fuserId\u001fcomboId`; no reward without final identity or `eventId` |

Global **dedup ledger** survives `matchReset`. Per-match follow/like pending maps cleared on reset.

Dedup keys: `source\u001feventId` and gift combo keys as above.

## Phase 2 UI hints

1. **Connect:** WS `join` with optional `team` / `unitClass` / `lane` → store `sessionId` + `playerId` from `welcome`.
2. **Admin:** `claimOwner` → `matchStart` / `matchPause` / `matchResume` / `matchReset` / `setBotPopulation` / `setDemoMode`.
3. **Mock events:** `POST /api/events` from local tooling (no token), or `injectMockEvent` when demo mode on and token configured.
4. **Spectator overlay:** command only own `playerId` unless admin.
5. **Render:** `FIELD`, snapshots, `combatVfx` (bounded), lane Z for routing.
6. **Structures:** cores at ±100; gates ±86; towers ±65 — use snapshot positions.

## Unresolved / limitations

- No projectile visual protocol (combatVfx is recent hits/skills/towers only).
- TikTok real-time connector not wired; HTTP ingest is the integration point.
- Owner reclaim after long disconnect relies on session TTL (1 h); no explicit `releaseOwner` message.
- `injectMockEvent` admin path requires `demoMode` enabled (HTTP ingest unaffected by demo flag).
- Tests, typecheck, and CI not run in this phase.

## Running

```bash
npm run start:server
npm run dev
```

Match stays in **lobby** until owner `matchStart`.