import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Phase 2 client entry; proxy keeps browser same-origin with local server trust boundary. */
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/ws": { target: "ws://127.0.0.1:3001", ws: true },
      "/api": { target: "http://127.0.0.1:3001" },
      "/health": { target: "http://127.0.0.1:3001" },
    },
  },
});