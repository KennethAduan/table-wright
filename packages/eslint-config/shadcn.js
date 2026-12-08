import { plugin } from "@shadcn/lint";

/**
 * Registers `@shadcn/lint` for TS/TSX files. Each workspace passes its own rules and
 * `settings.shadcn`, so the policy stays next to the code it checks.
 *
 * @type {(rules: Record<string, unknown>, settings?: Record<string, unknown>) => import("eslint").Linter.Config}
 */
export const shadcnConfig = (rules, settings = {}) => ({
  files: ["**/*.{ts,tsx}"],
  plugins: { shadcn: plugin },
  settings: { shadcn: settings },
  rules,
});
