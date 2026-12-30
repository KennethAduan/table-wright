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

describe("the CLI", () => {
  it("is run with npx, with the clone steps left to DEVELOPMENT.md", async () => {
    const docs = await read("cli.mdx");
    expect(docs).toContain("npx tablewright init\nnpx tablewright add data-table");
    expect(docs).toContain("packages/cli/DEVELOPMENT.md#local-use");
    for (const text of [docs, await read("updating.mdx")]) expect(text).not.toMatch(/TW_CLI|not on npm/);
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

describe("AI agents and MCP", () => {
  it("gives one @tablewright line per base and the mcp init command, and installs for agents through shadcn", async () => {
    const docs = await read("ai-agents.mdx");
    const route = await readFile(join(__dirname, "../../../app/llms.txt/route.ts"), "utf8");
    for (const base of ["base", "radix", "aria"]) {
      expect(docs).toContain(`"@tablewright": "https://table-wright.vercel.app/r/react/${base}/{name}.json"`);
      expect(route).toContain(`"@tablewright": "\${siteUrl}/r/react/${base}/{name}.json"`);
    }
    expect(docs).toContain("npx shadcn@latest mcp init --client claude");
    expect(route).toContain("npx shadcn@latest mcp init --client claude");
    // The CLI is on npm, but the agent route stays with shadcn: /llms.txt only names the CLI in its status line.
    expect(docs).not.toContain("npx tablewright");
    expect(route.split("\n").filter((line) => line.includes("npx tablewright"))).toEqual([expect.stringMatching(/^Status:/)]);
    expect(await read("meta.json")).toContain('"ai-agents"');
  });

  it("sets aliases.lib before `add`, in the steps and in the example prompt", async () => {
    const docs = await read("ai-agents.mdx");
    const prompt = docs.slice(docs.indexOf("Example prompt:"));
    expect(docs).toContain("aliases.lib");
    expect(docs.indexOf("aliases.lib")).toBeLessThan(docs.indexOf("npx shadcn@latest add @tablewright"));
    expect(prompt.indexOf("aliases.lib")).toBeGreaterThan(-1);
    expect(prompt.indexOf("aliases.lib")).toBeLessThan(prompt.indexOf("install it"));
  });

  it("searches the namespace with --query, never `search @tablewright/<item>`", async () => {
    const route = await readFile(join(__dirname, "../../../app/llms.txt/route.ts"), "utf8");
    for (const text of [await read("ai-agents.mdx"), route]) {
      expect(text).toContain("search @tablewright --query data-table");
      expect(text).not.toMatch(/search @tablewright\/|`search @tablewright`/);
    }
  });

  it("every ```json block parses on its own", async () => {
    const route = await readFile(join(__dirname, "../../../app/llms.txt/route.ts"), "utf8");
    for (const text of [await read("ai-agents.mdx"), route.replaceAll("\\`", "`").replaceAll("${siteUrl}", "https://x.test")]) {
      const blocks = [...text.matchAll(/```json[^\n]*\n([\s\S]*?)```/g)].map((match) => match[1]!);
      expect(blocks.length).toBeGreaterThanOrEqual(3);
      for (const block of blocks) expect(() => JSON.parse(block), block).not.toThrow();
    }
  });
});
