import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { FeatureCell, Reveal } from "./motion";

/** The gap every section ends with, so the next one needs none above it. */
export const sectionClass = "mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-24";

/** The head every section shares: an accent eyebrow, a big tight h2, a lede whose `<strong>` words carry the sentence. `children` is the section's action. */
export function SectionHead({
  id,
  eyebrow,
  title,
  lede,
  children,
}: {
  id: string;
  eyebrow?: string;
  title: ReactNode;
  lede: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Reveal as="header" className="mx-auto mb-10 max-w-3xl text-center md:mb-14">
      {eyebrow && <p className="mb-2 text-base font-semibold text-brand sm:text-lg">{eyebrow}</p>}
      <h2 id={id} className="text-4xl font-bold tracking-[-0.02em] text-balance sm:text-5xl lg:text-6xl">
        {title}
      </h2>
      <p className="mx-auto mt-5 max-w-2xl text-lg font-semibold text-pretty text-muted-foreground sm:text-xl">{lede}</p>
      {children}
    </Reveal>
  );
}

/** A lede word that carries the hierarchy: full foreground inside the muted sentence. */
export function Em({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-foreground">{children}</strong>;
}

export type Point = {
  icon: LucideIcon;
  title: string;
  body: ReactNode;
  link?: { href: string; label: string };
};

const columns = { 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" } as const;

/** The points grid: one ruled block of cells, each an accent icon, a short title, one sentence and at most one link. */
export function Points({ items, cols = 3, className = "" }: { items: Point[]; cols?: 3 | 4; className?: string }) {
  return (
    <ul className={`grid gap-px overflow-hidden rounded-2xl border bg-border ${columns[cols]} ${className}`.trim()}>
      {items.map(({ icon: Icon, title, body, link }, i) => (
        <li key={title} className="bg-background p-6 transition-colors hover:bg-card sm:p-8">
          {/* The cell keeps its fill (the 1px lines are the grid's own background); its content fades in. */}
          <FeatureCell delay={(i % cols) * 0.07} icon={<Icon className="size-5 shrink-0 text-brand" aria-hidden />} title={title}>
            {body}
            {link && (
              <Link
                href={link.href}
                className="mt-1 flex min-h-11 w-fit items-center text-sm text-foreground underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand md:min-h-8"
              >
                {link.label}
              </Link>
            )}
          </FeatureCell>
        </li>
      ))}
    </ul>
  );
}
