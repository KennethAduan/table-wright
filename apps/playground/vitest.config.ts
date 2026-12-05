import { defineConfig } from "vitest/config";

export default defineConfig({
  // Next.js needs `jsx: preserve` in tsconfig; the tests compile JSX themselves.
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
  },
});
