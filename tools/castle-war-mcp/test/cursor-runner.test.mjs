import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const mockAgent = fileURLToPath(
  new URL("./mock-agent.mjs", import.meta.url),
);

async function withTempWorkspace(fn) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "cw-mcp-"));
  const tasksDir = path.join(root, "runtime", "tasks");
  await fs.mkdir(tasksDir, { recursive: true });

  const prev = {
    CASTLE_WAR_ROOT: process.env.CASTLE_WAR_ROOT,
    CASTLE_WAR_MCP_RUNTIME: process.env.CASTLE_WAR_MCP_RUNTIME,
    CURSOR_AGENT_MOCK_BIN: process.env.CURSOR_AGENT_MOCK_BIN,
    MOCK_AGENT_EXIT: process.env.MOCK_AGENT_EXIT,
    MOCK_AGENT_DELAY_MS: process.env.MOCK_AGENT_DELAY_MS,
    MOCK_AGENT_STDOUT: process.env.MOCK_AGENT_STDOUT,
    MOCK_AGENT_STDERR: process.env.MOCK_AGENT_STDERR,
    MOCK_AGENT_IGNORE_SIGTERM: process.env.MOCK_AGENT_IGNORE_SIGTERM,
  };

  process.env.CASTLE_WAR_ROOT = root;
  process.env.CASTLE_WAR_MCP_RUNTIME = path.join(root, "runtime");
  process.env.CURSOR_AGENT_MOCK_BIN = mockAgent;

  try {
    await fn({ root, tasksDir });
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await fs.rm(root, { recursive: true, force: true });
  }
}

async function freshRunner() {
  const { resetCursorRunnerForTests, initCursorRunner } = await import(
    "../src/cursor-runner.mjs",
  );
  resetCursorRunnerForTests();
  return initCursorRunner();
}

test("dispatch returns task id", async () => {
  await withTempWorkspace(async () => {
    delete process.env.MOCK_AGENT_DELAY_MS;
    process.env.MOCK_AGENT_EXIT = "0";
    const runner = await freshRunner();
    const r = await runner.dispatch({
      title: "t",
      prompt: "hello",
      mode: "analyze",
    });
    assert.match(r.taskId, /^[0-9a-f-]{36}$/i);
    assert.equal(r.status, "queued");
    await waitForTerminal(runner, r.taskId, 5000);
  });
});

test("queue concurrency — only one active child", async () => {
  await withTempWorkspace(async () => {
    process.env.MOCK_AGENT_DELAY_MS = "400";
    process.env.MOCK_AGENT_EXIT = "0";
    const runner = await freshRunner();
    const a = await runner.dispatch({
      title: "a",
      prompt: "one",
      mode: "analyze",
    });
    const b = await runner.dispatch({
      title: "b",
      prompt: "two",
      mode: "analyze",
    });
    await new Promise((r) => setTimeout(r, 50));
    assert.ok(runner.activeChild !== null);
    const stB = await runner.getStatus(b.taskId);
    assert.equal(stB.status, "queued");
    await waitForTerminal(runner, a.taskId, 8000);
    await waitForTerminal(runner, b.taskId, 8000);
  });
});

test("failure exit code", async () => {
  await withTempWorkspace(async () => {
    process.env.MOCK_AGENT_EXIT = "2";
    const runner = await freshRunner();
    const r = await runner.dispatch({
      title: "fail",
      prompt: "x",
      mode: "analyze",
    });
    await waitForTerminal(runner, r.taskId, 5000);
    const st = await runner.getStatus(r.taskId);
    assert.equal(st.status, "failed");
    assert.equal(st.exitCode, 2);
  });
});

test("timeout", async () => {
  await withTempWorkspace(async () => {
    process.env.MOCK_AGENT_DELAY_MS = "5000";
    process.env.MOCK_AGENT_EXIT = "0";
    const runner = await freshRunner();
    const r = await runner.dispatch({
      title: "slow",
      prompt: "x",
      mode: "analyze",
      timeoutSeconds: 1,
    });
    await waitForTerminal(runner, r.taskId, 10000);
    const st = await runner.getStatus(r.taskId);
    assert.equal(st.status, "timed_out");
  });
});

