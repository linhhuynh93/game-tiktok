# Castle War Cursor task runner (MCP)

The `tools/castle-war-mcp` server queues **one Cursor CLI agent task at a time** (`analyze` or `implement`). Runtime state and logs live under `tools/castle-war-mcp/runtime/tasks/`.

## Modes

| Mode | Edits workspace | Git baseline |
|------|-----------------|--------------|
| `analyze` | No (ask mode) | Optional; logs still written |
| `implement` | Yes (requires `authorizeChanges: true`) | **Required**: valid `HEAD`, **clean** working tree |

## Implement authorization and Git hygiene

1. Dispatching `implement` requires `authorizeChanges: true` and a clean Git repo with a real `HEAD` commit.
2. When a queued `implement` task **starts**, Git is checked again and the baseline snapshot is **refreshed** at execution time (not only at queue time).
3. If a prior task left uncommitted changes, the next queued `implement` task is **rejected** with a failed status. Review the diff, then **commit or discard** before dispatching another implementation.
4. Uncommitted changes from an implement run are **retained** in the workspace; the runner does not auto-commit.

## Diffs and results

- At task completion, the runner stores a **`finalDiff`** snapshot in the task JSON (patch text, changed paths, truncation flags).
- `get_cursor_task_result` and `get_cursor_diff` use that persisted snapshot for **finished** tasks so later workspace edits do not change historical results.
- Older finished tasks without `finalDiff` return **unavailable** diff (not the current workspace diff).
- Analyze tasks started on a dirty workspace report diff unavailable rather than attributing earlier edits to that task.
- Diffs include tracked changes since the task baseline `HEAD` and **untracked new files** (synthetic patches via `git diff --no-index`, index not modified).
- Output is capped (≈1 MB at completion, ≈256 KB for API reads); truncation is reported by the `truncated` flag.

## Tests

- `runTests` defaults to **`false`**. NPM test is not run unless explicitly requested on dispatch.
- Test wiring in `package.json` is left to the project maintainer.

## Operations

- After editing MCP server source under `tools/castle-war-mcp/src/`, **reload or restart** the MCP server so changes take effect.
- Agent stdout/stderr are appended to per-task log files even for `analyze` tasks (bounded size).
- Launch, spawn, and finalization errors mark the task **failed** (not left `running`).
- Cancellation is supported while **queued** or **running**; timed-out tasks are terminal and are not cancellable after the fact.

## Tools (unchanged)

`dispatch_cursor_task`, `get_cursor_task_status`, `get_cursor_task_result`, `get_cursor_diff`, `cancel_cursor_task`
## Current delivery

A local Git baseline was established before Runner implementation. Source changes
are left uncommitted for review. No tests were added, configured, or executed in
this delivery. The MCP process that dispatched the source update still holds its
previous modules until restarted; its diff API continues using the previous live-diff logic until reloaded.
The reviewed final patch for this delivery is explicitly saved in task runtime
metadata so the new process can return it after reload. Review the workspace
changes before committing and starting the next edit.
