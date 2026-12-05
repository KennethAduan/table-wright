import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { exclude: ["**/node_modules/**", "src/e2e/**"], testTimeout: 60_000 },
});
