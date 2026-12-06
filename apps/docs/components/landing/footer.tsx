import { Table2 } from "lucide-react";
import Link from "next/link";
import { githubUrl } from "@/lib/shared";

type FooterLink = { label: string; href: string; external?: boolean };

// Every link is a page that exists today. Planned work is not linked.
const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Docs",
    links: [
      { label: "Introduction", href: "/docs" },
      { label: "Data Table", href: "/docs/data-table" },
      { label: "Primitive bases", href: "/docs/primitive-bases" },
    ],
  },
  {
    title: "Install",
    links: [
      { label: "Installation", href: "/docs/installation" },
      { label: "CLI", href: "/docs/installation/cli" },
      { label: "Registry", href: "/docs/installation/registry" },
    ],
  },
  {
    title: "Project",
    links: [
      { label: "GitHub", href: githubUrl, external: true },
      { label: "Issues", href: `${githubUrl}/issues`, external: true },
      { label: "MIT License", href: `${githubUrl}/blob/main/LICENSE`, external: true },
    ],
  },
];

const link = "inline-flex items-center py-1.5 text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline max-sm:min-h-11 max-sm:min-w-11";

export function Footer() {
  return (
    <footer className="mt-auto border-t">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <p className="inline-flex items-center gap-2 font-semibold tracking-tight">
            <Table2 className="size-5" aria-hidden />
            Tablewright
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Data tables you copy into your project and own. Pre-release: APIs can still change.
          </p>
        </div>
        {COLUMNS.map(({ title, links }) => (
          <nav key={title} aria-label={title}>
            <h2 className="text-sm font-semibold">{title}</h2>
            <ul className="mt-3 flex flex-col">
              {links.map(({ label, href, external }) => (
                <li key={href}>
                  {external ? (
                    <a href={href} className={link}>
                      {label}
                    </a>
                  ) : (
                    <Link href={href} className={link}>
                      {label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-5 text-sm text-muted-foreground sm:px-6">
          Released under the MIT License. Data Grid and other frameworks are planned, not built.
        </p>
      </div>
    </footer>
  );
}
