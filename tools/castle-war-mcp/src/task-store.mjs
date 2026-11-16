import fs from "node:fs/promises";
import path from "node:path";

import { getTasksDir, TASK_ID_PATTERN } from "./config.mjs";

export function assertValidTaskId(taskId) {
  if (typeof taskId !== "string" || !TASK_ID_PATTERN.test(taskId)) {
    throw new Error("Invalid taskId");
  }
}

function taskPath(taskId) {
  assertValidTaskId(taskId);
  return path.join(getTasksDir(), `${taskId}.json`);
}

function taskDir(taskId) {
  assertValidTaskId(taskId);
  return path.join(getTasksDir(), taskId);
}

const logWriteChains = new Map();
const taskWriteChains = new Map();
const logWriteErrors = new Map();

function logChainKey(taskId, stream) {
  return `${taskId}:${stream}`;
}

export async function ensureTaskStorage() {
  await fs.mkdir(getTasksDir(), { recursive: true });
}

async function writeTaskFile(task) {
  assertValidTaskId(task.taskId);
  await ensureTaskStorage();
  const file = taskPath(task.taskId);
  const tmp = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(task, null, 2), "utf8");
  await fs.rename(tmp, file);
}

export function updateTask(taskId, updater) {
  const previous = taskWriteChains.get(taskId) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(async () => {
    const current = await readTask(taskId).catch((err) => {
      if (err.code === "ENOENT") return null;
      throw err;
    });
    const updated = await updater(current);
    await writeTaskFile(updated);
    return updated;
  });
  taskWriteChains.set(taskId, next);
  next.finally(() => {
    if (taskWriteChains.get(taskId) === next) taskWriteChains.delete(taskId);
  }).catch(() => {});
  return next;
}

export function writeTaskAtomic(task) {
  return updateTask(task.taskId, (current) => {
    // Cancellation may arrive while a worker is preparing its next write.
    if (current?.status === "cancelled" && task.status !== "cancelled") return current;
    return task;
  });
}

export async function readTask(taskId) {
  assertValidTaskId(taskId);
  const raw = await fs.readFile(taskPath(taskId), "utf8");
  return JSON.parse(raw);
}

export async function listTaskFiles() {
  try {
    const entries = await fs.readdir(getTasksDir());
    return entries.filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5));
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}

export async function loadAllTasks() {
  const ids = await listTaskFiles();
  const tasks = [];
  for (const id of ids) {
    try {
      tasks.push(await readTask(id));
    } catch {
      // skip corrupt
    }
  }
  return tasks;
}

export async function appendLog(taskId, stream, chunk, maxBytes) {
  const dir = taskDir(taskId);
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, `${stream}.log`);
  let existing = "";
  try {
    existing = await fs.readFile(file, "utf8");
  } catch {
    // new file
  }
  const combined = Buffer.from(existing + chunk);
  const truncated =
    combined.length > maxBytes
      ? combined.subarray(combined.length - maxBytes)
      : combined;
  const tmp = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tmp, truncated, "utf8");
  await fs.rename(tmp, file);
}

export function enqueueLogWrite(taskId, stream, chunk, maxBytes) {
  const key = logChainKey(taskId, stream);
  const prev = logWriteChains.get(key) ?? Promise.resolve();
  const next = prev
    .then(() => appendLog(taskId, stream, chunk, maxBytes))
    .catch((err) => { logWriteErrors.set(taskId, err); });
  logWriteChains.set(key, next);
  return next;
}

export async function flushTaskLogs(taskId) {
  const prefix = `${taskId}:`;
  const waits = [];
  for (const [key, chain] of logWriteChains) {
    if (key.startsWith(prefix)) waits.push(chain);
  }
  await Promise.all(waits);
  if (logWriteErrors.has(taskId)) throw logWriteErrors.get(taskId);
}

export function clearTaskLogChains(taskId) {
  logWriteErrors.delete(taskId);
  const prefix = `${taskId}:`;
  for (const key of [...logWriteChains.keys()]) {
    if (key.startsWith(prefix)) logWriteChains.delete(key);
  }
}

export async function readBoundedLog(taskId, stream, maxBytes) {
  const file = path.join(taskDir(taskId), `${stream}.log`);
  try {
    const text = await fs.readFile(file, "utf8");
    const bytes = Buffer.from(text);
    return bytes.subarray(Math.max(0, bytes.length - maxBytes)).toString("utf8");
  } catch {
    return "";
  }
}
