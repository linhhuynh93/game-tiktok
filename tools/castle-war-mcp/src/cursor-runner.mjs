import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import path from "node:path";

import {
  getCursorAgentBin,
  getRoot,
  DEFAULT_TIMEOUT_SECONDS,
  GRACEFUL_KILL_MS,
  MAX_LOG_BYTES,
  MAX_TIMEOUT_SECONDS,
} from "./config.mjs";
import {
  captureGitSnapshot,
  computeTaskDiff,
  isWorkingTreeDirty,
} from "./git-snapshot.mjs";
import {
  appendLog,
  loadAllTasks,
  readBoundedLog,
  readTask,
  writeTaskAtomic,
} from "./task-store.mjs";

let runner = null;

function nowIso() {
  return new Date().toISOString();
}

function durationMs(startedAt, finishedAt) {
  if (!startedAt) return null;
  const end = finishedAt ? Date.parse(finishedAt) : Date.now();
  return end - Date.parse(startedAt);
}

async function resolveAgentLaunch() {
  const override = process.env.CURSOR_AGENT_MOCK_BIN;
  if (override) {
    if (override.endsWith(".mjs") || override.endsWith(".js")) {
      return { command: process.execPath, argvPrefix: [override] };
    }
    return { command: override, argvPrefix: [] };
  }

  const cursorAgentBin = getCursorAgentBin();
  if (path.isAbsolute(cursorAgentBin)) {
    await access(cursorAgentBin);
    return { command: cursorAgentBin, argvPrefix: [] };
  }

  const pathEnv = process.env.PATH || "";
  for (const dir of pathEnv.split(path.delimiter)) {
    const candidate = path.join(dir, cursorAgentBin);
    try {
      await access(candidate);
      return { command: candidate, argvPrefix: [] };
    } catch {
      // continue
    }
  }

  throw new Error(
    `Cursor agent executable not found: ${cursorAgentBin}. Set CURSOR_AGENT_BIN or PATH.`,
  );
}

function buildAgentArgs(task) {
  const args = [
    "-p",
    "--output-format",
    "json",
    "--trust",
    "--workspace",
    getRoot(),
  ];

  if (task.mode === "analyze") {
    args.push("--mode", "ask");
  }

  args.push(task.prompt);
  return args;
}

export class CursorTaskRunner {
  constructor() {
    this.activeChild = null;
    this.activeTaskId = null;
    this.killTimer = null;
    this.queue = [];
    this.processing = false;
  }

  async recoverInterruptedTasks() {
    const tasks = await loadAllTasks();
    for (const task of tasks) {
      if (task.status === "running") {
        task.status = "interrupted";
        task.finishedAt = task.finishedAt || nowIso();
        task.error =
          task.error ||
          "Task interrupted (MCP server restarted while task was active)";
        await writeTaskAtomic(task);
      } else if (task.status === "queued") {
        this.queue.push(task.taskId);
      }
    }
    this.pumpQueue();
  }

  async dispatch(input) {
    const {
      title,
      prompt,
      mode,
      timeoutSeconds = DEFAULT_TIMEOUT_SECONDS,
      runTests = false,
      authorizeChanges = false,
    } = input;

    if (mode === "implement") {
      if (authorizeChanges !== true) {
        throw new Error(
          "Implementation tasks require authorizeChanges: true (explicit authorization to modify files).",
        );
      }
      const dirty = await isWorkingTreeDirty();
      if (dirty === null) {
        throw new Error(
          "Implementation tasks require a Git repository to track changes safely.",
        );
      }
      if (dirty) {
        throw new Error(
          "Implementation tasks refused: working tree is dirty. Commit or stash changes, or use analyze mode.",
        );
      }
    }

    const boundedTimeout = Math.min(
      Math.max(1, timeoutSeconds),
      MAX_TIMEOUT_SECONDS,
    );

    const taskId = crypto.randomUUID();
    const createdAt = nowIso();
    const gitSnapshot = await captureGitSnapshot();

    const task = {
      taskId,
      title,
      prompt,
      mode,
      status: "queued",
      createdAt,
      startedAt: null,
      finishedAt: null,
      exitCode: null,
      error: null,
      timeoutSeconds: boundedTimeout,
      runTests,
      authorizeChanges: mode === "implement",
      gitSnapshot,
      agentResponse: null,
      changedFiles: [],
      testResults: null,
      executionSummary: null,
    };

    await writeTaskAtomic(task);
    this.queue.push(taskId);
    this.pumpQueue();

    return { taskId, status: task.status, createdAt };
  }

