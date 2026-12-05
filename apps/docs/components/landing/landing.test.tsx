import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CopyCommand } from "./copy-command";
import { DemoReadout } from "./demo-readout";
import { LiveChecks } from "./live-checks";

/** A stand-in for the hero demo: the markup the checks read. */
function Demo({ rows }: { rows: number }) {
  return (
    <div data-tw-demo data-tw-base="base">
      <div data-tw-panel="base">
        <table>
          <thead>
            <tr>
              <th scope="col">Title</th>
            </tr>
          </thead>
          <tbody>
            {rows === 0 ? (
              <tr>
                <td colSpan={1}>No results.</td>
              </tr>
            ) : (
              Array.from({ length: rows }, (_, i) => (
                <tr key={i}>
                  <td>
                    <span
                      role="checkbox"
                      aria-checked="false"
                      aria-label={`Select row ${i + 1}`}
                    />
                  </td>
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
    // jsdom has no layout: say the panel is rendered.
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
      {},
    ] as unknown as DOMRectList);
  });
  afterEach(() => vi.restoreAllMocks());

  it("passes the checkbox check on a table with named rows", async () => {
    render(
      <>
        <Demo rows={2} />
        <LiveChecks />
      </>,
    );
    expect(
      await screen.findByText(/Every row checkbox has a name/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Fail")).not.toBeInTheDocument();
  });

  it("does not fail an empty table: there is nothing to check", async () => {
    render(
      <>
        <Demo rows={0} />
        <LiveChecks />
      </>,
    );
    expect(await screen.findByText(/No rows to check/)).toBeInTheDocument();
    expect(screen.getByLabelText("Nothing to check")).toBeInTheDocument();
    expect(screen.queryByLabelText("Fail")).not.toBeInTheDocument();
  });
});

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams("filter=R%26D"),
}));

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
