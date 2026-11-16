import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

import {
  createTaskEntry,
  getProjectStatusText,
  writeQaReport,
} from "./castle-war-tools.mjs";
import { registerCursorTools } from "./register-cursor-tools.mjs";

const server = new McpServer({
  name: "castle-war-mcp",
  version: "1.1.0",
});

// 1. Đọc tiến độ dự án
server.registerTool(
  "get_project_status",
  {
    description: "Đọc trạng thái hiện tại của Castle War",
  },
  async () => ({
    content: [
      {
        type: "text",
        text: await getProjectStatusText(),
      },
    ],
  }),
);

// 2. Tạo task mới
server.registerTool(
  "create_task",
  {
    description: "Thêm task mới vào Castle War TASKS.md",
    inputSchema: z.object({
      title: z.string().min(3).max(150),
      description: z.string().min(3).max(2000),
      priority: z.enum(["low", "medium", "high", "critical"]),
    }),
  },
  async ({ title, description, priority }) => ({
    content: [
      {
        type: "text",
        text: await createTaskEntry({ title, description, priority }),
      },
    ],
  }),
);

// 3. Ghi báo cáo QA
server.registerTool(
  "write_qa_report",
  {
    description: "Ghi báo cáo kiểm thử Castle War",
    inputSchema: z.object({
      summary: z.string().min(1).max(3000),
      result: z.enum(["PASS", "FAIL", "BLOCKED"]),
      details: z.string().max(10000),
    }),
  },
  async ({ summary, result, details }) => ({
    content: [
      {
        type: "text",
        text: await writeQaReport({ summary, result, details }),
      },
    ],
  }),
);

await registerCursorTools(server);

serveStdio(() => server);