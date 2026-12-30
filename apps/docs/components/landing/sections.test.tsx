import { render, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it, vi } from "vitest";
import { Features } from "./features";
import { GridSection } from "./grid-section";
import { InstallCta } from "./install-cta";
import { Ownership } from "./ownership";
import { Statement } from "./statement";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/demo/grid-demo", () => ({ GridDemo: () => <div>the live grid</div> }));

/** The section template: an h2 named by its region, with the accent eyebrow before it. */
it.each([
  [Features, "A table you can read end to end", "The Data Table"],
  [GridSection, "Need to edit? Use the Data Grid", "The Data Grid"],
  [InstallCta, "One command. Then it is your code.", "Install"],
  [Ownership, "Edit any file. The CLI will not undo it.", undefined],
])("builds %o from the section head: one h2 naming its region", (Section, title, eyebrow) => {
  render(
    <NuqsTestingAdapter>
      <Section />
    </NuqsTestingAdapter>,
  );
  const region = screen.getByRole("region", { name: title });
  expect(within(region).getAllByRole("heading", { level: 2 })).toHaveLength(1);
  if (eyebrow) expect(within(region).getByText(eyebrow)).toHaveClass("text-brand");
});

it("states the problem after the hero in one sentence, with the key phrase in full foreground and no numbers", () => {
  render(<Statement />);
  const region = screen.getByRole("region", { name: "What Tablewright solves" });
  expect(within(region).queryByRole("heading")).not.toBeInTheDocument();
  expect(within(region).getByText("Tablewright is a native table you copy in and own.")).toHaveClass("text-foreground");
  expect(region.textContent).not.toMatch(/\d/);
  expect(region.textContent).not.toMatch(/often|always|never|Library tables/i);
});

const docs = path.join(process.cwd(), "content/docs");
const slug = (heading: string) => heading.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");

it("links the ownership section only to docs pages and headings that exist, and says how to run the CLI", () => {
  render(<Ownership />);
  const region = screen.getByRole("region", { name: "Edit any file. The CLI will not undo it." });
  expect(within(region).getByText("You own every line")).toBeInTheDocument();
  expect(within(region).getAllByRole("listitem")).toHaveLength(4);
  expect(region.textContent).toMatch(/Run the CLI with npx tablewright/);
  expect(region.textContent).toMatch(/shadcn add have no stamp/);
  const internal = within(region).getAllByRole("link").map((a) => a.getAttribute("href")!).filter((h) => h.startsWith("/docs"));
  expect(internal.length).toBeGreaterThanOrEqual(3);
  for (const href of internal) {
    const [route, hash] = href.split("#");
    const file = [`${route!.replace("/docs", docs)}.mdx`, path.join(route!.replace("/docs", docs), "index.mdx")].find(existsSync);
    expect(file, href).toBeDefined();
    if (hash) {
      const headings = [...readFileSync(file!, "utf8").matchAll(/^#{2,4} (.+)$/gm)].map((m) => slug(m[1]!.replace(/`/g, "")));
      expect(headings, href).toContain(hash);
    }
  }
});

it("links the install steps to real headings of the install guide", () => {
  render(
    <NuqsTestingAdapter>
      <InstallCta />
    </NuqsTestingAdapter>,
  );
  const guide = readFileSync(path.join(docs, "installation/index.mdx"), "utf8");
  const headings = [...guide.matchAll(/^#{2,4} (.+)$/gm)].map((m) => slug(m[1]!.replace(/`/g, "")));
  for (const label of ["Find your base", "Check your alias", "The adapter step"]) {
    const hash = screen.getByRole("link", { name: label }).getAttribute("href")!.split("#")[1]!;
    expect(headings).toContain(hash);
  }
});

it("qualifies the stamp as the CLI's, hides the decorative tape, and links with a 44px target until md and a brand focus outline", () => {
  render(<Ownership />);
  const region = screen.getByRole("region", { name: "Edit any file. The CLI will not undo it." });
  expect(region.textContent).not.toMatch(/Every file/);
  expect(within(region).getByText("Files the CLI copies carry a stamp")).toBeInTheDocument();
  expect(within(region).getByText("You own every line")).toHaveAttribute("aria-hidden", "true");
  for (const link of within(region).getAllByRole("link", { name: /CLI does|edits are detected|Updating|registry test/ })) {
    expect(link).toHaveClass("min-h-11", "md:min-h-8", "focus-visible:outline-brand");
    expect(link.className).not.toMatch(/\bsm:min-h/);
  }
});

const css = readFileSync(path.join(process.cwd(), "app/global.css"), "utf8");

it("gives the paper its own selection pair and border token, and scales a revealing tile only from md", () => {
  expect(css).toMatch(/\.tw-paper ::selection\s*{[^}]*var\(--brand-solid\)[^}]*var\(--brand-solid-foreground\)/);
  expect(css).toMatch(/\.tw-paper,\s*#nd-nav\[data-paper\]\s*{[^}]*--color-fd-border: var\(--border\)/);
  const start = css.indexOf('[data-reveal="tile"]:not([data-revealed]) {');
  expect(css.slice(start, css.indexOf("}", start))).not.toContain("scale(");
  expect(css).toMatch(/@media \(min-width: 768px\)\s*{\s*html\.tw-motion \[data-reveal="tile"\]:not\(\[data-revealed\]\)\s*{[^}]*scale\(0\.98\)/);
});

it("keeps the glass pill readable: a mostly opaque fill with a no-blur fallback, full-foreground links, a foreground focus ring, no color fades, and heading anchors clear of it", () => {
  expect(css).toMatch(/#nd-home-layout > #nd-nav > nav\s*{[^}]*background-color: color-mix\(in oklab, var\(--color-fd-background\) 88%/);
  expect(css).toMatch(/@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\)\s*{[^}]*background-color: var\(--color-fd-background\)/);
  expect(css).toMatch(/#nd-home-layout > #nd-nav > nav a\s*{[^}]*color: var\(--color-fd-foreground\)/);
  expect(css).toMatch(/#nd-home-layout > #nd-nav\s*{[^}]*--color-fd-ring: var\(--color-fd-foreground\)/);
  expect(css).toMatch(/#nd-home-layout > #nd-nav \*\s*{\s*transition: none/);
  expect(css).toMatch(/#nd-home-layout \[id\$="-title"\]\s*{\s*scroll-margin-top: calc\(4\.25rem \+ 2px \+ 14px/);
});
