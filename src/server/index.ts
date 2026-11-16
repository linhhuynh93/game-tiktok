import { createServer } from "node:http";
import {
  SERVER_HOST,
  SERVER_PORT,
  SIM_DT_MS,
  SNAPSHOT_INTERVAL_MS,
} from "../shared/config.js";
import { LiveEventProcessor } from "./events.js";
import { createHttpHandler } from "./http.js";
import { MatchEngine } from "./match.js";
import { MockLiveEventAdapter } from "./mock-adapter.js";
import { attachWebSocketServer } from "./ws.js";

const match = new MatchEngine();
match.initLobby();

const events = new LiveEventProcessor(match);
const mockAdapter = new MockLiveEventAdapter();

mockAdapter.start((event) => {
  const result = events.ingest(event);
  if (result.status === "accepted") {
    /* optional: feed already updated in processor */
  }
});

const httpHandler = createHttpHandler(events);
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

  while (simAccumulator >= SIM_DT_MS) {
    match.tick(now);
    simAccumulator -= SIM_DT_MS;
  }

  if (now - lastSnap >= SNAPSHOT_INTERVAL_MS) {
    lastSnap = now;
    ws.broadcastSnapshot({
      type: "snapshot",
      snapshot: match.buildSnapshot(now),
    });
  }
}, Math.min(SIM_DT_MS, SNAPSHOT_INTERVAL_MS));

httpServer.listen(SERVER_PORT, SERVER_HOST, () => {
  console.log(`Castle War server listening on http://${SERVER_HOST}:${SERVER_PORT}`);
  console.log(`WebSocket: ws://${SERVER_HOST}:${SERVER_PORT}/ws`);
});

process.on("SIGINT", () => {
  clearInterval(loop);
  mockAdapter.stop();
  httpServer.close();
  process.exit(0);
});

export { match, events, mockAdapter };