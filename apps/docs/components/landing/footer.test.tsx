import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Footer } from "./footer";

it("makes every footer link a 44px target on phones", () => {
  render(<Footer />);
  for (const link of screen.getAllByRole("link")) {
    expect(link).toHaveClass("inline-flex", "items-center", "max-sm:min-h-11", "max-sm:min-w-11");
  }
});
