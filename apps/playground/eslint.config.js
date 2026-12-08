import { nextJsConfig } from "@repo/eslint-config/next-js";
import { shadcnConfig } from "@repo/eslint-config/shadcn";

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...nextJsConfig,
  shadcnConfig(
    {
      "shadcn/no-raw-colors": "error",
      // Arbitrary layout sizes (`h-[70vh]`) are fine for demo frames; colors, type and radii stay on the scale.
      "shadcn/no-arbitrary-values": ["error", { allow: ["layout"] }],
      "shadcn/no-inline-styles": "error",
      "shadcn/no-unknown-classes": "error",
      "shadcn/require-static-classes": "error",
      "shadcn/no-restyle": [
        "error",
        {
          allow: ["layout"],
          contracts: [
            // The destructive action in the bulk-action bar is an outline button with a red label.
            { pattern: "^Button$", allow: ["layout", "text-destructive"] },
            // The table's status and priority badges are one text line high and 14px, like the cell text, with a quiet or "done" tint.
            { pattern: "^Badge$", allow: ["layout", "py-0", "text-sm", "text-foreground/70", "bg-primary/10", "text-primary"] },
          ],
        },
      ],
    },
    // components.json covers the base UI package; the Radix and React Aria copies are named here.
    { ui: ["@repo/ui-radix/components", "@repo/ui-aria/components"] },
  ),
];
