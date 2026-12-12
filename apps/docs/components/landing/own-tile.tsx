"use client";

import { useQueryState } from "nuqs";
import type { ReactNode } from "react";
import { BASES, baseParser, type BaseId } from "@/components/demo/demo-base";
import type { InstalledTree } from "./landing-source";

/** The files as `shadcn add` writes them, grouped by folder. The first line of a group is the folder. */
function group(files: InstalledTree) {
  const folders = new Map<string, string[]>();
  for (const target of files) {
    const slash = target.lastIndexOf("/");
    const dir = target.slice(0, slash + 1);
    folders.set(dir, [...(folders.get(dir) ?? []), target.slice(slash + 1)]);
  }
  // The core first: it is what the UI is built on.
  return [...folders.entries()].sort(([a], [b]) => b.localeCompare(a));
}

/** The files the install command copies for the base on the demo, and the stamp each one carries. */
export function OwnTile({ trees, stamped }: { trees: Record<BaseId, InstalledTree>; stamped: ReactNode }) {
  const [base] = useQueryState("base", baseParser);
  return <OwnTileView base={base} trees={trees} stamped={stamped} />;
}

/** The tile for a base; also the Suspense fallback (default base), so the tile keeps its height. */
export function OwnTileView({ base, trees, stamped }: { base: BaseId; trees: Record<BaseId, InstalledTree>; stamped: ReactNode }) {
  const label = BASES.find((b) => b.id === base)?.label;
  const files = trees[base];
  return (
    <>
      <h3 className="text-xl font-bold tracking-tight text-balance">You own the code.</h3>
      <p className="mt-2 text-base text-pretty text-muted-foreground">
        {files.length > 0 ? (
          <>
            One command copies these <strong className="font-semibold text-foreground">{files.length} files</strong> for{" "}
            {label} into your repo, with the default aliases. Edit or delete any of them.
          </>
        ) : (
          "One command copies the source into your repo. Run bun run registry:build to list the files here."
        )}
      </p>
      <div role="region" tabIndex={0} aria-label={`Files installed for ${label}`} className="mt-4 max-h-72 overflow-auto rounded-lg bg-muted/60 p-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
        {group(files).map(([dir, names]) => (
          <div key={dir} className="mb-3 last:mb-0">
            <p className="font-medium">{dir}</p>
            <p className="mt-1 ps-3 leading-relaxed break-words text-muted-foreground">{names.join("  ")}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        A file installed with the Tablewright CLI starts with a stamp, so <code className="font-mono">tablewright diff</code> can tell your edits from ours. A core file as the CLI writes it:
      </p>
      <div className="tw-source mt-2 overflow-x-auto rounded-lg bg-muted/60 p-3 text-sm [&_pre]:!bg-transparent [&_pre]:whitespace-pre-wrap [&_pre]:break-words [&_code]:text-sm" tabIndex={0} role="region" aria-label="A core file as the CLI installs it">
        {stamped}
      </div>
    </>
  );
}