  pumpQueue() {
    if (this.processing) return;
    if (this.activeChild) return;
    const next = this.queue.shift();
    if (!next) return;
    this.processing = true;
    this.runTask(next)
      .catch(() => {})
      .finally(() => {
        this.processing = false;
        this.pumpQueue();
      });
  }

  async runTask(taskId) {
    let task = await readTask(taskId);
    if (task.status === "cancelled") return;

    task.status = "running";
    task.startedAt = nowIso();
    await writeTaskAtomic(task);

    const launch = await resolveAgentLaunch();
    const args = [...launch.argvPrefix, ...buildAgentArgs(task)];

    await new Promise((resolve) => {
      const child = spawn(launch.command, args, {
        cwd: getRoot(),
        shell: false,
        env: { ...process.env },
        stdio: ["ignore", "pipe", "pipe"],
      });

      this.activeChild = child;
      this.activeTaskId = taskId;

      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        this.terminateChild(child, "timeout");
      }, task.timeoutSeconds * 1000);

      const onData =
        (stream) =>
        async (buf) => {
          const text = buf.toString();
          await appendLog(taskId, stream, text, MAX_LOG_BYTES);
        };

      child.stdout?.on("data", onData("stdout"));
      child.stderr?.on("data", onData("stderr"));

      child.on("close", async (code, signal) => {
        clearTimeout(timer);
        this.activeChild = null;
        this.activeTaskId = null;

        try {
          task = await readTask(taskId);
          if (task.status === "cancelled") {
            resolve();
            return;
          }

          task.finishedAt = nowIso();
          task.exitCode = code;

          if (timedOut) {
            task.status = "timed_out";
            task.error = "Task exceeded timeout";
          } else if (code === 0) {
            task.status = "completed";
          } else {
            task.status = "failed";
            task.error = `Agent exited with code ${code}${signal ? ` (${signal})` : ""}`;
          }

          const stdout = await readBoundedLog(taskId, "stdout", MAX_LOG_BYTES);
          task.agentResponse = parseAgentJson(stdout);
          const diffInfo = await computeTaskDiff(
            task.gitSnapshot,
            1024 * 1024,
          );
          task.changedFiles = diffInfo.changedFiles || [];

          if (task.runTests) {
            task.testResults = await runNpmTest();
          }

          task.executionSummary = buildSummary(task);
          await writeTaskAtomic(task);
        } catch (err) {
          task = await readTask(taskId).catch(() => task);
          task.status = task.status === "cancelled" ? "cancelled" : "failed";
          task.finishedAt = nowIso();
          task.error = err.message;
          await writeTaskAtomic(task);
        }
        resolve();
      });

      child.on("error", async (err) => {
        clearTimeout(timer);
        this.activeChild = null;
        this.activeTaskId = null;
        task = await readTask(taskId);
        task.status = "failed";
        task.finishedAt = nowIso();
        task.error = err.message;
        await writeTaskAtomic(task);
        resolve();
      });
    });
  }

  terminateChild(child, reason) {
    if (!child || child.killed) return;
    try {
      child.kill("SIGTERM");
    } catch {
      // ignore
    }
    if (this.killTimer) clearTimeout(this.killTimer);
    this.killTimer = setTimeout(() => {
      try {
        if (!child.killed) child.kill("SIGKILL");
      } catch {
        // ignore
      }
    }, GRACEFUL_KILL_MS);
  }

  async cancel(taskId) {
    const task = await readTask(taskId);
    if (task.status === "completed" || task.status === "failed") {
      return { taskId, status: task.status, cancelled: false };
    }
    if (task.status === "cancelled" || task.status === "interrupted") {
      return { taskId, status: task.status, cancelled: false };
    }

    if (task.status === "queued") {
      this.queue = this.queue.filter((id) => id !== taskId);
      task.status = "cancelled";
      task.finishedAt = nowIso();
      task.error = "Cancelled while queued";
      await writeTaskAtomic(task);
      return { taskId, status: "cancelled", cancelled: true };
    }

    if (this.activeTaskId === taskId && this.activeChild) {
      this.terminateChild(this.activeChild, "cancel");
      task.status = "cancelled";
      task.finishedAt = nowIso();
      task.error = "Cancelled by client";
      await writeTaskAtomic(task);
      return { taskId, status: "cancelled", cancelled: true };
    }

    task.status = "cancelled";
    task.finishedAt = nowIso();
    await writeTaskAtomic(task);
    return { taskId, status: "cancelled", cancelled: true };
  }

  async getStatus(taskId) {
    const task = await readTask(taskId);
    return {
      status: task.status,
      startedAt: task.startedAt,
      finishedAt: task.finishedAt,
      duration: durationMs(task.startedAt, task.finishedAt),
      exitCode: task.exitCode,
      error: task.error ?? undefined,
    };
  }

  async getResult(taskId) {
    const task = await readTask(taskId);
    const stdout = await readBoundedLog(taskId, "stdout", MAX_LOG_BYTES);
    const stderr = await readBoundedLog(taskId, "stderr", MAX_LOG_BYTES);
    const diffInfo = await computeTaskDiff(task.gitSnapshot, 256 * 1024);

    return {
      response: task.agentResponse ?? parseAgentJson(stdout),
      logs: { stdout, stderr },
      testResults: task.testResults,
      changedFiles: diffInfo.changedFiles ?? task.changedFiles,
      executionSummary: task.executionSummary,
      status: task.status,
    };
  }

  async getDiff(taskId) {
    const task = await readTask(taskId);
    return computeTaskDiff(task.gitSnapshot, 256 * 1024);
  }

  hasActiveOrQueued() {
    return Boolean(this.activeChild) || this.queue.length > 0;
  }
}

