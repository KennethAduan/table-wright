import { describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CopyIdsStatus, useCopyIds } from "./copy-ids";

function Probe() {
  const copy = useCopyIds(() => ["TASK-001", "TASK-002"]);
  return (
    <>
      <button type="button" onClick={copy.copy}>
        Copy IDs
      </button>
      <CopyIdsStatus status={copy.status} ids={copy.ids} />
    </>
  );
}

const stubClipboard = (writeText: () => Promise<void>) =>
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });

describe("Copy IDs feedback", () => {
  it("announces how many IDs were copied", async () => {
    stubClipboard(() => Promise.resolve());
    render(<Probe />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy IDs" })));
    expect(screen.getByRole("status")).toHaveTextContent("Copied 2 IDs");
  });

  it("shows the IDs as selectable text when the clipboard is blocked", async () => {
    stubClipboard(() => Promise.reject(new Error("blocked")));
    render(<Probe />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy IDs" })));
    expect(screen.getByRole("status")).toHaveTextContent("Could not copy");
    expect(screen.getByText("TASK-001, TASK-002")).toHaveClass("select-all");
  });
});
