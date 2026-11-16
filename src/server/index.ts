import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  SERVER_HOST,
  SERVER_PORT,
  SIM_CATCHUP_MAX_TICKS,
  SIM_DT_MS,
  SNAPSHOT_INTERVAL_MS,
} from "../shared/config.js";
import { LiveEventProcessor } from "./events.js";
import { createHttpHandler } from "./http.js";
import { MatchEngine } from "./match.js";
import { MockLiveEventAdapter } from "./mock-adapter.js";
import { attachWebSocketServer } from "./ws.js";

function resolvePort(): number {
  const raw = process.env.PORT ?? process.env.SERVER_PORT;
  if (!raw) return SERVER_PORT;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1024 || n > 65535) {
    return SERVER_PORT;
  }
  return n;
}

const match = new MatchEngine();
match.initLobby();

const events = new LiveEventProcessor(match);
const mockAdapter = new MockLiveEventAdapter();

mockAdapter.start((event) => {
  if (!match.demoMode) return;
  if (match.phase === "paused" || match.phase === "finished") return;
  try {
    events.ingest(event);
  } catch {
    /* ingest must not crash process */
  }
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot =
  process.env.STATIC_CLIENT_ROOT ??
  path.resolve(__dirname, "../../client");

const httpHandler = createHttpHandler(events, { clientRoot });
const httpServer = createServer((req, res) => {
  void httpHandler(req, res).catch(() => {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "internal" }));
  });
});

const ws = attachWebSocketServer(httpServer, match, events);

let lastSim = Date.now();
let lastSnap = 0;
let simAccumulator = 0;

const loop = setInterval(() => {
  const now = Date.now();
  const dt = now - lastSim;
  lastSim = now;
  simAccumulator += dt;

  let catchUp = 0;
  while (simAccumulator >= SIM_DT_MS && catchUp < SIM_CATCHUP_MAX_TICKS) {
    match.tick(now);
    simAccumulator -= SIM_DT_MS;
    catchUp += 1;
  }
  if (simAccumulator >= SIM_DT_MS) {
    simAccumulator = SIM_DT_MS - 1;
  }

  if (now - lastSnap >= SNAPSHOT_INTERVAL_MS) {
    lastSnap = now;
    ws.broadcastSnapshot({
      type: "snapshot",
      snapshot: match.buildSnapshot(now),
    });
  }

}, Math.min(SIM_DT_MS, SNAPSHOT_INTERVAL_MS));

const port = resolvePort();

httpServer.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${port} in use — stop the other process or set PORT.`);
    process.exit(1);
  }
  throw err;
});

httpServer.listen(port, SERVER_HOST, () => {
  console.log(`Castle War server listening on http://${SERVER_HOST}:${port}`);
  console.log(`WebSocket: ws://${SERVER_HOST}:${port}/ws`);
  console.log("Match in lobby — open client, claim owner via WS, matchStart.");
  if (!process.env.EVENT_INGEST_TOKEN) {
    console.log("EVENT_INGEST_TOKEN unset — POST /api/events open on localhost.");
  }
});

function shutdown(): void {
  clearInterval(loop);
  mockAdapter.stop();
  httpServer.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

export { match, events, mockAdapter };