import type { IncomingMessage, ServerResponse } from "node:http";
import type { LiveEventProcessor } from "./events.js";
import { tryServeStatic } from "./static.js";
import { isLocalHostHeader, isLocalOrigin } from "./ws.js";
import { parseLiveEvent } from "./validate.js";

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let len = 0;
    req.on("data", (chunk: Buffer) => {
      len += chunk.length;
      if (len > 64_000) {
        reject(new Error("body_too_large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

/**
 * HTTP event ingest is a trusted local adapter (mock/TikTok bridge).
 * Browsers should not POST directly — origin/content-type are restricted.
 */
export function createHttpHandler(
  events: LiveEventProcessor,
  options?: { clientRoot?: string },
) {
  const ingestToken = process.env.EVENT_INGEST_TOKEN;
  const clientRoot = options?.clientRoot;

  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const url = req.url?.split("?")[0] ?? "/";

    if (req.method === "GET" && url === "/health") {
      sendJson(res, 200, { ok: true, service: "castle-war" });
      return;
    }

    if (req.method === "POST" && url === "/api/events") {
      const origin = req.headers.origin;
      if (origin && !isLocalOrigin(origin)) {
        sendJson(res, 403, { error: "origin_forbidden" });
        return;
      }
      if (!isLocalHostHeader(req.headers.host)) {
        sendJson(res, 403, { error: "host_forbidden" });
        return;
      }
      const ct = req.headers["content-type"] ?? "";
      if (!ct.includes("application/json")) {
        sendJson(res, 415, { error: "content_type_required" });
        return;
      }

      if (ingestToken) {
        const auth = req.headers.authorization;
        if (auth !== `Bearer ${ingestToken}`) {
          sendJson(res, 401, { error: "unauthorized" });
          return;
        }
      }

      let raw: string;
      try {
        raw = await readBody(req);
      } catch {
        sendJson(res, 413, { error: "payload_too_large" });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        sendJson(res, 400, { error: "invalid_json" });
        return;
      }

      const eventsList = Array.isArray(parsed) ? parsed : [parsed];
      if (eventsList.length > 32) {
        sendJson(res, 400, { error: "too_many_events" });
        return;
      }

      const results = [];
      for (const item of eventsList) {
        const event = parseLiveEvent(item);
        if (!event) {
          results.push({ status: "rejected", reason: "invalid_event" });
          continue;
        }
        results.push(events.ingest(event));
      }

      sendJson(res, 200, { results });
      return;
    }

    if (clientRoot && tryServeStatic(req, res, clientRoot)) {
      return;
    }

    sendJson(res, 404, { error: "not_found" });
  };
}