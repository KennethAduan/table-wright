import { expect, it } from "vitest";
import { loadLandingSource } from "./landing-source";

it("hands the client file paths and one stamped excerpt, never file bodies or the demo source", async () => {
  const source = await loadLandingSource();
  expect(Object.keys(source).sort()).toEqual(["stamped", "trees"]);
  for (const files of Object.values(source.trees)) {
    for (const file of files) expect(typeof file).toBe("string");
  }
  // Paths only: a whole registry body would carry far more than a list of names.
  expect(JSON.stringify(source.trees).length).toBeLessThan(6000);
});
