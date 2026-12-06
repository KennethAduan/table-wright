import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { expect, it } from "vitest";
import { FirstTable } from "./live-first-table";

it("shows the first table and the URL it writes, updated by a sort", async () => {
  render(
    <NuqsTestingAdapter>
      <FirstTable />
    </NuqsTestingAdapter>,
  );
  expect(await screen.findAllByRole("row")).toHaveLength(4); // header + 3 rows
  expect(screen.getByTestId("first-table-url").textContent).toBe("/tasks");
  fireEvent.click(screen.getByRole("button", { name: "Sort by Title, ascending" }));
  await waitFor(() =>
    expect(screen.getByTestId("first-table-url").textContent).toBe("/tasks?sort=title.asc"),
  );
});
