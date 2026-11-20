import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3100", channel: "chrome" },
  webServer: process.env.E2E_BASE_URL ? undefined : { command: "npm run dev -- --hostname 127.0.0.1 --port 3100", url: "http://127.0.0.1:3100", env: { NEXT_DIST_DIR: ".next-e2e" }, reuseExistingServer: !process.env.CI, timeout: 120_000 },
});
