import path from "node:path";
import { fileURLToPath } from "node:url";

const _here = path.dirname(fileURLToPath(import.meta.url));

const defaultRuntime = path.join(_here, "..", "runtime");

export function getRoot() {
  return path.resolve(process.env.CASTLE_WAR_ROOT || process.cwd());
}

export function getRuntimeDir() {
  return path.resolve(process.env.CASTLE_WAR_MCP_RUNTIME || defaultRuntime);
}

export function getTasksDir() {
  return path.join(getRuntimeDir(), "tasks");
}

/** @deprecated use getRoot() */
export const ROOT = getRoot();

export function getCursorAgentBin() {
  return process.env.CURSOR_AGENT_BIN || "agent";
}

export const DEFAULT_TIMEOUT_SECONDS = 600;
export const MAX_TIMEOUT_SECONDS = 3600;
export const GRACEFUL_KILL_MS = 5000;
export const MAX_LOG_BYTES = 512 * 1024;
export const MAX_DIFF_BYTES = 256 * 1024;

export const TASK_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const ALLOWED_MODES = ["analyze", "implement"];