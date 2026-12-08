import { nextJsConfig } from "@repo/eslint-config/next-js";
import { shadcnConfig } from "@repo/eslint-config/shadcn";

// The landing page is held to `no-raw-colors` and `no-arbitrary-values` (it has the brand tokens) but not yet to these.
const LANDING_OFF = [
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
      // Arbitrary layout sizes (`h-[34rem]`) are fine in demo frames; colors, type and radii stay on the scale,
      // except these exact values: the heading tracking and hero size, and the tilt transition's properties (motion.tsx).
      "shadcn/no-arbitrary-values": ["error", { allow: ["layout", "tracking-[-0.02em]", "text-[2.5rem]", "leading-[1.04]", "motion-safe:transition-[scale,rotate]"] }],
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
            // The demo table's status and priority badges are one text line high and 14px, like the cell text, with a quiet or "done" tint (tasks-columns.tsx).
            { pattern: "^Badge$", allow: ["layout", "py-0", "text-sm", "text-foreground/70", "bg-primary/10", "text-primary"] },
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
    rules: Object.fromEntries(LANDING_OFF.map((rule) => [rule, "off"])),
  },
];
