import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CodeBlockWithCopy, COPY_BLOCKED } from "./code-block-copy";

const setClipboard = (writeText: (text: string) => Promise<void>) =>
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

afterEach(() => vi.restoreAllMocks());

it("copies the code and shows no warning", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  setClipboard(writeText);
  render(<CodeBlockWithCopy><code>npm i tablewright</code></CodeBlockWithCopy>);
  fireEvent.click(screen.getByRole("button", { name: "Copy text" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Copied text" })).toBeTruthy());
  expect(writeText).toHaveBeenCalledWith("npm i tablewright");
  // One announcement channel: the status region says "Copied"; the button is not a second live region.
  expect(screen.getByRole("status").textContent).toBe("Copied");
  expect(document.querySelector("[aria-live]")).toBeNull();
});

it("renders the status region from the first render, never display:none, so a failure is announced", () => {
  render(<CodeBlockWithCopy><code>x</code></CodeBlockWithCopy>);
  const status = screen.getByRole("status");
  expect(status.className).not.toMatch(/hidden/);
  expect(status.className).toContain("sr-only");
});

it("says so, visibly and in a status region, when the clipboard refuses", async () => {
  setClipboard(vi.fn().mockRejectedValue(new DOMException("denied", "NotAllowedError")));
  render(<CodeBlockWithCopy><code>npm i tablewright</code></CodeBlockWithCopy>);
  fireEvent.click(screen.getByRole("button", { name: "Copy text" }));
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe(COPY_BLOCKED));
  expect(COPY_BLOCKED).toBe("Copying was blocked. Select the text to copy it.");
  expect(screen.getByRole("button", { name: "Copy text" })).toBeTruthy();
});

it("also covers a browser with no clipboard API", async () => {
  Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
  render(<CodeBlockWithCopy><code>x</code></CodeBlockWithCopy>);
  fireEvent.click(screen.getByRole("button", { name: "Copy text" }));
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe(COPY_BLOCKED));
});
