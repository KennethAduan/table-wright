import { parseAsStringLiteral } from "nuqs/server";
import { siteUrl } from "@/lib/shared";

/** The three shadcn bases, in the order the demo's switch shows them. `id` is also the registry path segment. */
export const BASES = [
  { id: "base", label: "Base UI" },
  { id: "radix", label: "Radix" },
  { id: "aria", label: "React Aria" },
] as const;

export type BaseId = (typeof BASES)[number]["id"];

/** The demo's base lives in the URL (`?base=radix`), so a shared view keeps it and the install command can follow it. */
export const baseParser = parseAsStringLiteral(BASES.map((base) => base.id)).withDefault("base");

/**
 * The Data Grid demo's height, shared by every state (waiting, loading, loaded) on every page, so nothing under it
 * moves. Inside the frame the controls take their own height and the grid scrolls in what is left.
 */
export const GRID_FRAME = "h-[36rem] sm:h-[34rem]";

/** The registry command for one base. The same URL shadcn reads; `<base>` is a path segment. */
export const installCommand = (base: BaseId) => `npx shadcn@latest add ${siteUrl}/r/react/${base}/data-table.json`;
