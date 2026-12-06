import { defineConfig, devices } from "@playwright/test";

const PORT = 3102;

// One worker, one page: parallel runs would share the CPU and skew every number.
export default defineConfig({
  testMatch: "*.bench.ts",
  workers: 1,
  timeout: 120_000,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Never reuse a server: a stale build would be measured as if it were the current code.
  webServer: {
    command: `bun run --cwd ../apps/playground start --port ${PORT}`,
    url: `http://localhost:${PORT}/base/grid`,
    reuseExistingServer: false,
  },
});
