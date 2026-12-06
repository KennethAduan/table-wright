import { render, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { expect, it, vi } from "vitest";
import { CopyCommand } from "./copy-command";
import { InstallCta } from "./install-cta";
import { UrlBar } from "./url-bar";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useSearchParams: () => new URLSearchParams("sort=title.asc") }));

// jsdom computes no CSS, so these pin the classes that carry the contrast: Tailwind's `dark:` variants of the
// shadcn outline button would otherwise turn the GitHub text light on the orange plate on hover.
it("keeps ink text and an ink hover wash on the orange plate in dark theme", () => {
  render(
    <NuqsTestingAdapter>
      <InstallCta />
    </NuqsTestingAdapter>,
  );
  const github = screen.getByRole("link", { name: /View on GitHub/ });
  for (const c of ["text-field-ink", "hover:text-field-ink", "dark:hover:bg-field-ink/10", "dark:bg-transparent", "dark:border-field-ink"]) {
    expect(github).toHaveClass(c);
  }
  expect(github.className).not.toContain("dark:hover:bg-input");
});

it("gives the scrollable command a solid focus ring, not a 50% one", () => {
  render(<CopyCommand command="npx shadcn@latest add x" />);
  const field = screen.getByText("npx shadcn@latest add x");
  expect(field).toHaveClass("focus-visible:ring-2", "focus-visible:ring-foreground");
  expect(field.className).not.toContain("ring-ring/50");
});

it("gives the scrollable address a solid focus ring, not a 50% one", () => {
  render(<UrlBar />);
  const field = screen.getByText("/").closest("[tabindex='0']")!;
  expect(field).toHaveClass("focus-visible:ring-2", "focus-visible:ring-foreground");
  expect(field.className).not.toContain("ring-ring/50");
});
