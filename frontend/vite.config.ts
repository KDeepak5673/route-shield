import { defineConfig, loadEnv } from "vite";
import { apiBase } from "./src/services/apiBase.ts";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ command, mode }) => {
  if (command === "build") {
    const env = loadEnv(mode, process.cwd(), "VITE_");
    apiBase(env.VITE_API_BASE_URL, process.env.VERCEL === "1");
  }
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
    },
  };
});