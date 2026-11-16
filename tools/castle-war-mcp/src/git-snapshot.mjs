import { spawn } from "node:child_process";

import { getRoot } from "./config.mjs";

function runGit(args) {
  return new Promise((resolve) => {
    const child = spawn("git", args, {
      cwd: getRoot(),
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d) => {
      stdout += d.toString();
    });
    child.stderr?.on("data", (d) => {
      stderr += d.toString();
    });
    child.on("close", (code) => {
      resolve({ code, stdout: stdout.trim(), stderr: stderr.trim() });
    });
    child.on("error", (err) => {
      resolve({ code: -1, stdout: "", stderr: err.message });
    });
  });
}

export async function isGitRepository() {
  const r = await runGit(["rev-parse", "--git-dir"]);
  return r.code === 0;
}

export async function isWorkingTreeDirty() {
  const r = await runGit(["status", "--porcelain"]);
  if (r.code !== 0) return null;
  return r.stdout.length > 0;
}

export async function captureGitSnapshot() {
  const inRepo = await isGitRepository();
  if (!inRepo) {
    return {
      inRepository: false,
      head: null,
      dirty: null,
      preTaskDiff: "",
      stagedDiff: "",
    };
  }

  const head = await runGit(["rev-parse", "HEAD"]);
  const status = await runGit(["status", "--porcelain"]);
  const diff = await runGit(["diff"]);
  const staged = await runGit(["diff", "--cached"]);

  return {
    inRepository: true,
    head: head.code === 0 ? head.stdout : null,
    dirty: status.stdout.length > 0,
    preTaskDiff: diff.stdout,
    stagedDiff: staged.stdout,
  };
}

export async function computeTaskDiff(snapshot, maxBytes) {
  if (!snapshot?.inRepository) {
    return {
      available: false,
      reason: "Workspace is not a Git repository",
      diff: "",
      changedFiles: [],
    };
  }

  const runGitNow = async (args) => {
    const child = spawn("git", args, {
      cwd: getRoot(),
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    child.stdout?.on("data", (d) => {
      stdout += d.toString();
    });
    return new Promise((resolve) => {
      child.on("close", (code) => resolve({ code, stdout }));
    });
  };

  const nameStatus = await runGitNow(["diff", "--name-status", "HEAD"]);
  const workingDiff = await runGitNow(["diff", "HEAD"]);
  const untracked = await runGitNow([
    "ls-files",
    "--others",
    "--exclude-standard",
  ]);

  const changedFiles = [];
  for (const line of nameStatus.stdout.split("\n").filter(Boolean)) {
    const parts = line.split("\t");
    const pathPart = parts[parts.length - 1];
    if (pathPart) changedFiles.push(pathPart);
  }
  for (const line of untracked.stdout.split("\n").filter(Boolean)) {
    changedFiles.push(line);
  }

  let diff = workingDiff.stdout;
  if (snapshot.head) {
    const sinceHead = await runGitNow(["diff", snapshot.head]);
    if (sinceHead.code === 0 && sinceHead.stdout) {
      diff = sinceHead.stdout;
    }
  }

  if (diff.length > maxBytes) {
    diff =
      diff.slice(0, maxBytes) +
      `\n\n… [truncated: ${diff.length - maxBytes} bytes omitted]`;
  }

  return {
    available: true,
    diff,
    changedFiles: [...new Set(changedFiles)],
    baselineHead: snapshot.head,
  };
}