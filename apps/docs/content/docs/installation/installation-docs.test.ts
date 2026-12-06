import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const read = (name: string) => readFile(join(__dirname, name), "utf8");

describe("base detection", () => {
  it("shows `shadcn info --json`, points at config.base and maps its three values to the command tabs", async () => {
    const docs = await read("index.mdx");
    const step = docs.slice(docs.indexOf("### Check your base"), docs.indexOf("### Check `aliases.lib`"));
    expect(step).toContain("npx shadcn@latest info --json");
    expect(step).toContain("`config.base`");
    expect(step).toMatch(/\| `base` \| Base UI[^|]*\| Base UI \|/);
    expect(step).toMatch(/\| `radix` \| Radix \| Radix \|/);
    expect(step).toMatch(/\| `aria` \| React Aria \| React Aria \|/);
    // Style names are the secondary note, and the legacy ones are Radix.
    expect(step.indexOf("config.base")).toBeLessThan(step.indexOf("base-nova"));
    expect(step).toMatch(/`new-york` and `default` are \*\*Radix\*\*/);
  });

  it("is the same in /llms.txt", async () => {
    const route = await readFile(join(__dirname, "../../../app/llms.txt/route.ts"), "utf8");
    expect(route).toContain("npx shadcn@latest info --json");
    expect(route).toContain("config.base");
    expect(route).toMatch(/config\.base\\` is \\`aria\\`/);
  });
});

describe("base command tabs", () => {
  it("maps config.base values to the tab names in one line above the tabs", async () => {
    const docs = await read("index.mdx");
    const above = docs.slice(docs.indexOf("### Run the command for your base"), docs.indexOf("<Tabs groupId"));
    expect(above).toContain("`base` is **Base UI**, `radix` is **Radix**, `aria` is **React Aria**");
  });
});

describe("updating", () => {
  it("opens with which install methods the CLI can update, and a path for registry users", async () => {
    const docs = await read("updating.mdx");
    const opening = docs.slice(0, docs.indexOf("```bash"));
    expect(opening).toMatch(/`tablewright` CLI[^\n]*\| Work\./);
    expect(opening).toMatch(/`shadcn add`[^\n]*\| Do not work\./);
    expect(opening).toContain("Review the diff in a branch");
    expect(opening).toContain("Switch to the CLI");
    // The eligibility comes before the first command.
    expect(docs.indexOf("Do not work")).toBeLessThan(docs.indexOf("diff   "));
  });
});
