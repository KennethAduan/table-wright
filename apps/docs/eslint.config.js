import { nextJsConfig } from "@repo/eslint-config/next-js";
import { shadcnConfig } from "@repo/eslint-config/shadcn";

const SHADCN_RULES = [
  "no-raw-colors",
  "no-arbitrary-values",
  "no-inline-styles",
  "no-unknown-classes",
  "require-static-classes",
  "no-restyle",
].map((name) => `shadcn/${name}`);

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...nextJsConfig,
  shadcnConfig(
    {
      "shadcn/no-raw-colors": "error",
      // Arbitrary layout sizes (`h-[34rem]`) are fine in demo frames; colors, type and radii stay on the scale.
      "shadcn/no-arbitrary-values": ["error", { allow: ["layout"] }],
      "shadcn/no-inline-styles": "error",
      // `not-prose` is a marker the Fumadocs prose styles read; Tailwind generates no CSS for it.
      "shadcn/no-unknown-classes": ["error", { allow: ["not-prose"] }],
      "shadcn/require-static-classes": "error",
      "shadcn/no-restyle": [
        "error",
        {
          allow: ["layout"],
          contracts: [
            // Demo frames show a skeleton as a rounded card.
            { pattern: "^Skeleton$", allow: ["layout", "rounded-xl"] },
            // The demo table's status and priority badges are one text line high and 14px, like the cell text.
            { pattern: "^Badge$", allow: ["layout", "py-0", "text-sm"] },
          ],
        },
      ],
    },
    {
      ui: "@repo/ui-base/components",
      // `--color-fd-*` tokens come from the Fumadocs stylesheet that global.css imports.
      themeImports: "^fumadocs-ui/",
    },
  ),
  {
    // The landing page is reviewed separately, so it is not held to these rules yet.
    files: ["components/landing/**"],
    rules: Object.fromEntries(SHADCN_RULES.map((rule) => [rule, "off"])),
  },
];
