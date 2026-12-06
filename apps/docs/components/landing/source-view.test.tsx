import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

// Each test loads a fresh module: the view keeps its one request for the page's life.
const open = async () => {
  const { SourceView } = await import("./source-view");
  render(<SourceView />);
};

it("says it is a minimal example, what the demo adds beyond the command, and links the full demo source", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve("<pre><code>x</code></pre>") }));
  await open();
  expect(screen.getByText(/not this demo's own file/)).toHaveTextContent(/toolbar, the advanced filter and local sample-data helpers/);
  expect(screen.getByRole("link", { name: "Read the full demo source" })).toHaveAttribute("href", "/docs/data-table#the-full-demo");
  expect(screen.getByRole("link", { name: "nuqs adapter" })).toHaveAttribute("href", "/docs/installation#add-the-nuqs-adapter");
  await screen.findByRole("region", { name: "Source of the minimal table" });
});

it("says so, with a way to read the code, when the file does not load", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
  await open();
  expect(await screen.findByRole("status")).toHaveTextContent("The code did not load.");
  expect(screen.getByRole("link", { name: "Read it in the Data Table guide" })).toHaveAttribute("href", "/docs/data-table#your-first-table");
});