test("cancellation", async () => {
  await withTempWorkspace(async () => {
    process.env.MOCK_AGENT_DELAY_MS = "8000";
    const runner = await freshRunner();
    const r = await runner.dispatch({
      title: "cancel",
      prompt: "x",
      mode: "analyze",
    });
    await new Promise((r) => setTimeout(r, 200));
    await runner.cancel(r.taskId);
    await waitForTerminal(runner, r.taskId, 10000);
    const st = await runner.getStatus(r.taskId);
    assert.equal(st.status, "cancelled");
  });
});

test("log size limits", async () => {
  await withTempWorkspace(async () => {
    const big = "x".repeat(600_000);
    process.env.MOCK_AGENT_STDOUT = big;
    const runner = await freshRunner();
    const r = await runner.dispatch({
      title: "log",
      prompt: "x",
      mode: "analyze",
    });
    await waitForTerminal(runner, r.taskId, 5000);
    const { readBoundedLog } = await import("../src/task-store.mjs");
    const { MAX_LOG_BYTES } = await import("../src/config.mjs");
    const log = await readBoundedLog(r.taskId, "stdout", MAX_LOG_BYTES);
    assert.ok(log.length <= MAX_LOG_BYTES);
  });
});

test("invalid task id", async () => {
  await withTempWorkspace(async () => {
    const { assertValidTaskId } = await import("../src/task-store.mjs");
    assert.throws(() => assertValidTaskId("not-a-uuid"), /Invalid taskId/);
  });
});

test("persistence and restart recovery", async () => {
  await withTempWorkspace(async ({ root }) => {
    const runner = await freshRunner();
    const id = crypto.randomUUID();
    const { writeTaskAtomic } = await import("../src/task-store.mjs");
    await writeTaskAtomic({
      taskId: id,
      title: "orphan",
      prompt: "p",
      mode: "analyze",
      status: "running",
      createdAt: new Date().toISOString(),
      startedAt: new Date().toISOString(),
    });

    const runner2 = await freshRunner();
    const st = await runner2.getStatus(id);
    assert.equal(st.status, "interrupted");
    assert.match(st.error ?? "", /restarted/i);
    assert.ok(root);
  });
});

test("implement refused without git", async () => {
  await withTempWorkspace(async () => {
    const runner = await freshRunner();
    await assert.rejects(
      () =>
        runner.dispatch({
          title: "impl",
          prompt: "edit",
          mode: "implement",
          authorizeChanges: true,
        }),
      /Git repository/,
    );
  });
});

test("tool registration includes cursor tools", async () => {
  const { McpServer } = await import("@modelcontextprotocol/server");
  const { registerCursorTools } = await import(
    "../src/register-cursor-tools.mjs"
  );
  const server = new McpServer({ name: "t", version: "0.0.0" });
  await registerCursorTools(server);
  const expected = [
    "dispatch_cursor_task",
    "get_cursor_task_status",
    "get_cursor_task_result",
    "get_cursor_diff",
    "cancel_cursor_task",
  ];
  const registered = server._registeredTools ?? {};
  for (const name of expected) {
    assert.ok(registered[name], `missing tool ${name}`);
  }
});

test("legacy castle-war tools", async () => {
  await withTempWorkspace(async ({ root }) => {
    const {
      getProjectStatusText,
      createTaskEntry,
      writeQaReport,
    } = await import("../src/castle-war-tools.mjs");
    const status = await getProjectStatusText();
    assert.match(status, /PROJECT STATUS/);
    const created = await createTaskEntry({
      title: "Unit",
      description: "desc",
      priority: "low",
    });
    assert.match(created, /Unit/);
    const qa = await writeQaReport({
      summary: "s",
      result: "PASS",
      details: "d",
    });
    assert.match(qa, /PASS/);
    const qaFile = path.join(root, "docs", "QA_REPORT.md");
    const body = await fs.readFile(qaFile, "utf8");
    assert.match(body, /PASS/);
  });
});

async function waitForTerminal(runner, taskId, ms) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const st = await runner.getStatus(taskId);
    if (
      ["completed", "failed", "cancelled", "timed_out", "interrupted"].includes(
        st.status,
      )
    ) {
      return st;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`timeout waiting for ${taskId}`);
}