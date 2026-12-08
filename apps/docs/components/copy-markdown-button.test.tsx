import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyMarkdownButton } from "./copy-markdown-button";

class FakeClipboardItem {
  constructor(readonly items: Record<string, Promise<string>>) {}
}

const setup = (write: (items: FakeClipboardItem[]) => Promise<void>, fetchImpl: () => Promise<Response>) => {
  vi.stubGlobal("ClipboardItem", FakeClipboardItem);
  const fetchMock = vi.fn(fetchImpl);
  vi.stubGlobal("fetch", fetchMock);
  const writeMock = vi.fn(write);
  Object.defineProperty(navigator, "clipboard", { value: { write: writeMock }, configurable: true });
  return { fetchMock, writeMock };
};

const click = () => fireEvent.click(screen.getByRole("button", { name: "Copy Markdown" }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("CopyMarkdownButton", () => {
  it("copies the page's Markdown and announces it, keeping the button's name", async () => {
    let copied = "";
    setup(
      async ([item]) => {
        copied = await item!.items["text/plain"]!;
      },
      async () => new Response("# Installation\n"),
    );
    render(<CopyMarkdownButton markdownUrl="/docs/installation.md" />);
    click();
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Copied Markdown"));
    expect(screen.getByRole("button", { name: "Copy Markdown" })).toBeTruthy();
    expect(copied).toBe("# Installation\n");
  });

  it("stays enabled and focused while the fetch is slow, and ignores a second click", async () => {
    let finish!: (res: Response) => void;
    const { writeMock } = setup(
      async ([item]) => void (await item!.items["text/plain"]),
      () => new Promise<Response>((resolve) => (finish = resolve)),
    );
    render(<CopyMarkdownButton markdownUrl="/docs/installation.md" />);
    const button = screen.getByRole("button", { name: "Copy Markdown" });
    button.focus();
    click();
    click();
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect((button as HTMLButtonElement).disabled).toBe(false);
    expect(document.activeElement).toBe(button);
    expect(writeMock).toHaveBeenCalledTimes(1);
    finish(new Response("# Installation\n"));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Copied Markdown"));
    expect(button.getAttribute("aria-busy")).toBe("false");
  });

  it("announces a refused clipboard write, and keeps the link to the Markdown page", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setup(
      () => Promise.reject(new DOMException("denied", "NotAllowedError")),
      async () => new Response("# Installation\n"),
    );
    render(<CopyMarkdownButton markdownUrl="/docs/installation.md" />);
    click();
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Copying failed"));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(screen.getByRole("link", { name: "Open the Markdown page" }).getAttribute("href")).toBe("/docs/installation.md");
  });

  it("announces a failed fetch", async () => {
    setup(
      async ([item]) => void (await item!.items["text/plain"]),
      async () => new Response("nope", { status: 404 }),
    );
    render(<CopyMarkdownButton markdownUrl="/docs/missing.md" />);
    click();
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Copying failed"));
  });

  it("leaves no unhandled rejection when the write is refused at once and the fetch fails", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    setup(
      () => Promise.reject(new DOMException("denied", "NotAllowedError")),
      async () => new Response("down", { status: 503 }),
    );
    render(<CopyMarkdownButton markdownUrl="/docs/installation.md" />);
    click();
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Copying failed"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    process.off("unhandledRejection", unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("does not fetch when the browser has no async clipboard API", () => {
    const { fetchMock } = setup(async () => undefined, async () => new Response(""));
    vi.stubGlobal("ClipboardItem", undefined);
    render(<CopyMarkdownButton markdownUrl="/docs/installation.md" />);
    click();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("Copying failed");
  });
});
