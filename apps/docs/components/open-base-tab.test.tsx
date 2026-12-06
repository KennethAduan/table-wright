import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Tab, Tabs } from "fumadocs-ui/components/tabs";
import { OpenBaseTab } from "./open-base-tab";

/** The same Tabs as the installation page: one group "base", persisted, three commands. */
function InstallTabs() {
  return (
    <>
      <OpenBaseTab />
      <Tabs groupId="base" persist items={["Base UI", "Radix", "React Aria"]}>
        <Tab value="Base UI">npx shadcn add base-command</Tab>
        <Tab value="Radix">npx shadcn add radix-command</Tab>
        <Tab value="React Aria">npx shadcn add aria-command</Tab>
      </Tabs>
    </>
  );
}

const visible = () => screen.getAllByRole("tabpanel").filter((panel) => !panel.hidden && !panel.hasAttribute("hidden"));

describe("OpenBaseTab", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("opens the React Aria command for /docs/installation?base=aria", () => {
    window.history.replaceState(null, "", "/docs/installation?base=aria");
    render(<InstallTabs />);
    expect(screen.getByRole("tab", { name: "React Aria" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("npx shadcn add aria-command")).toBeVisible();
  });

  it("opens Radix for ?base=radix, over a saved Base UI choice", () => {
    localStorage.setItem("base", "base-ui");
    window.history.replaceState(null, "", "/docs/installation?base=radix");
    render(<InstallTabs />);
    expect(screen.getByRole("tab", { name: "Radix" })).toHaveAttribute("aria-selected", "true");
  });

  it("keeps the saved choice when there is no ?base=, and ignores an unknown one", () => {
    localStorage.setItem("base", "radix");
    window.history.replaceState(null, "", "/docs/installation?base=nope");
    render(<InstallTabs />);
    expect(screen.getByRole("tab", { name: "Radix" })).toHaveAttribute("aria-selected", "true");
    expect(visible()).toHaveLength(1);
  });

  it("is on the installation page, before the base Tabs it controls, with the items it maps", async () => {
    const mdx = await readFile(join(__dirname, "../content/docs/installation/index.mdx"), "utf8");
    expect(mdx.indexOf("<OpenBaseTab />")).toBeGreaterThan(-1);
    expect(mdx.indexOf("<OpenBaseTab />")).toBeLessThan(mdx.indexOf("<Tabs groupId=\"base\""));
    expect(mdx).toContain('<Tabs groupId="base" persist items={["Base UI", "Radix", "React Aria"]}>');
  });
});
