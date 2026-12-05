import { config as baseConfig } from "./base.js";

// Spec §2 rule 3: core is framework-free. DOM code may only live in a `dom/` folder.
const FORBIDDEN = ["react", "react-dom", "next", "nuqs", "vue", "svelte", "@tanstack/*"];

/**
 * ESLint configuration for `packages/core`.
 *
 * @type {import("eslint").Linter.Config[]}
 * */
export const coreConfig = [
  ...baseConfig,
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: FORBIDDEN.flatMap((name) => [
            {
              group: [name, `${name}/*`],
              message: `packages/core must not import "${name}" (spec §2 rule 3).`,
            },
          ]),
        },
      ],
      "no-restricted-globals": [
        "error",
        ...["window", "document", "navigator", "localStorage", "sessionStorage"].map((name) => ({
          name,
          message: "DOM globals are only allowed in a core `dom/` folder (spec §2 rule 3).",
        })),
      ],
    },
  },
  { files: ["**/dom/**"], rules: { "no-restricted-globals": "off" } },
  { files: ["**/*.test.ts"], rules: { "@typescript-eslint/no-explicit-any": "off" } },
];
