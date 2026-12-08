import { config } from "@repo/eslint-config/react-internal";
import { shadcnConfig } from "@repo/eslint-config/shadcn";

// `@shadcn/lint` enforces the AGENTS.md "UI design" rules. These files are copied into users' projects,
// so a rule is relaxed only for a class we really use, never for a whole category.

// no-restyle: a component takes only the classes listed here, written out in full (variant prefix included) so that
// `hover:ring-0` or an unconditional `bg-primary` is not allowed because `focus-visible:ring-0` or the selected-row tint is.
// Nothing is allowed globally: a class that no contract names is an error.
const cell = ["bg-background", "dark:bg-background", "border-0", "focus-visible:ring-0", "h-full", "px-2", "rounded-none", "shadow-none", "text-sm"];
const noRestyle = {
  allow: [],
  contracts: [
    // Toolbar and header buttons: spacing that cancels the header padding, 44px touch targets on phones, a muted/foreground label and the dashed "add filter" outline.
    {
      pattern: "^Button$",
      allow: ["-ml-2", "-mr-2", "border-dashed", "max-sm:min-h-11", "max-sm:min-w-11", "ml-auto", "text-foreground", "text-muted-foreground"],
    },
    // Select checkbox: a 15px touch target beyond the box on phones.
    { pattern: "^Checkbox$", allow: ["max-sm:after:-inset-x-[15px]", "max-sm:after:-inset-y-[15px]"] },
    { pattern: "^CommandItem$", allow: ["justify-center"] },
    // Radix copies set the destructive look with classes: a legacy shadcn context menu (new-york, default) has no `variant` prop.
    {
      pattern: "^ContextMenuItem$",
      allow: ["text-destructive", "focus:text-destructive", "focus:bg-destructive/10", "dark:focus:bg-destructive/20", "*:[svg]:text-destructive"],
    },
    { pattern: "^ContextMenuTrigger$", allow: ["contents"] },
    // Phone-size touch targets for the buttons in a drawer.
    { pattern: "^DrawerFooter$", allow: ["[&_button]:min-h-11", "[&_button]:min-w-11"] },
    // Data Grid cell editor: a bare input that fills the cell, with no border, radius or shadow, and a destructive ring when invalid.
    { pattern: "^Input$", allow: [...cell, "aria-invalid:ring-2", "aria-invalid:ring-destructive", "aria-invalid:ring-inset"] },
    { pattern: "^InputGroup$", allow: ["h-8", "lg:w-64", "max-sm:h-11", "w-40"] },
    // Filter popovers hold a Command list that supplies its own padding.
    { pattern: "^(Popover|PopoverContent)$", allow: ["max-w-[calc(100vw-2rem)]", "p-0", "w-56", "w-[46rem]", "w-auto"] },
    { pattern: "^Select$", allow: ["h-full", "w-36", "w-40", "w-full"] },
    { pattern: "^SelectTrigger$", allow: [...cell, "data-[size=default]:h-full", "w-36", "w-40", "w-full"] },
    { pattern: "^Skeleton$", allow: ["h-4", "h-5", "min-w-16", "w-16", "w-full"] },
    // Table density: tighter cells, roomier on small screens.
    { pattern: "^TableCell$", allow: ["h-32", "max-sm:py-3", "py-1.5", "text-center"] },
    // Sortable header colour, 36px (44px on phones) height.
    {
      pattern: "^TableHead$",
      allow: ["aria-[sort=ascending]:text-foreground", "aria-[sort=descending]:text-foreground", "h-9", "max-sm:h-11", "text-muted-foreground"],
    },
    // The selected-row tint (spec §10 tokens).
    { pattern: "^TableRow$", allow: ["data-[state=selected]:bg-primary/5"] },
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
    {
      // No components.json here (it would change what `shadcn add` does in this package). The theme comes from lint-theme.css, found in this folder; every base is named.
      ui: ["@repo/ui-base/components", "@repo/ui-radix/components", "@repo/ui-aria/components"],
    },
  ),
  {
    // The virtualizer sizes and places every row and cell from measured values, so these properties
    // cannot be classes. Nothing else may be inline here.
    // shortcut: the rule checks property names, not values, so any `transform` value passes; review it by hand until the rule can check values.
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
