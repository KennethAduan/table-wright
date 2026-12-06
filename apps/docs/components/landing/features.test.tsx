import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Features } from "./features";

it("lists six claims with a decorative icon each, and promises nothing that is planned", () => {
  const { container } = render(<Features />);
  expect(screen.getAllByRole("listitem")).toHaveLength(6);
  expect(container.querySelectorAll("li h3 svg[aria-hidden='true']")).toHaveLength(6);
  expect(container.textContent).not.toMatch(/Data Grid|Vue|Svelte|benchmark/i);
});