function parseAgentJson(stdout) {
  const trimmed = (stdout || "").trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    const lastLine = trimmed.split("\n").pop();
    try {
      return JSON.parse(lastLine);
    } catch {
      return { text: trimmed.slice(-8000) };
    }
  }
}

function buildSummary(task) {
  return {
    taskId: task.taskId,
    mode: task.mode,
    status: task.status,
    durationMs: durationMs(task.startedAt, task.finishedAt),
    exitCode: task.exitCode,
    changedFileCount: task.changedFiles?.length ?? 0,
  };
}

function runNpmTest() {
  return new Promise((resolve) => {
    const child = spawn("npm", ["test"], {
      cwd: getRoot(),
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d) => {
      stdout += d.toString();
      if (stdout.length > MAX_LOG_BYTES) {
        stdout = stdout.slice(-MAX_LOG_BYTES);
      }
    });
    child.stderr?.on("data", (d) => {
      stderr += d.toString();
      if (stderr.length > MAX_LOG_BYTES) {
        stderr = stderr.slice(-MAX_LOG_BYTES);
      }
    });
    child.on("close", (code) => {
      resolve({
        exitCode: code,
        stdout: stdout.slice(-MAX_LOG_BYTES),
        stderr: stderr.slice(-MAX_LOG_BYTES),
      });
    });
    child.on("error", (err) => {
      resolve({ exitCode: -1, error: err.message });
    });
  });
}

export async function initCursorRunner() {
  if (!runner) {
    runner = new CursorTaskRunner();
    await runner.recoverInterruptedTasks();
  }
  return runner;
}

export function getCursorRunnerForTests() {
  return runner;
}

export function resetCursorRunnerForTests() {
  runner = null;
}