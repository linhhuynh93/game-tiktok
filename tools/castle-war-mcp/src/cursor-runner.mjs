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
  assertImplementGitReady,
  captureGitSnapshot,
  computeTaskDiff,
} from "./git-snapshot.mjs";
import {
  clearTaskLogChains,
  enqueueLogWrite,
  flushTaskLogs,
  loadAllTasks,
  readBoundedLog,
  readTask,
  writeTaskAtomic,
  updateTask,
} from "./task-store.mjs";

let runner = null;

const TERMINAL_STATUSES = new Set([
  "completed",
  "failed",
  "cancelled",
  "timed_out",
  "interrupted",
]);

const FINAL_DIFF_BYTES = 1024 * 1024;
const RESULT_DIFF_BYTES = 256 * 1024;

function nowIso() {
  return new Date().toISOString();
}

function durationMs(startedAt, finishedAt) {
  if (!startedAt) return null;
  const end = finishedAt ? Date.parse(finishedAt) : Date.now();
  return end - Date.parse(startedAt);
}

function isTerminalStatus(status) {
  return TERMINAL_STATUSES.has(status);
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
    this.cancelRequests = new Set();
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
      const ready = await assertImplementGitReady();
      if (!ready.ok) {
        throw new Error(ready.error);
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
      finalDiff: null,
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
      .catch((err) => this.persistTerminalFailure(next, err.message))
      .catch(() => {})
      .finally(() => {
        this.processing = false;
        this.cancelRequests.delete(next);
        this.pumpQueue();
      });
  }

  async persistTerminalFailure(taskId, message, partial = {}) {
    let task = await readTask(taskId).catch(() => null);
    if (!task) return;
    if (task.status === "cancelled" || this.cancelRequests.has(taskId)) return;
    task.status = "failed";
    task.finishedAt = nowIso();
    task.error = message;
    Object.assign(task, partial);
    task.executionSummary = buildSummary(task);
    await writeTaskAtomic(task);
    clearTaskLogChains(taskId);
  }

  async runTask(taskId) {
    let task = await readTask(taskId);
    if (task.status === "cancelled" || this.cancelRequests.has(taskId)) return;

    if (task.mode === "analyze") {
      task.gitSnapshot = await captureGitSnapshot();
      await writeTaskAtomic(task);
    }

    if (task.mode === "implement") {
      const ready = await assertImplementGitReady();
      if (!ready.ok) {
        const msg = ready.error.includes("dirty")
          ? "Queued implement task rejected: working tree has uncommitted changes after a prior task. Review, commit, or discard changes before another implementation."
          : ready.error;
        await this.persistTerminalFailure(taskId, msg);
        return;
      }
      task = await readTask(taskId);
      if (task.status === "cancelled" || this.cancelRequests.has(taskId)) return;
      task.gitSnapshot = ready.snapshot;
      await writeTaskAtomic(task);
    }

    task = await readTask(taskId);
    if (task.status === "cancelled" || this.cancelRequests.has(taskId)) return;

    task.status = "running";
    task.startedAt = nowIso();
    await writeTaskAtomic(task);

    task = await readTask(taskId);
    if (task.status === "cancelled" || this.cancelRequests.has(taskId)) {
      return;
    }

    let launch;
    let args;
    try {
      launch = await resolveAgentLaunch();
      args = [...launch.argvPrefix, ...buildAgentArgs(task)];
    } catch (err) {
      await this.persistTerminalFailure(taskId, err.message);
      return;
    }

    task = await readTask(taskId);
    if (task.status === "cancelled" || this.cancelRequests.has(taskId)) {
      return;
    }

    await new Promise((resolve) => {
      let child;
      let settled = false;
      let timedOut = false;
      let launchError = null;
      let finalizing = false;
      let timer;
      let killEscalationTimer;

      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (killEscalationTimer) clearTimeout(killEscalationTimer);
        if (this.killTimer) {
          clearTimeout(this.killTimer);
          this.killTimer = null;
        }
        this.activeChild = null;
        this.activeTaskId = null;
        this.cancelRequests.delete(taskId);
        resolve();
      };

      try {
        child = spawn(launch.command, args, {
          cwd: getRoot(),
          shell: false,
          env: { ...process.env },
          stdio: ["ignore", "pipe", "pipe"],
        });
      } catch (err) {
        this.persistTerminalFailure(taskId, err.message).finally(done);
        return;
      }

      this.activeChild = child;
      this.activeTaskId = taskId;

      timer = setTimeout(() => {
        timedOut = true;
        this.terminateChild(child, (reason, escalationTimer) => {
          killEscalationTimer = escalationTimer;
        });
      }, task.timeoutSeconds * 1000);

      const onData =
        (stream) =>
        (buf) => {
          enqueueLogWrite(taskId, stream, buf.toString(), MAX_LOG_BYTES);
        };

      child.stdout?.on("data", onData("stdout"));
      child.stderr?.on("data", onData("stderr"));

      const finalize = async (code, signal) => {
        if (finalizing) return;
        finalizing = true;
        clearTimeout(timer);
        try {
          await flushTaskLogs(taskId);

          let current = await readTask(taskId);
          const cancelled = current.status === "cancelled" || this.cancelRequests.has(taskId);

          current.finishedAt = nowIso();
          current.exitCode = code;

          if (cancelled) {
            current.status = "cancelled";
            current.error = "Cancelled by client";
          } else if (launchError) {
            current.status = "failed";
            current.error = launchError.message;
          } else if (timedOut) {
            current.status = "timed_out";
            current.error = current.error || "Task exceeded timeout";
          } else if (code === 0) {
            current.status = "completed";
          } else {
            current.status = "failed";
            current.error = `Agent exited with code ${code}${signal ? ` (${signal})` : ""}`;
          }

          const stdout = await readBoundedLog(taskId, "stdout", MAX_LOG_BYTES);
          current.agentResponse = parseAgentJson(stdout);
          const diffInfo = await computeTaskDiff(
            current.gitSnapshot,
            FINAL_DIFF_BYTES,
          );
          current.changedFiles = diffInfo.changedFiles || [];
          current.finalDiff = diffInfo;

          if (current.runTests && current.status === "completed") {
            current.testResults = await runNpmTest();
          }

          current.executionSummary = buildSummary(current);
          await updateTask(taskId, (latest) => {
            if (latest?.status === "cancelled" || this.cancelRequests.has(taskId)) {
              current.status = "cancelled";
              current.error = latest?.error || "Cancelled by client";
              current.executionSummary = buildSummary(current);
            }
            return current;
          });
        } catch (err) {
          await this.persistTerminalFailure(taskId, err.message);
        } finally {
          clearTaskLogChains(taskId);
          done();
        }
      };

      child.on("close", (code, signal) => {
        finalize(code, signal);
      });

      child.on("error", (err) => {
        // Failed spawn also emits close. Finalize once, after streams close.
        launchError = err;
      });
    });
  }

  terminateChild(child, onEscalationTimer) {
    if (!child) return;
    if (child.exitCode !== null) return;

    try {
      child.kill("SIGTERM");
    } catch {
      // ignore
    }

    const escalation = setTimeout(() => {
      if (child.exitCode === null) {
        try {
          child.kill("SIGKILL");
        } catch {
          // ignore
        }
      }
    }, GRACEFUL_KILL_MS);

    if (typeof onEscalationTimer === "function") {
      onEscalationTimer("timeout", escalation);
    } else {
      if (this.killTimer) clearTimeout(this.killTimer);
      this.killTimer = escalation;
    }
  }

  async cancel(taskId) {
    const task = await readTask(taskId);
    if (isTerminalStatus(task.status)) {
      return { taskId, status: task.status, cancelled: false };
    }
    this.cancelRequests.add(taskId);
    this.queue = this.queue.filter((id) => id !== taskId);
    if (this.activeTaskId === taskId && this.activeChild) {
      this.terminateChild(this.activeChild);
    }
    const updated = await updateTask(taskId, (current) => {
      if (isTerminalStatus(current.status)) return current;
      return { ...current, status: "cancelled", finishedAt: nowIso(),
        error: "Cancelled by client" };
    });
    return { taskId, status: updated.status, cancelled: updated.status === "cancelled" };
  }

  async resolveDiffForTask(task, maxBytes) {
    if (isTerminalStatus(task.status)) {
      if (task.finalDiff) {
        if (
          maxBytes < FINAL_DIFF_BYTES &&
          task.finalDiff.diff &&
          Buffer.byteLength(task.finalDiff.diff) > maxBytes
        ) {
          return {
            ...task.finalDiff,
            diff:
              Buffer.from(task.finalDiff.diff).subarray(0, maxBytes).toString("utf8"),
            truncated: true,
          };
        }
        return task.finalDiff;
      }
      return {
        available: false,
        reason:
          "No persisted diff for this finished task (legacy task or diff was not captured at completion). Re-run is not reflected here.",
        diff: "",
        changedFiles: [],
        truncated: false,
      };
    }

    return computeTaskDiff(task.gitSnapshot, maxBytes);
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
    await flushTaskLogs(taskId);
    const stdout = await readBoundedLog(taskId, "stdout", MAX_LOG_BYTES);
    const stderr = await readBoundedLog(taskId, "stderr", MAX_LOG_BYTES);
    const diffInfo = await this.resolveDiffForTask(task, RESULT_DIFF_BYTES);

    const changedFiles = isTerminalStatus(task.status)
      ? (task.finalDiff?.changedFiles ?? task.changedFiles ?? [])
      : (diffInfo.changedFiles ?? task.changedFiles);

    return {
      response: task.agentResponse ?? parseAgentJson(stdout),
      logs: { stdout, stderr },
      testResults: task.testResults,
      changedFiles,
      diff: diffInfo.available ? diffInfo.diff : undefined,
      diffUnavailableReason: diffInfo.available ? undefined : diffInfo.reason,
      executionSummary: task.executionSummary,
      status: task.status,
    };
  }

  async getDiff(taskId) {
    const task = await readTask(taskId);
    return this.resolveDiffForTask(task, RESULT_DIFF_BYTES);
  }

  hasActiveOrQueued() {
    return this.processing || Boolean(this.activeChild) || this.queue.length > 0;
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
