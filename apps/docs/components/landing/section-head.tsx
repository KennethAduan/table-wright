import type { ReactNode } from "react";

/** Shared heading block: a numbered mono label, the h2, and one sentence. */
export function SectionHead({
  id,
  index,
  label,
  title,
  children,
}: {
  id: string;
  index: string;
  label: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-10 max-w-2xl">
      <p className="mb-3 flex items-center gap-2 font-mono text-xs text-muted-foreground">
        <span aria-hidden className="size-2 bg-brand" />
        <span aria-hidden>{index}</span>
        {label}
      </p>
      <h2 id={id} className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      {children && <p className="mt-4 text-base text-pretty text-muted-foreground sm:text-lg">{children}</p>}
    </header>
  );
}
