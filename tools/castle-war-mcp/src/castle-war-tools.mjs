import fs from "node:fs/promises";
import path from "node:path";

import { getRoot } from "./config.mjs";

function docsDir() {
  return path.join(getRoot(), "docs");
}

export async function ensureDocs() {
  await fs.mkdir(docsDir(), { recursive: true });
}

export async function readDoc(name) {
  const file = path.join(docsDir(), name);

  try {
    return await fs.readFile(file, "utf8");
  } catch {
    return "Chưa có dữ liệu.";
  }
}

export async function getProjectStatusText() {
  const status = await readDoc("PROJECT_STATUS.md");
  const tasks = await readDoc("TASKS.md");
  return `PROJECT STATUS:\n${status}\n\nTASKS:\n${tasks}`;
}

export async function createTaskEntry({ title, description, priority }) {
  await ensureDocs();
  const file = path.join(docsDir(), "TASKS.md");
  const timestamp = new Date().toISOString();
  const task = [
    "",
    `## ${title}`,
    `- Priority: ${priority}`,
    `- Status: TODO`,
    `- Created: ${timestamp}`,
    `- Description: ${description}`,
    "",
  ].join("\n");
  await fs.appendFile(file, task, "utf8");
  return `Đã tạo task: ${title}`;
}

export async function writeQaReport({ summary, result, details }) {
  await ensureDocs();
  const content = [
    "# Castle War QA Report",
    `- Date: ${new Date().toISOString()}`,
    `- Result: ${result}`,
    "",
    "## Summary",
    summary,
    "",
    "## Details",
    details,
  ].join("\n");
  await fs.writeFile(path.join(docsDir(), "QA_REPORT.md"), content, "utf8");
  return `Đã ghi QA report: ${result}`;
}