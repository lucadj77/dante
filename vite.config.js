import { defineConfig } from "vite";
import { configDefaults } from "vitest/config";
import { sveltekit } from "@sveltejs/kit/vite";
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: [sveltekit()],

  // The interface tests in e2e/ run with Playwright (npm run test:e2e), not with Vitest.
  test: {
    exclude: [...configDefaults.exclude, "e2e/**"],
  },

  // macOS 10.15 (Catalina) stops at Safari 15.6, whose WebKit draws the Mac window:
  // newer syntax is rewritten for it. Windows (WebView2) and Linux are newer anyway.
  build: {
    target: ["safari15", "chrome111", "edge111", "firefox114"],
  },

  // What is loaded only when a page asks for it, such as the export. Found late, it would make
  // the development server reload the window, and the open novel would close.
  optimizeDeps: {
    include: ["docx", "fflate", "mermaid", "yaml", "@tauri-apps/plugin-fs", "@tauri-apps/plugin-dialog", "@tauri-apps/plugin-opener", "@tauri-apps/plugin-process", "@tauri-apps/plugin-updater", "@tauri-apps/api/app", "@tauri-apps/api/core", "@tauri-apps/api/event", "@tauri-apps/api/path", "@tauri-apps/api/window"],
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || "127.0.0.1",
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    // The help window reads the guide and its images from docs/.
    fs: { allow: ["docs"] },
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
