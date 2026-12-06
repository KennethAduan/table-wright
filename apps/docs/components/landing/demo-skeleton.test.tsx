import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { DemoFrameSkeleton } from "./demo-skeleton";

// jsdom does no layout: the real heights are checked in the browser (see the PR notes). This pins the structure.
it("reserves the loaded window's sections: header, a 10-row table skeleton, and the checks block", () => {
  const { container } = render(<DemoFrameSkeleton />);
  expect(screen.getByRole("status", { name: "Loading table" })).toBeInTheDocument();
  expect(container.querySelectorAll("tbody tr")).toHaveLength(10);
  // Phone heights are the measured ones at 390px.
  expect(container.querySelector(".h-\\[279px\\]")).not.toBeNull();
  expect(container.querySelector(".h-\\[360px\\]")).not.toBeNull();
  // No fixed `h-[34rem]` guess any more.
  expect(container.querySelector(".h-\\[34rem\\]")).toBeNull();
});

it("carries the #live-checks anchor before hydration, so a cold /#live-checks visit can scroll", () => {
  const { container } = render(<DemoFrameSkeleton />);
  expect(container.querySelector("#live-checks")).not.toBeNull();
});
