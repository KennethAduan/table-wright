import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { CopyCommand } from "./copy-command";
import { GuideLink } from "./guide-link";
import { Hero } from "./hero";
import { InstallCommand } from "./install-command";
import { Presets } from "./presets";
import { UrlBar } from "./url-bar";
import { BaseSwitch } from "@/components/demo/base-switch";
import { DemoFrame } from "./demo-frame";
import { LiveChecks } from "./live-checks";

/** A stand-in for the hero demo: the markup the checks read. `sorted` puts aria-sort on the Title header; `titles` are its cells, top to bottom. */
function Demo({
  rows,
  boxes = true,
  sorted,
  titles,
  secondSort,
}: {
  rows: number;
  /** Give every row its checkbox. */
  boxes?: boolean;
  sorted?: "ascending" | "descending";
  titles?: string[];
  /** A second sorted column (Status) while the primary one is hidden: only its "(sort priority 2, ...)" note is in the DOM. */
  secondSort?: boolean;
}) {
  return (
    <div data-tw-demo data-tw-base="base">
      <div data-tw-panel="base">
        <table>
          <thead>
            <tr>
              <th scope="col"></th>
              <th scope="col" aria-sort={sorted}>
                <button type="button">Title</button>
              </th>
              {secondSort && (
                <th scope="col">
                  <button type="button">Status</button>
                  <span className="sr-only"> (sort priority 2, ascending)</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows === 0 ? (
              <tr>
                <td colSpan={2}>No results.</td>
              </tr>
            ) : (
              Array.from({ length: rows }, (_, i) => (
                <tr key={i}>
                  <td>
                    {(boxes || i > 0) && (
                      <span role="checkbox" aria-checked="false" aria-label={`Select row ${i + 1}`} />
                    )}
                  </td>
                  <td>{titles?.[i] ?? `Title ${i}`}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

describe("LiveChecks", () => {
  beforeEach(() => {
    url.search = "filter=R%26D";
    // jsdom has no layout: say the panel is rendered.
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
  });
  afterEach(() => vi.restoreAllMocks());

  const show = (demo: React.ReactNode) =>
    render(
      <>
        {demo}
        <LiveChecks />
      </>,
    );

  it("is the target of the demo's 'All live checks' link", async () => {
    show(<Demo rows={2} />);
    await screen.findByText(/2 of 2 rows/);
    expect(document.getElementById("live-checks")).toContainElement(screen.getByText(/Check it yourself/));
  });

  it("passes the checkbox check on a table with one named checkbox per row", async () => {
    show(<Demo rows={2} />);
    expect(await screen.findByText(/2 of 2 rows have one checkbox named/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Fail")).not.toBeInTheDocument();
  });

  it("fails the checkbox check when one row has no checkbox, counting rows on its own", async () => {
    show(<Demo rows={3} boxes={false} />);
    expect(await screen.findByText(/2 of 3 rows have one checkbox named/)).toBeInTheDocument();
    expect(screen.getByLabelText("Fail")).toBeInTheDocument();
  });

  it("does not fail an empty table: there is nothing to check", async () => {
    show(<Demo rows={0} />);
    expect(await screen.findByText(/No rows to check/)).toBeInTheDocument();
    expect(screen.getByLabelText("Nothing to check")).toBeInTheDocument();
    expect(screen.queryByLabelText("Fail")).not.toBeInTheDocument();
  });

  it("passes aria-sort only when the rows really are in that order", async () => {
    show(<Demo rows={3} sorted="ascending" titles={["Alpha", "Beta", "Gamma"]} />);
    expect(await screen.findByText(/and the rows are in that order/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Fail")).not.toBeInTheDocument();
  });

  it("fails aria-sort when the header says one direction and the rows go the other", async () => {
    show(<Demo rows={3} sorted="descending" titles={["Alpha", "Beta", "Gamma"]} />);
    expect(await screen.findByText(/but the rows are not in that order/)).toBeInTheDocument();
    expect(screen.getByLabelText("Fail")).toBeInTheDocument();
  });

  it("keeps the sort priority and says so when the primary sorted column is hidden", async () => {
    show(<Demo rows={3} secondSort />);
    expect(
      await screen.findByText("Primary sort column is hidden; its order can't be verified from visible cells"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/too few rows/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Fail")).not.toBeInTheDocument();
  });

  it("still reports the sort from the URL when the only sorted column is hidden", async () => {
    // Sort Status, then hide Status: no header has aria-sort and no header says "sort priority".
    url.search = "sort=status.asc";
    show(<Demo rows={3} />);
    expect(
      await screen.findByText(
        "Sorted by status ascending (from the URL), but that column is hidden, so its order can't be verified from visible cells",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/no column sorted yet/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Fail")).not.toBeInTheDocument();
  });

  it("has nothing to judge before any column is sorted", async () => {
    show(<Demo rows={3} />);
    expect(await screen.findByText(/no column sorted yet/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Fail")).not.toBeInTheDocument();
  });
});

// The query string the page is "at": tests set it before rendering.
const url = vi.hoisted(() => ({ search: "filter=R%26D" }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(url.search),
}));
// The demo table is heavy and lazy; these tests only look at what surrounds it.
vi.mock("@/components/demo/tasks-demo", () => ({ TasksPanel: () => null }));

describe("UrlBar", () => {
  afterEach(() => {
    url.search = "filter=R%26D";
  });

  it("on a blocked copy shows the exact absolute URL, so a filter such as R&D keeps its encoding", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("blocked")) },
    });
    window.history.replaceState(null, "", "/?filter=R%26D");
    render(<UrlBar />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy this view's URL" })));
    const field = screen.getByRole("textbox", { name: "View URL" }) as HTMLInputElement;
    expect(field).toHaveAttribute("readonly");
    expect(field.value).toBe(window.location.href);
    expect(field.value).toContain("filter=R%26D");
  });

  it("keeps the button name after a copy and announces it once", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.resolve() },
    });
    render(<UrlBar />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy this view's URL" })));
    expect(screen.getByRole("status")).toHaveTextContent("View URL copied");
    expect(screen.getByRole("button", { name: "Copy this view's URL" })).toHaveTextContent("Copied");
  });

  it("shows the query as tokens and marks the sort token the beam ends on", () => {
    url.search = "sort=title.asc&filters=[1]";
    const { container } = render(<UrlBar />);
    expect(container.querySelector('[data-url-token="sort"]')).toHaveTextContent("sort=title.asc");
    expect(container.querySelector('[data-url-token="filters"]')).toHaveTextContent("filters=[1]");
  });

  it("says there is no state yet on a bare URL", () => {
    url.search = "";
    render(<UrlBar />);
    expect(screen.getByText(/no state yet/)).toBeInTheDocument();
  });

  it("runs the border beam once when the URL really changes, and not on the first render", () => {
    url.search = "";
    const { container, rerender } = render(<UrlBar />);
    expect(container.querySelector(".tw-ring")).toBeNull();
    url.search = "sort=title.asc";
    rerender(<UrlBar />);
    expect(container.querySelector(".tw-ring")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("Presets", () => {
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  /** nuqs writes the URL a moment after the click. */
  const lastUrl = async (spy: ReturnType<typeof vi.fn>) => {
    await waitFor(() => expect(spy).toHaveBeenCalled());
    return spy.mock.calls.at(-1)![0].searchParams as URLSearchParams;
  };

  it("sets the table's own URL key, shows it pressed, and announces it politely", async () => {
    const onUrlUpdate = vi.fn();
    render(
      <NuqsTestingAdapter onUrlUpdate={onUrlUpdate}>
        <Presets />
      </NuqsTestingAdapter>,
    );
    await act(async () => press("Sort by title"));
    expect((await lastUrl(onUrlUpdate)).get("sort")).toBe("title.asc");
    expect(screen.getByRole("button", { name: "Sort by title" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Sorted by Title, ascending.");
  });

  it("pressing it again clears the key", async () => {
    const onUrlUpdate = vi.fn();
    render(
      <NuqsTestingAdapter searchParams="?sort=title.asc" onUrlUpdate={onUrlUpdate}>
        <Presets />
      </NuqsTestingAdapter>,
    );
    await act(async () => press("Sort by title"));
    expect((await lastUrl(onUrlUpdate)).has("sort")).toBe(false);
    expect(screen.getByRole("status")).toHaveTextContent("Sort cleared.");
  });

  it("filters to the open statuses with the same JSON the table writes", async () => {
    const onUrlUpdate = vi.fn();
    render(
      <NuqsTestingAdapter onUrlUpdate={onUrlUpdate}>
        <Presets />
      </NuqsTestingAdapter>,
    );
    await act(async () => press("Open tasks"));
    const rules = JSON.parse((await lastUrl(onUrlUpdate)).get("filters")!);
    expect(rules).toEqual([expect.objectContaining({ column: "status", operator: "in", value: ["backlog", "todo", "in-progress"] })]);
  });

  it("offers Clear only when there is state to clear", async () => {
    const onUrlUpdate = vi.fn();
    const { unmount } = render(
      <NuqsTestingAdapter onUrlUpdate={onUrlUpdate}>
        <Presets />
      </NuqsTestingAdapter>,
    );
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
    unmount();
    render(
      <NuqsTestingAdapter searchParams="?sort=title.asc&page=3" onUrlUpdate={onUrlUpdate}>
        <Presets />
      </NuqsTestingAdapter>,
    );
    await act(async () => press("Clear"));
    const params = await lastUrl(onUrlUpdate);
    expect(params.has("sort") || params.has("page")).toBe(false);
  });
});

describe("CopyCommand", () => {
  const stubClipboard = (writeText: () => Promise<void>) =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

  it("confirms a copy in a live region", async () => {
    stubClipboard(() => Promise.resolve());
    render(<CopyCommand command="git clone x" />);
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Copy command" })),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Command copied",
    );
    // Visible "Copied" for a moment; the button keeps its name.
    expect(screen.getByRole("button", { name: "Copy command" })).toHaveTextContent("Copied");
  });

  it("says so when the browser blocks the clipboard, and keeps the command selectable", async () => {
    stubClipboard(() => Promise.reject(new Error("blocked")));
    render(<CopyCommand command="git clone x" />);
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Copy command" })),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Copying was blocked");
    expect(screen.getByText("git clone x")).toHaveClass("select-all");
  });
});

const show = (ui: React.ReactNode, searchParams = "") =>
  render(<NuqsTestingAdapter searchParams={searchParams}>{ui}</NuqsTestingAdapter>);

describe("InstallCommand", () => {
  it("installs the Base UI version by default, from the registry, in one unbroken line", () => {
    show(<InstallCommand />);
    const command = screen.getByText(/^npx shadcn@latest add /);
    expect(command).toHaveTextContent("https://table-wright.vercel.app/r/react/base/data-table.json");
    expect(command).toHaveClass("whitespace-nowrap", "overflow-x-auto");
  });

  it("follows the base from the URL", () => {
    show(<InstallCommand />, "?base=radix");
    expect(screen.getByText(/^npx shadcn@latest add /)).toHaveTextContent("/r/react/radix/data-table.json");
  });

  it("says which base it shows and leaves the choice to the demo's switch", () => {
    show(<InstallCommand />, "?base=aria");
    expect(screen.getByText("React Aria", { selector: "strong" })).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
  });

  it("swaps the command when the switch picks another base", () => {
    show(
      <>
        <BaseSwitch label="Base" />
        <InstallCommand />
      </>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "React Aria" }));
    expect(screen.getByText(/^npx shadcn@latest add /)).toHaveTextContent("/r/react/aria/data-table.json");
  });
});

describe("GuideLink", () => {
  it("carries the chosen base to the installation guide", () => {
    show(<GuideLink>Installation guide</GuideLink>, "?base=aria");
    expect(screen.getByRole("link", { name: "Installation guide" })).toHaveAttribute(
      "href",
      "/docs/installation?base=aria",
    );
  });

  it("follows the switch", () => {
    show(
      <>
        <BaseSwitch label="Base" />
        <GuideLink>Installation guide</GuideLink>
      </>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Radix" }));
    expect(screen.getByRole("link", { name: "Installation guide" })).toHaveAttribute(
      "href",
      "/docs/installation?base=radix",
    );
  });
});

describe("Hero", () => {
  it("puts the aliases.lib note and its links beside the first command", () => {
    show(<Hero />, "?base=radix");
    expect(screen.getByRole("link", { name: "Check your alias" })).toHaveAttribute("href", "/docs/installation#check-aliaseslib");
    expect(screen.getByRole("link", { name: "Find your base" })).toHaveAttribute("href", "/docs/installation#check-your-base");
    expect(screen.getByText("components.json", { selector: "code" })).toBeInTheDocument();
    // The primary action follows the base.
    expect(screen.getByRole("link", { name: /Get started/ })).toHaveAttribute("href", "/docs/installation?base=radix");
  });

  it("has one base control, on the demo, and the one copy-and-own sentence at every width", () => {
    show(<Hero />);
    expect(screen.getAllByRole("radiogroup", { name: "Base" })).toHaveLength(1);
    expect(screen.getByRole("radiogroup", { name: "Show the table or its source" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Own every line");
    // Not behind a breakpoint class: the sentence is never hidden on a phone.
    expect(screen.getByText(/One shadcn command copies the source into your project/).className).not.toMatch(/hidden/);
  });

  it("has one install command, one filled brand action and GitHub as the quiet one", () => {
    show(<Hero />);
    expect(screen.getAllByRole("button", { name: "Copy command" })).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Get started/ })).toHaveClass("bg-brand-solid", "text-brand-solid-foreground");
    expect(screen.getByRole("link", { name: /View on GitHub/ })).not.toHaveClass("bg-brand-solid");
  });

  it("opens with a true announcement pill, not a count or a claim of newness", () => {
    show(<Hero />);
    const pill = screen.getByRole("link", { name: /Pre-release Base UI, Radix and React Aria/ });
    expect(pill).toHaveAttribute("href", "/docs/installation#check-your-base");
  });

  it("switches the demo between its table and its source, keeping the table mounted, and fetches the code only when Source opens", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve('<pre class="shiki"><code>const a = 1;</code></pre>') });
    vi.stubGlobal("fetch", fetchSpy);
    show(<DemoFrame />);
    expect(fetchSpy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("radio", { name: "Source" }));
    expect(await screen.findByText("const a = 1;")).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith("/landing-source");
    expect(screen.getByRole("region", { name: "Source of the minimal table" })).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
