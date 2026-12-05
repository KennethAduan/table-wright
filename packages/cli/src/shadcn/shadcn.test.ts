import { afterEach, describe, expect, it } from "vitest";
import { shadcnCommand, addComponents, type ShadcnProject } from "./shadcn";

const original = process.env["TABLEWRIGHT_SHADCN"];
afterEach(() => {
  if (original === undefined) delete process.env["TABLEWRIGHT_SHADCN"];
  else process.env["TABLEWRIGHT_SHADCN"] = original;
});

describe("shadcnCommand", () => {
  it("splits TABLEWRIGHT_SHADCN on spaces, or reads a JSON array when a path has spaces", () => {
    process.env["TABLEWRIGHT_SHADCN"] = "node /tools/shadcn.js";
    expect(shadcnCommand("bun")).toEqual(["node", "/tools/shadcn.js"]);
    process.env["TABLEWRIGHT_SHADCN"] = JSON.stringify(["C:\\Program Files\\nodejs\\node.exe", "/my tools/shadcn.js"]);
    expect(shadcnCommand("bun")).toEqual(["C:\\Program Files\\nodejs\\node.exe", "/my tools/shadcn.js"]);
    process.env["TABLEWRIGHT_SHADCN"] = "[1]";
    expect(() => shadcnCommand("bun")).toThrow("JSON array of strings");
  });

  it("uses the package runner of the manager otherwise", () => {
    delete process.env["TABLEWRIGHT_SHADCN"];
    expect(shadcnCommand("npm")).toEqual(["npx", "shadcn@latest"]);
    expect(shadcnCommand("pnpm")).toEqual(["pnpm", "dlx", "shadcn@latest"]);
  });
});

describe("addComponents", () => {
  const project = { resolvedPaths: { cwd: "/nowhere", ui: "/nowhere/ui" } } as ShadcnProject;

  it("ends the options before the names", async () => {
    delete process.env["TABLEWRIGHT_SHADCN"];
    const commands: string[][] = [];
    await addComponents(["badge", "table"], project, "npm", (command) => (commands.push(command), Promise.resolve("")));
    expect(commands).toEqual([["npx", "shadcn@latest", "add", "--yes", "--", "badge", "table"]]);
  });

  it("refuses a name that is an option, before running anything", async () => {
    const run = () => Promise.reject(new Error("must not run"));
    await expect(addComponents(["--cwd=/etc"], project, "npm", run)).rejects.toThrow("not a shadcn component name");
  });
});
