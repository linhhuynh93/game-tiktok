# Castle War — Phase 1 Architecture

## Scope

Phase 1 delivers an **authoritative local game server** and **shared TypeScript protocol** under `src/shared/` and `src/server/`. The React/Vite/React Three Fiber client is **Phase 2** (`src/client/` is a stub).

**Trust boundary:** bind `127.0.0.1:3001` only. No public deployment assumptions. One **owner** session may claim the local admin dashboard via WebSocket. Optional `EVENT_INGEST_TOKEN` protects HTTP event injection.

**Deferred:** automated tests, CI, TikTok Live connector package, production credentials.

## Layout

| Path | Role |
|------|------|
| `src/shared/config.ts` | Tick rates, limits, class stats, field geometry |
| `src/shared/types.ts` | Protocol types, snapshots, live events |
| `src/server/index.ts` | HTTP + WS entry, simulation loop |
| `src/server/match.ts` | Match state machine, bots, tie-break |
| `src/server/spatial.ts` | Grid spatial index for enemy queries |
| `src/server/structures.ts` | Gate/core/tower, batched structure damage |
| `src/server/events.ts` | Live event ingest, dedup, rate limits |
| `src/server/mock-adapter.ts` | Local deterministic event source |

## Simulation defaults

| Constant | Value |
|----------|--------|
| Host / port | `127.0.0.1` / `3001` |
| Simulation | 20 Hz (`SIM_TICK_HZ`) |
| Snapshots | 10 Hz (`SNAPSHOT_HZ`) |
| Match duration | 180 s |
| Max players | 500 (250 per team) |
| Demo bots | 20 (10v10), options 20/100/250/500 |
| Lanes | `TOP`, `MID`, `BOT` |
| Classes | `WARRIOR`, `ARCHER`, `MAGE`, `ENGINEER` |
| Teams | `BLUE` (left, −X), `RED` (right, +X) |

**Gate rule:** enemy **core** is not vulnerable until that team’s **gate** HP is 0. Towers are optional objectives (one per lane per team) and do not gate the core.

**Pause:** `phase === "paused"` — simulation and match clock do not advance.

**Structure damage:** all structure hits in a tick are collected and applied in one batch so simultaneous core destruction on the same tick is resolved with the documented tie-break (not “first writer wins”).

### Tie-break (timeout or simultaneous core zero)

1. Higher normalized **core** HP  
2. Higher normalized **gate** HP  
3. Higher normalized **tower** HP (sum)  
4. Higher team **score**  
5. **`DRAW`**

## WebSocket protocol

**URL:** `ws://127.0.0.1:3001/ws` (Phase 2: proxied from Vite at `/ws`).

All messages are JSON. `protocolVersion` is `1` (see `PROTOCOL_VERSION`).

### Client → Server (`ClientMessage`)

**Join (required first on each connection):**

```json
{
  "type": "join",
  "displayName": "Caster",
  "reconnectSessionId": "abc123optional"
}
```

**Spectator command** (validated action; does not mutate arbitrary state):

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

**Admin** (owner session only after `claimOwner`):

```json
{
  "type": "admin",
  "payload": { "action": "matchStart" }
}
```

| `action` | Effect |
|----------|--------|
| `claimOwner` | First connection becomes owner/admin (local) |
| `matchStart` | `lobby` → `running` |
| `matchReset` | Reset structures, bots, event dedup caches |
| `matchPause` / `matchResume` | Pause clock and simulation |
| `setBotPopulation` | `{ "count": 20 \| 100 \| 250 \| 500 }` (lobby) |
| `setDemoMode` | `{ "enabled": true \| false }` |

**Ping:**

```json
{ "type": "ping", "at": 1731772800000 }
```

### Server → Client (`ServerMessage`)

**Welcome:**

```json
{
  "type": "welcome",
  "protocolVersion": 1,
  "sessionId": "…",
  "role": "spectator",
  "matchId": "…"
}
```

