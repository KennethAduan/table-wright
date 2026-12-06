"use client";

import { useQueryState } from "nuqs";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { baseParser } from "@/components/demo/demo-base";

function Carrying({ className, children }: { className?: string; children: ReactNode }) {
  const [base] = useQueryState("base", baseParser);
  // The installation page opens the matching base tab from `?base=`.
  return (
    <Link href={`/docs/installation?base=${base}`} className={className}>
      {children}
    </Link>
  );
}

/** A link to the installation guide that carries the base picked on this page (`?base=`). */
export function GuideLink(props: { className?: string; children: ReactNode }) {
  return (
    // nuqs reads the URL on the client, so it needs a Suspense boundary; until then the link has no base.
    <Suspense
      fallback={
        <Link href="/docs/installation" className={props.className}>
          {props.children}
        </Link>
      }
    >
      <Carrying {...props} />
    </Suspense>
  );
}
