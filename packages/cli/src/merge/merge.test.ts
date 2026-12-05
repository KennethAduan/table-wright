import { describe, expect, it } from "vitest";
import { merge3 } from "./merge";

const base = "a\nb\nc\nd\ne\n";

describe("merge3", () => {
  it("takes changes on different lines from both sides", () => {
    expect(merge3("a\nB\nc\nd\ne\n", base, "a\nb\nc\nd\nE\n")).toEqual({ text: "a\nB\nc\nd\nE\n", conflicts: 0 });
  });

  it("takes the same change made on both sides once", () => {
    expect(merge3("a\nX\nc\nd\ne\n", base, "a\nX\nc\nd\ne\n")).toEqual({ text: "a\nX\nc\nd\ne\n", conflicts: 0 });
  });

  it("keeps a change on one side only", () => {
    expect(merge3(base, base, "a\nb\nc\nd\nNEW\n")).toEqual({ text: "a\nb\nc\nd\nNEW\n", conflicts: 0 });
    expect(merge3("mine\nb\nc\nd\ne\n", base, base)).toEqual({ text: "mine\nb\nc\nd\ne\n", conflicts: 0 });
  });

  it("wraps different changes to the same lines in conflict markers", () => {
    expect(merge3("a\nmine\nc\nd\ne\n", base, "a\ntheirs\nc\nd\ne\n")).toEqual({
      text: "a\n<<<<<<< yours\nmine\n=======\ntheirs\n>>>>>>> upstream\nc\nd\ne\n",
      conflicts: 1,
    });
  });

  it("counts every conflict", () => {
    const merged = merge3("mine1\nb\nc\nd\nmine2\n", base, "up1\nb\nc\nd\nup2\n");
    expect(merged.conflicts).toBe(2);
  });

  it("is one conflict for the whole file without a base", () => {
    expect(merge3("mine\n", undefined, "theirs\n")).toEqual({
      text: "<<<<<<< yours\nmine\n\n=======\ntheirs\n\n>>>>>>> upstream",
      conflicts: 1,
    });
  });

  it("is clean when your file already is the upstream file", () => {
    expect(merge3("same\n", undefined, "same\n")).toEqual({ text: "same\n", conflicts: 0 });
  });
});
