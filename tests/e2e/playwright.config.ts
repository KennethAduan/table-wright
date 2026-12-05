import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

// Chromium only for now: Firefox and WebKit are not in the CI matrix yet.
export default defineConfig({
  testMatch: "*.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // The playground is built by turbo (`e2e` depends on `^build`); this only serves it.
  webServer: {
    command: `bun run --cwd ../../apps/playground start --port ${PORT}`,
    url: `http://localhost:${PORT}/base`,
    reuseExistingServer: !process.env.CI,
  },
});
