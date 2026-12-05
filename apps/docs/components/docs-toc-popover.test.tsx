import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DocsTocPopover } from "./docs-toc-popover";

let items: { active: boolean; original: { title: string } }[] = [];
let pathName: string | undefined;

vi.mock("fumadocs-ui/components/toc", () => ({ useItems: () => items }));
vi.mock("fumadocs-ui/contexts/tree", () => ({ useTreePath: () => (pathName ? [{ name: pathName }] : []) }));
// The real popover is Fumadocs'. All that matters here is the props this component gives its trigger.
vi.mock("fumadocs-ui/layouts/docs/page/slots/toc", () => ({
  TOCPopover: ({ trigger }: { trigger: Record<string, string> }) => <button {...trigger}>trigger</button>,
}));

describe("DocsTocPopover", () => {
  it("names the trigger so it starts with the section shown on it (voice control says what it sees)", () => {
    items = [{ active: true, original: { title: "Overview" } }];
    pathName = "Installation";
    render(<DocsTocPopover />);
    expect(screen.getByRole("button")).toHaveAccessibleName(/^Overview, /);
    expect(screen.getByRole("button", { name: /Installation/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /on this page$/ })).toBeInTheDocument();
  });

  it("falls back to the page name, then to 'On this page', when no section is in view", () => {
    items = [];
    pathName = "Installation";
    const { unmount } = render(<DocsTocPopover />);
    expect(screen.getByRole("button")).toHaveAccessibleName("Installation, on this page");
    unmount();
    pathName = undefined;
    render(<DocsTocPopover />);
    expect(screen.getByRole("button")).toHaveAccessibleName("On this page");
  });
});
