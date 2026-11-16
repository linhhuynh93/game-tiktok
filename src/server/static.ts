import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".map": "application/json",
};

function resolveSafeFile(root: string, urlPath: string): string | null {
  let decoded: string;
  try { decoded = decodeURIComponent(urlPath.split("?")[0] ?? "/"); } catch { return null; }
  if (decoded.includes("\0")) return null;
  const rel = decoded === "/" ? "/index.html" : decoded;
  const normalized = path.posix.normalize(rel);
  if (normalized.includes("..")) return null;
  const abs = path.resolve(root, "." + normalized);
  const rootResolved = path.resolve(root);
  if (!abs.startsWith(rootResolved + path.sep) && abs !== rootResolved) {
    return null;
  }
  try {
    const real = fs.realpathSync(abs);
    const realRoot = fs.realpathSync(rootResolved);
    if (!real.startsWith(realRoot + path.sep)) return null;
    const st = fs.lstatSync(abs);
    if (st.isSymbolicLink()) return null;
    if (st.isDirectory()) return null;
    return abs;
  } catch {
    return null;
  }
}

export function tryServeStatic(
  req: IncomingMessage,
  res: ServerResponse,
  clientRoot: string,
): boolean {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  const url = req.url?.split("?")[0] ?? "/";
  if (url.startsWith("/api") || url === "/health" || url.startsWith("/ws")) {
    return false;
  }

  let file = resolveSafeFile(clientRoot, url);
  if (!file) {
    const accept = req.headers.accept ?? "";
    if (accept.includes("text/html")) {
      file = resolveSafeFile(clientRoot, "/index.html");
    }
  }
  if (!file) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Not found");
    return true;
  }

  const ext = path.extname(file).toLowerCase();
  res.statusCode = 200;
  res.setHeader("Content-Type", MIME[ext] ?? "application/octet-stream");
  if (req.method === "HEAD") {
    res.end();
    return true;
  }
  const stream = fs.createReadStream(file);
  stream.on("error", () => {
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  });
  stream.pipe(res);
  return true;
}

export function defaultClientRoot(fromDirname: string): string {
  const fromDist = path.resolve(fromDirname, "../../client");
  if (fs.existsSync(path.join(fromDist, "index.html"))) return fromDist;
  return path.resolve(process.cwd(), "dist/client");
}