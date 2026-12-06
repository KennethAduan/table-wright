import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { CopyCommand } from "./copy-command";
import { GuideLink } from "./guide-link";
import { Hero } from "./hero";
import { InstallCommand } from "./install-command";
import { DemoReadout } from "./demo-readout";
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
// The hero's demo is a heavy lazy table; the Hero tests only look at what surrounds it.
vi.mock("@/components/demo/tasks-demo", () => ({ TasksDemo: () => null }));

describe("DemoReadout", () => {
  it("on a blocked copy shows the exact absolute URL, so a filter such as R&D keeps its encoding", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("blocked")) },
    });
    window.history.replaceState(null, "", "/?filter=R%26D");
    render(<DemoReadout />);
    await act(async () =>
      fireEvent.click(
        screen.getByRole("button", { name: "Copy this view's URL" }),
      ),
    );
    const field = screen.getByRole("textbox", {
      name: "View URL",
    }) as HTMLInputElement;
    expect(field).toHaveAttribute("readonly");
    expect(field.value).toBe(window.location.href);
    expect(field.value).toContain("filter=R%26D");
  });

  it("keeps the button name after a copy and announces it once", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.resolve() },
    });
    render(<DemoReadout />);
    await act(async () =>
      fireEvent.click(
        screen.getByRole("button", { name: "Copy this view's URL" }),
      ),
    );
    expect(
      screen.getByRole("button", { name: "Copy this view's URL" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("View URL copied");
    // A brief visible confirmation, with the name unchanged.
    expect(screen.getByRole("button", { name: "Copy this view's URL" })).toHaveTextContent("Copied");
  });
});

describe("DemoReadout with a hidden sorted column", () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    url.search = "sort=status.asc";
  });
  afterEach(() => {
    vi.restoreAllMocks();
    url.search = "filter=R%26D";
  });

  it("names the active sort and says it can't be verified, never 'none yet'", async () => {
    render(
      <>
        <Demo rows={3} />
        <DemoReadout />
      </>,
    );
    expect(await screen.findByText("1 status ascending (hidden column)")).toBeInTheDocument();
    expect(screen.getByText(/the sorted column is hidden, so it can't be verified from visible cells/)).toBeInTheDocument();
    expect(screen.queryByText("none yet")).not.toBeInTheDocument();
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

  it("shows the choice of the three bases beside the command, with the current one checked", () => {
    show(<InstallCommand />, "?base=aria");
    const group = screen.getByRole("radiogroup", { name: "Match your project's shadcn base" });
    expect(group).toBeVisible();
    expect(screen.getAllByRole("radio").map((r) => (r as HTMLInputElement).value)).toEqual(["base", "radix", "aria"]);
    expect(screen.getByRole("radio", { name: "React Aria" })).toBeChecked();
  });

  it("swaps the command when another base is picked", () => {
    show(<InstallCommand />);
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
        <InstallCommand />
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
  it("puts the aliases.lib note and its link beside the first command", () => {
    show(<Hero />, "?base=radix");
    expect(screen.getByRole("link", { name: "Check your alias" })).toHaveAttribute(
      "href",
      "/docs/installation#check-aliaseslib",
    );
    expect(screen.getByText("components.json", { selector: "code" })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Match your project's shadcn base" })).toBeVisible();
    // Its guide link follows the base, and the demo carries no second switch.
    expect(screen.getByRole("link", { name: "Installation guide" })).toHaveAttribute(
      "href",
      "/docs/installation?base=radix",
    );
    expect(screen.getAllByRole("radiogroup")).toHaveLength(1);
  });
});
