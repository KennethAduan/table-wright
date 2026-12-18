import { defineConfig, devices } from "@playwright/test";
import { DOCS_PORT } from "./bases";
import { FRAMEWORKS } from "./frameworks";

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
  // The playground and the docs site are built by turbo (`e2e` depends on `^build`); this only serves them.
  webServer: [
    {
      command: `bun run --cwd ../../apps/playground start --port ${PORT}`,
      url: `http://localhost:${PORT}/base`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `bun run --cwd ../../apps/docs start --port ${DOCS_PORT}`,
      url: `http://localhost:${DOCS_PORT}/docs/data-grid`,
      reuseExistingServer: !process.env.CI,
    },
    // The framework fixtures are built by turbo too (`^build`); their `preview` script serves the production build.
    ...FRAMEWORKS.map(({ name, port }) => ({
      command: `bun run --cwd ../frameworks/${name} preview`,
      url: `http://localhost:${port}/`,
      reuseExistingServer: !process.env.CI,
    })),
  ],
});
