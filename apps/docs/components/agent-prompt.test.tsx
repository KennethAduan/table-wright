import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { siteUrl } from "@/lib/shared";
import { AgentPrompt, agentPrompt } from "./agent-prompt";
import { COPY_BLOCKED } from "./code-block-copy";

const setClipboard = (writeText: (text: string) => Promise<void>) =>
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

afterEach(() => vi.restoreAllMocks());

describe("agentPrompt", () => {
  it.each(["table", "grid"] as const)("sends the %s prompt to /llms.txt and the shadcn base check", (kind) => {
    const prompt = agentPrompt(kind);
    expect(prompt).toContain(`${siteUrl}/llms.txt`);
    expect(prompt).toContain("npx shadcn@latest info --json");
  });

  it("never tells an agent to run the CLI, which is not on npm yet", () => {
    for (const kind of ["table", "grid"] as const) expect(agentPrompt(kind)).not.toMatch(/npx tablewright|tablewright add/);
  });

  it("names the nuqs adapter for the table and the data-grid item for the grid", () => {
    expect(agentPrompt("table")).toContain("nuqs adapter");
    expect(agentPrompt("grid")).toContain("data-grid.json");
    expect(agentPrompt("grid")).toContain("needs no nuqs adapter");
  });
});

describe("AgentPrompt", () => {
  it("copies the prompt and says so", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    render(<AgentPrompt kind="grid" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy prompt for your agent" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Copied prompt" })).toBeTruthy());
    expect(writeText).toHaveBeenCalledWith(agentPrompt("grid"));
    expect(screen.getByRole("status").textContent).toBe("Copied");
  });

  it("shows the prompt it copies, and says so when the clipboard refuses", async () => {
    setClipboard(vi.fn().mockRejectedValue(new DOMException("denied", "NotAllowedError")));
    render(<AgentPrompt />);
    expect(screen.getByText(agentPrompt("table"))).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy prompt for your agent" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(COPY_BLOCKED));
  });
});
