import { config } from "@repo/eslint-config/react-internal";

export default [
  ...config,
  { files: ["**/*.test.{ts,tsx}"], rules: { "@typescript-eslint/no-explicit-any": "off" } },
];
