import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { expect, it, vi } from "vitest";
import TasksPage from "./page";

// The docs' smoke check, through the page wrapper: sorting Title writes `?sort=title.asc`.
it("sorting the Title column writes ?sort=title.asc to the URL", async () => {
  const onUrlUpdate = vi.fn();
  render(
    <NuqsTestingAdapter onUrlUpdate={onUrlUpdate}>
      <TasksPage />
    </NuqsTestingAdapter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Sort by Title, ascending" }));
  await waitFor(() =>
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get("sort")).toBe("title.asc"),
  );
});
