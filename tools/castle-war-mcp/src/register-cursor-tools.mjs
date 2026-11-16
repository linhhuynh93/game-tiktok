import * as z from "zod/v4";

import { DEFAULT_TIMEOUT_SECONDS, MAX_TIMEOUT_SECONDS } from "./config.mjs";
import { initCursorRunner } from "./cursor-runner.mjs";
import { assertValidTaskId } from "./task-store.mjs";
import { toolError, toolResult } from "./tool-response.mjs";

const dispatchSchema = z
  .object({
    title: z.string().min(1).max(200),
    prompt: z.string().min(1).max(100_000),
    mode: z.enum(["analyze", "implement"]),
    timeoutSeconds: z.number().int().positive().max(MAX_TIMEOUT_SECONDS).optional(),
    runTests: z.boolean().optional(),
    authorizeChanges: z.boolean().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.mode === "implement" && val.authorizeChanges !== true) {
      ctx.addIssue({
        code: "custom",
        message:
          "mode implement requires authorizeChanges: true to modify the workspace",
      });
    }
  });

export async function registerCursorTools(server) {
  const runner = await initCursorRunner();

  server.registerTool(
    "dispatch_cursor_task",
    {
      description:
        "Queue a Cursor CLI agent task (analyze=read-only ask mode, implement=editing; one task at a time)",
      inputSchema: dispatchSchema,
    },
    async (input) => {
      try {
        const timeoutSeconds = input.timeoutSeconds ?? DEFAULT_TIMEOUT_SECONDS;
        const payload = await runner.dispatch({ ...input, timeoutSeconds });
        return toolResult(payload);
      } catch (err) {
        return toolError(err.message);
      }
    },
  );

  server.registerTool(
    "get_cursor_task_status",
    {
      description: "Get execution status for a Cursor agent task",
      inputSchema: z.object({
        taskId: z.string().min(36).max(36),
      }),
    },
    async ({ taskId }) => {
      try {
        assertValidTaskId(taskId);
        const payload = await runner.getStatus(taskId);
        return toolResult(payload);
      } catch (err) {
        return toolError(err.message);
      }
    },
  );

  server.registerTool(
    "get_cursor_task_result",
    {
      description:
        "Get Cursor agent response, bounded logs, tests, and changed files for a task",
      inputSchema: z.object({
        taskId: z.string().min(36).max(36),
      }),
    },
    async ({ taskId }) => {
      try {
        assertValidTaskId(taskId);
        const payload = await runner.getResult(taskId);
        return toolResult(payload);
      } catch (err) {
        return toolError(err.message);
      }
    },
  );

  server.registerTool(
    "get_cursor_diff",
    {
      description:
        "Get Git diff for changes attributable to a task (baseline captured at dispatch)",
      inputSchema: z.object({
        taskId: z.string().min(36).max(36),
      }),
    },
    async ({ taskId }) => {
      try {
        assertValidTaskId(taskId);
        const payload = await runner.getDiff(taskId);
        return toolResult(payload);
      } catch (err) {
        return toolError(err.message);
      }
    },
  );

  server.registerTool(
    "cancel_cursor_task",
    {
      description: "Cancel a queued Cursor task or stop a running agent process",
      inputSchema: z.object({
        taskId: z.string().min(36).max(36),
      }),
    },
    async ({ taskId }) => {
      try {
        assertValidTaskId(taskId);
        const payload = await runner.cancel(taskId);
        return toolResult(payload);
      } catch (err) {
        return toolError(err.message);
      }
    },
  );
}