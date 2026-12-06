import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { OPTION_ICONS, PriorityBadge, StatusBadge, makeColumns, tasks } from "./tasks-columns";

const columns = makeColumns(
  () => ({ id: "select" }),
  (title) => title,
);
const column = (key: string) => columns.find((c) => "accessorKey" in c && c.accessorKey === key)!;
// What TanStack passes to a cell: only `row.original` is read.
const cell = (key: string, task = tasks[0]!) =>
  (column(key).cell as (context: unknown) => ReactNode)({ row: { original: task } });

describe("demo cells", () => {
  it("shows status and priority as badges with a text label and a decorative icon", () => {
    render(
      <>
        <StatusBadge status="in-progress" />
        <PriorityBadge priority="high" />
      </>,
    );
    // The meaning is the text; color is only a tint.
    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.getByText("High")).toBeInTheDocument();
    for (const badge of [screen.getByText("In progress"), screen.getByText("High")]) {
      expect(badge).toHaveAttribute("data-slot", "badge");
      expect(badge.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("gives every status and priority its own icon, and every option an icon the filters can find", () => {
    const icons = ["backlog", "todo", "in-progress", "done", "canceled"].map((status) => {
      const { container, unmount } = render(<StatusBadge status={status as never} />);
      const html = container.querySelector("svg")!.outerHTML;
      unmount();
      return html;
    });
    expect(new Set(icons).size).toBe(5);
    for (const key of ["status", "priority"]) {
      const options = (column(key).meta as { options: { icon: string }[] }).options;
      for (const { icon } of options) expect(OPTION_ICONS).toHaveProperty(icon);
    }
  });

  it("prints the date in words, hours with a unit, and the ID as plain text", () => {
    const task = { ...tasks[0]!, createdAt: new Date(Date.UTC(2026, 2, 5, 23, 30)), estimatedHours: 8 };
    render(
      <>
        {cell("createdAt", task)}
        {cell("estimatedHours", task)}
        {cell("id", task)}
      </>,
    );
    const time = screen.getByText("Mar 5, 2026");
    expect(time.tagName).toBe("TIME");
    expect(time).toHaveAttribute("datetime", "2026-03-05T23:30:00.000Z");
    expect(screen.getByText("8 h")).toHaveClass("text-right", "tabular-nums");
    expect(screen.getByText(task.id)).toBeInTheDocument();
  });
});
