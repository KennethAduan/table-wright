import { render, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { expect, it, vi } from "vitest";
import { CopyCommand } from "./copy-command";
import { InstallCta } from "./install-cta";
import { UrlBar } from "./url-bar";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useSearchParams: () => new URLSearchParams("sort=title.asc") }));

// jsdom computes no CSS, so these pin the token pair that carries the contrast: the filled CTA is always the brand
// fill with its own foreground (8:1 dark, 6:1 light), never a fixed white or black.
it("fills the closing CTA with the brand pair and keeps the GitHub link on page tokens", () => {
  render(
    <NuqsTestingAdapter>
      <InstallCta />
    </NuqsTestingAdapter>,
  );
  expect(screen.getByRole("link", { name: /Installation guide/ })).toHaveClass("bg-brand-solid", "text-brand-solid-foreground");
  expect(screen.getByRole("link", { name: /View on GitHub/ }).className).not.toMatch(/text-(white|black)|bg-(white|black)/);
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
