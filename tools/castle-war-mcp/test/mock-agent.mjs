#!/usr/bin/env node
/**
 * Mock Cursor `agent` for unit tests. Invoked via CURSOR_AGENT_MOCK_BIN.
 *
 * Env:
 *   MOCK_AGENT_EXIT — exit code (default 0)
 *   MOCK_AGENT_DELAY_MS — sleep before exit
 *   MOCK_AGENT_STDOUT — stdout payload
 *   MOCK_AGENT_STDERR — stderr payload
 *   MOCK_AGENT_IGNORE_SIGTERM — if "1", ignore SIGTERM (tests SIGKILL path)
 */

const exitCode = Number(process.env.MOCK_AGENT_EXIT ?? "0");
const delay = Number(process.env.MOCK_AGENT_DELAY_MS ?? "0");
const stdout = process.env.MOCK_AGENT_STDOUT ?? '{"type":"result","text":"ok"}';
const stderr = process.env.MOCK_AGENT_STDERR ?? "";

if (process.env.MOCK_AGENT_IGNORE_SIGTERM === "1") {
  process.on("SIGTERM", () => {
    // deliberate no-op for cancellation tests
  });
}

function finish() {
  if (stderr) process.stderr.write(stderr);
  process.stdout.write(stdout);
  process.exit(exitCode);
}

if (delay > 0) {
  setTimeout(finish, delay);
} else {
  finish();
}