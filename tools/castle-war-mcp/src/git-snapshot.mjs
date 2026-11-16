import { spawn } from "node:child_process";
import { getRoot } from "./config.mjs";

const MAX_OUTPUT = 4 * 1024 * 1024;

function runGit(args) {
  return new Promise((resolve) => {
    const child = spawn("git", ["--no-pager", ...args], {
      cwd: getRoot(), shell: false, stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = Buffer.alloc(0), stderr = Buffer.alloc(0);
    let outputTruncated = false, timedOut = false, settled = false;
    let escalation;
    const finish = (code, error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(escalation);
      resolve({ code, stdout: stdout.toString("utf8"),
        stderr: error || stderr.toString("utf8"), outputTruncated, timedOut });
    };
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      escalation = setTimeout(() => {
        child.kill("SIGKILL");
      }, 1000);
    }, 30_000);
    child.stdout.on("data", (chunk) => {
      const room = MAX_OUTPUT - stdout.length;
      if (chunk.length > room) outputTruncated = true;
      stdout = Buffer.concat([stdout, chunk.subarray(0, room)]);
    });
    child.stderr.on("data", (chunk) => {
      stderr = Buffer.concat([stderr, chunk.subarray(0, MAX_OUTPUT - stderr.length)]);
    });
    child.on("error", (err) => finish(-1, err.message));
    child.on("close", (code) => finish(timedOut ? -1 : code,
      timedOut ? "Git command timed out" : undefined));
  });
}

export async function isGitRepository() {
  return (await runGit(["rev-parse", "--git-dir"])).code === 0;
}

export async function isWorkingTreeDirty() {
  const result = await runGit(["status", "--porcelain", "-z", "--untracked-files=all"]);
  return result.code === 0 ? result.stdout.length > 0 : null;
}

export async function captureGitSnapshot() {
  if (!(await isGitRepository())) {
    return { inRepository: false, head: null, dirty: null, reliable: false };
  }
  const head = await runGit(["rev-parse", "--verify", "HEAD^{commit}"]);
  const status = await runGit(["status", "--porcelain", "-z", "--untracked-files=all"]);
  return {
    inRepository: true,
    head: head.code === 0 ? head.stdout.trim() : null,
    dirty: status.code === 0 ? status.stdout.length > 0 : null,
    reliable: head.code === 0 && status.code === 0 && !status.outputTruncated,
  };
}

function unavailable(reason) {
  return { available: false, reason, diff: "", changedFiles: [], truncated: false };
}

export async function computeTaskDiff(snapshot, maxBytes) {
  if (!snapshot?.inRepository) return unavailable("Workspace is not a Git repository");
  if (!snapshot.head || snapshot.reliable === false || snapshot.dirty !== false) {
    return unavailable("No reliable clean baseline; pre-existing changes cannot be attributed to this task");
  }
  const baseline = snapshot.head;
  const names = await runGit(["diff", "--no-ext-diff", "--no-textconv", "--no-renames", "--name-only", "-z", baseline, "--"]);
  const tracked = await runGit(["diff", "--no-ext-diff", "--no-textconv", "--no-renames", baseline, "--"]);
  const untracked = await runGit(["ls-files", "--others", "--exclude-standard", "-z"]);
  for (const result of [names, tracked, untracked]) {
    if (result.code !== 0) return unavailable(`Git diff failed: ${result.stderr || result.code}`);
  }
  if (names.outputTruncated || untracked.outputTruncated) {
    return unavailable("Changed-file list exceeds internal output limit");
  }
  const newPaths = untracked.stdout.split("\0").filter(Boolean);
  const changedFiles = [...new Set([...names.stdout.split("\0").filter(Boolean), ...newPaths])];
  const parts = [];
  let size = 0;
  let truncated = tracked.outputTruncated;
  const append = (text) => {
    const bytes = Buffer.from(text);
    const room = Math.max(0, maxBytes - size);
    if (bytes.length > room) truncated = true;
    const part = bytes.subarray(0, room);
    parts.push(part);
    size += part.length;
  };
  append(tracked.stdout);
  for (const file of newPaths) {
    if (size >= maxBytes) { truncated = true; break; }
    const patch = await runGit(["diff", "--no-ext-diff", "--no-textconv", "--no-index", "--", "/dev/null", file]);
    if (patch.code !== 0 && patch.code !== 1) {
      return unavailable(`Cannot capture new-file patch for ${file}: ${patch.stderr}`);
    }
    truncated ||= patch.outputTruncated;
    append(patch.stdout);
  }
  return { available: true, diff: Buffer.concat(parts).toString("utf8"), changedFiles,
    baselineHead: baseline, truncated };
}

export async function assertImplementGitReady() {
  const snapshot = await captureGitSnapshot();
  let error;
  if (!snapshot.inRepository) error = "Implementation tasks require a Git repository to track changes safely.";
  else if (!snapshot.head) error = "Implementation tasks require a valid Git HEAD commit as baseline.";
  else if (!snapshot.reliable || snapshot.dirty === null) error = "Unable to verify Git working tree safely.";
  else if (snapshot.dirty) error = "Implementation tasks refused: working tree is dirty. Review and commit changes, or use analyze mode.";
  return { ok: !error, snapshot, error };
}
