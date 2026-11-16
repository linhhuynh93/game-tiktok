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

export async function ensureTaskStorage() {
  await fs.mkdir(getTasksDir(), { recursive: true });
}

export async function writeTaskAtomic(task) {
  assertValidTaskId(task.taskId);
  await ensureTaskStorage();
  const file = taskPath(task.taskId);
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(task, null, 2), "utf8");
  await fs.rename(tmp, file);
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
  const combined = existing + chunk;
  const truncated =
    combined.length > maxBytes
      ? combined.slice(combined.length - maxBytes)
      : combined;
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, truncated, "utf8");
  await fs.rename(tmp, file);
}

export async function readBoundedLog(taskId, stream, maxBytes) {
  const file = path.join(taskDir(taskId), `${stream}.log`);
  try {
    const text = await fs.readFile(file, "utf8");
    if (text.length <= maxBytes) return text;
    return text.slice(text.length - maxBytes);
  } catch {
    return "";
  }
}