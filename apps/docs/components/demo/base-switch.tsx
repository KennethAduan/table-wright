"use client";

import { useQueryState } from "nuqs";
import { useId } from "react";
import { BASES, baseParser } from "./demo-base";

/**
 * The one control for the primitive base. It writes `?base=`, so the demo, the install command and the
 * guide link all follow it. `label` is shown; without it the group is named for screen readers only.
 */
export function BaseSwitch({ label }: { label?: string }) {
  const [base, setBase] = useQueryState("base", baseParser);
  const name = useId();
  const labelId = `${name}-label`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span id={labelId} className={label ? "text-sm font-medium" : "sr-only"}>
        {label ?? "Primitive base"}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="inline-flex rounded-lg bg-muted p-0.5">
        {BASES.map(({ id, label: text }) => (
          <label
            key={id}
            className="relative flex cursor-pointer items-center rounded-md px-3 py-1.5 text-sm font-medium text-foreground/75 transition-colors hover:text-foreground has-[:checked]:bg-background has-[:checked]:text-foreground has-[:checked]:shadow-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-foreground max-sm:min-h-11"
          >
            <input
              type="radio"
              name={name}
              value={id}
              checked={base === id}
              onChange={() => setBase(id)}
              className="peer sr-only"
            />
            {text}
          </label>
        ))}
      </div>
    </div>
  );
}
