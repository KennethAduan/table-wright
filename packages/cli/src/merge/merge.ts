import { diff3Merge, type MergeRegion } from "node-diff3";

export interface Merged {
  text: string;
  /** How many regions both sides changed differently: each one is wrapped in conflict markers. */
  conflicts: number;
}

/**
 * Three-way merge by lines. `base` is the file as Tablewright wrote it, `yours` the file as it is now and
 * `upstream` the new registry version. A change on one side is taken; the same change on both sides is taken
 * once; different changes on the same lines become `<<<<<<< yours` / `=======` / `>>>>>>> upstream` blocks.
 * Without a `base` the whole file is one conflict: nothing can be told apart.
 * All three are LF text (`normalizeText`).
 */
export function merge3(yours: string, base: string | undefined, upstream: string): Merged {
  if (yours === upstream) return { text: yours, conflicts: 0 };
  const lines = (text: string) => text.split("\n");
  const regions: MergeRegion<string>[] =
    base === undefined
      ? [{ conflict: { a: lines(yours), b: lines(upstream), o: [], aIndex: 0, bIndex: 0, oIndex: 0 } }]
      : diff3Merge(lines(yours), lines(base), lines(upstream), { excludeFalseConflicts: true });
  let conflicts = 0;
  const out: string[] = [];
  for (const region of regions) {
    if (region.conflict) {
      conflicts++;
      out.push("<<<<<<< yours", ...region.conflict.a, "=======", ...region.conflict.b, ">>>>>>> upstream");
    } else out.push(...region.ok);
  }
  return { text: out.join("\n"), conflicts };
}
