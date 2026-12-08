import { config } from "@repo/eslint-config/react-internal";
import { shadcnConfig } from "@repo/eslint-config/shadcn";

// `@shadcn/lint` enforces the AGENTS.md "UI design" rules. These files are copied into users' projects,
// so a rule is relaxed only for a class we really use, never for a whole category.

// no-restyle: layout classes pass everywhere. A component below also accepts the classes we pass to
// it on purpose; `layout` is repeated because a contract replaces `allow` instead of extending it.
const noRestyle = {
  allow: ["layout"],
  contracts: [
    // Toolbar and header buttons: a muted/foreground label colour and the dashed "add filter" outline.
    {
      pattern: "^Button$",
      allow: [
        "layout",
        "text-foreground",
        "text-muted-foreground",
        "border-dashed",
      ],
    },
    // Filter popovers hold a Command list that supplies its own padding.
    { pattern: "^(Popover|PopoverContent)$", allow: ["layout", "p-0"] },
    // Table density: tighter cells, roomier on small screens.
    { pattern: "^TableCell$", allow: ["layout", "py-1.5", "py-3"] },
    // Sortable header colour and the selected-row tint (spec §10 tokens).
    {
      pattern: "^TableHead$",
      allow: ["layout", "text-foreground", "text-muted-foreground"],
    },
    { pattern: "^TableRow$", allow: ["layout", "bg-primary"] },
    // Radix copies set the destructive look with classes: a legacy shadcn context menu (new-york, default) has no `variant` prop.
    {
      pattern: "^ContextMenuItem$",
      allow: ["layout", "text-destructive", "bg-destructive"],
    },
    // Data Grid cell editors: a bare Input / SelectTrigger that fills the cell, with no border, radius or shadow.
    {
      pattern: "^(Input|SelectTrigger)$",
      allow: [
        "layout",
        "rounded-none",
        "border-0",
        "shadow-none",
        "px-2",
        "text-sm",
        "bg-background",
        "ring-0",
        "ring-2",
        "ring-inset",
        "ring-destructive",
      ],
    },
  ],
};

// no-arbitrary-values: fixed sizes with no scale step we can rely on, because users may change `--spacing`.
const noArbitraryValues = {
  allow: [
    "h-[32rem]", // Data Grid default viewport height
    "w-[46rem]", // advanced filter popover width
    "max-w-[calc(100vw-2rem)]", // advanced filter popover never overflows a phone
    "max-h-[inherit]", // aria menu fills the popover's own max height; Tailwind has no `max-h-inherit`
    "-inset-x-[15px]", // select checkbox touch target, 15px beyond the box on phones
    "-inset-y-[15px]",
  ],
};

export default [
  ...config,
  shadcnConfig(
    {
      "shadcn/no-raw-colors": "error",
      "shadcn/no-arbitrary-values": ["error", noArbitraryValues],
      "shadcn/no-inline-styles": "error",
      "shadcn/no-unknown-classes": "error",
      "shadcn/require-static-classes": "error",
      "shadcn/no-restyle": ["error", noRestyle],
    },
    // components.json covers the base UI package; the Radix and React Aria copies are named here.
    { ui: ["@repo/ui-radix/components", "@repo/ui-aria/components"] },
  ),
  {
    // The virtualizer sizes and places every row and cell from measured values, so these properties
    // cannot be classes. Nothing else may be inline here.
    files: ["src/data-grid/data-grid-view.tsx"],
    rules: {
      "shadcn/no-inline-styles": [
        "error",
        { allow: ["left", "top", "width", "height", "transform"] },
      ],
    },
  },
  {
    files: ["**/*.test.{ts,tsx}"],
    rules: { "@typescript-eslint/no-explicit-any": "off" },
  },
];
