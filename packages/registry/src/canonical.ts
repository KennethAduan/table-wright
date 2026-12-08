/** The three shadcn bases Tablewright supports. */
export const BASES = ["base", "radix", "aria"] as const;
export type Base = (typeof BASES)[number];

/** The public docs site. Fixed, unlike the registry URL: a registry mirror (`TABLEWRIGHT_REGISTRY_URL`) may not serve the docs. */
export const SITE_URL = "https://table-wright.vercel.app";

/**
 * Where the registry is served once the docs site is deployed: the one place the URL lives. Set `TABLEWRIGHT_REGISTRY_URL`
 * when you run the registry build and the CLI build (the CLI bakes it in). The registry build writes it into item dependencies
 * and the CLI uses it as its default registry and to read those dependencies back.
 */
export const CANONICAL_REGISTRY_URL = (process.env.TABLEWRIGHT_REGISTRY_URL || `${SITE_URL}/r`).replace(/\/+$/, "");

/**
 * The shadcn-style names the registry output uses. The CLI replaces them with the user's own aliases;
 * `shadcn add <url>` users get these defaults.
 */
export const UI_ALIAS = "@/components/ui";
export const UTILS_ALIAS = "@/lib/utils";
export const CORE_ALIAS = "@/lib/tablewright";

/**
 * Default install locations (spec §22) as shadcn `target`s. `@lib/` and `@components/` are shadcn's target
 * placeholders: shadcn puts the file under the user's own `aliases.lib` / `aliases.components` folder, so
 * the files land where the `@/lib/...` imports (rewritten to the same aliases) point.
 */
export const TARGET_CORE = "@lib/tablewright";
export const TARGET_COMPONENTS = "@components/tablewright";