**Snapshot** (≈10 Hz; clients should drop/skips if `bufferedAmount` is high — server skips slow peers):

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
    "demoMode": true,
    "winner": "BLUE",
    "players": [],
    "structures": [],
    "teamTotals": [],
    "feed": []
  }
}
```

Snapshots **exclude secrets** and **exclude ingest credentials**. They include public player fields (`id`, `displayName`, `team`, `class`, stats, `position`, `lane`, `status`, `cooldowns`).

**Errors:** `{ "type": "error", "code": "invalid", "message": "…" }` — generic messages only (no stack traces).

**Event/admin ack:** `eventAck`, `adminAck`, `pong`.

### Comment → command mapping

Text is case-insensitive; leading `!` allowed.

| Command | Meaning |
|---------|---------|
| `ATTACK` | Offensive intent |
| `DEFEND` | Fall back toward base |
| `TOP` / `MID` / `BOT` | Lane assignment |
| `GATE` | Prioritize enemy gate |
| `CORE` | Core only if gate down (server enforces) |
| `SKILL` | Queue class skill |

Comments require a **stable `userId`** already associated with an in-match player (e.g. after `follow`). Rate limits apply per player and per `source`.

## HTTP

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/health` | `{ "ok": true, "service": "castle-war" }` |
| `POST` | `/api/events` | Inject one or more `LiveEvent` objects |

Optional header: `Authorization: Bearer <EVENT_INGEST_TOKEN>` when env var is set.

**Example comment (mock TikTok-shaped payload):**

```json
{
  "kind": "comment",
  "source": "mock",
  "eventId": "evt-1001",
  "userId": "user-42",
  "displayName": "Viewer42",
  "text": "MID"
}
```

**Batch:** POST body may be a single object or array (max 32).

Response:

```json
{
  "results": [
    { "status": "accepted", "eventId": "evt-1001" }
  ]
}
```

`status`: `accepted` | `ignored` | `pending` | `rejected`.

## Live event identity policy

| Kind | Rules |
|------|--------|
| **comment** | Requires `eventId`; dedup `source:eventId` TTL 5 min |
| **like** | Energy only (no damage); aggregated via `count` |
| **follow** | Spawns player once per `source:userId` per match |
| **gift** | Energy + timed attack buff; **no direct core damage**; buff respects cooldown; combo requires `comboId` + `comboFinal` or stable `eventId` |

**No stable identity** without upstream `userId` + `eventId` (or gift combo final). Missing `eventId` is rate-limited. **No dedup by username or comment text alone.**

Display names are cached with bounded alias map; canonical key is `source:userId`.

## Phase 2 UI integration notes

1. **Connect:** open WebSocket to `/ws` (use Vite proxy in dev), send `join`, store `sessionId` in `sessionStorage` for `reconnectSessionId`.
2. **Render:** drive scene from `snapshot` messages; interpolate between snapshots at 10 Hz.
3. **Field:** use `FIELD` from `@shared/config` for lane Z and base X; BLUE left, RED right.
4. **HUD:** `teamTotals`, `feed`, `remainingMs`, `phase`.
5. **Local controls:** POST mock events to `/api/events` or extend owner UI to call the same shapes; optional periodic likes from `MockLiveEventAdapter` when server runs.
6. **Admin panel:** after `claimOwner`, send `admin` messages for start/pause/reset/bot count.
7. **Spectator overlay:** map chat lines to `spectator.command` only for known `playerId` (show IDs in dev HUD).
8. **Backpressure:** if snapshots lag, render last snapshot and optionally show “LIVE” staleness from `timestamp`.

**Not included:** official TikTok WebSocket/SDK, OAuth, or cloud ingest.

## Local mock mode

- Server starts `MockLiveEventAdapter` (slow periodic likes).  
- Frontend/devtools inject deterministic events via `POST /api/events`.  
- Use `source: "mock"` and unique `eventId`s for reproducible runs.

## Edge cases (acceptance plan — tests deferred)

| Scenario | Expected behavior |
|----------|-------------------|
| Max connections | WS rejected with `error.capacity` |
| Max players / team | Follow/spawn returns `rejected` / throws `capacity` |
| Duplicate `eventId` | `ignored` |
| Invalid command text | `ignored` / `invalid_command` |
| Reconnect same `sessionId` | Same session metadata; no duplicate session rows |
| Malformed JSON on WS | `error.invalid`; no crash |
| Like/gift spam | Rate limits + gift cooldown → partial rewards |
| Core 0 same tick both teams | Batch damage; tie-break winner or `DRAW` |
| Match timeout | `finished` + tie-break |
| Pause | No tick advance; snapshots still show frozen state |

## Running (after parent installs deps)

```bash
npm run start:server   # game server only
npm run dev            # server + Vite (Phase 2 client stub)
```

## Files added in Phase 1

- `tsconfig.json`, `vite.config.ts`, `index.html`
- `src/shared/config.ts`, `src/shared/types.ts`
- `src/server/*.ts`
- `src/client/main.tsx` (stub)
- `docs/ARCHITECTURE.md`, `.env.example`
- `package.json` scripts and dependency ranges (lockfile update deferred to parent)