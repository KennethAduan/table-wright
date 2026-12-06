import { describe, expect, it } from "vitest";
import { optionIcon } from "./filter-model";

describe("optionIcon", () => {
  const Icon = () => null;

  it("returns the mapped component", () => {
    expect(optionIcon({ circle: Icon }, { label: "Todo", value: "todo", icon: "circle" })).toBe(Icon);
  });

  it("ignores names that only exist on Object.prototype", () => {
    for (const icon of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
      expect(optionIcon({}, { label: "x", value: "x", icon })).toBeUndefined();
    }
  });
});
