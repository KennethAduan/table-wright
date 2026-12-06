import { mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { addStamp, parseStamp } from "@repo/registry/stamp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { add, init, list } from "./commands";
import { buildTestRegistry, makeProject, recordingRun, removeProjects, useLocalShadcn } from "./test-project";
import { readFileSync } from "node:fs";
import { serveFolder } from "./test-server";

let registry: string;
beforeAll(async () => {
  useLocalShadcn();
  registry = await buildTestRegistry();
});
afterAll(async () => {
  await rm(registry, { recursive: true, force: true });
  await removeProjects();
});

const read = (cwd: string, path: string) => readFile(join(cwd, path), "utf8");
const logs = () => {
  const lines: string[] = [];
  return { lines, log: (message: string) => void lines.push(message) };
};

describe("init", () => {
  it.each([
    ["base-nova", "base"],
    ["radix-nova", "radix"],
    ["aria-nova", "aria"],
    // Legacy styles have no `radix-` prefix, and shadcn still resolves them to Radix.
    ["new-york", "radix"],
    ["default", "radix"],
  ])("resolves the %s style to the %s base through shadcn", async (style, base) => {
    const cwd = await makeProject({ style });
    const { log, lines } = logs();
    await init({ cwd, registry, log });
    expect(JSON.parse(await read(cwd, "tablewright.json"))).toEqual({
      framework: "react",
      base,
      paths: { core: "src/lib/tablewright", components: "src/components/tablewright" },
      aliases: { core: "@/lib/tablewright" },
      registry,
    });
    // The core is copied, stamped, and the base is the one in `tablewright.json`.
    expect(parseStamp(await read(cwd, "src/lib/tablewright/filters/operators.ts"))).toMatchObject({ path: "core/filters/operators.ts" });
    expect(lines.join("\n")).toContain(`${base} base`);
  });

  it("puts the files next to the user's folders when the project has no src folder", async () => {
    const cwd = await makeProject({ srcDir: false });
    await init({ cwd, registry, log: () => {} });
    expect(JSON.parse(await read(cwd, "tablewright.json"))).toMatchObject({
      paths: { core: "lib/tablewright", components: "components/tablewright" },
      aliases: { core: "@/lib/tablewright" },
    });
    expect(await read(cwd, "lib/tablewright/index.ts")).toContain("tablewright: core/index.ts@");
  });

  it("leaves no tablewright.json when the core cannot be installed, so a retry installs it", async () => {
    const cwd = await makeProject();
    const down = "http://127.0.0.1:1";
    await expect(init({ cwd, registry: down, log: () => {} })).rejects.toThrow(`Could not reach ${down}/react/base/core.json`);
    await expect(read(cwd, "tablewright.json")).rejects.toThrow("ENOENT");

    const { log, lines } = logs();
    await init({ cwd, registry, log });
    expect(lines.join("\n")).not.toContain("already exists");
    expect(JSON.parse(await read(cwd, "tablewright.json")).registry).toBe(registry);
    expect(await read(cwd, "src/lib/tablewright/index.ts")).toContain("tablewright: core/index.ts@");
  });

  it("accepts --base when it is the base shadcn reports, and refuses another one", async () => {
    const cwd = await makeProject({ style: "base-nova" });
    await expect(init({ cwd, registry, base: "aria", log: () => {} })).rejects.toThrow('--base aria, but shadcn reports the "base" base');
    await expect(read(cwd, "tablewright.json")).rejects.toThrow("ENOENT");
    await expect(read(cwd, "src/lib/tablewright/index.ts")).rejects.toThrow("ENOENT");
    await init({ cwd, registry, base: "base", log: () => {} });
    expect(JSON.parse(await read(cwd, "tablewright.json"))).toMatchObject({ base: "base" });
  });

  it("takes --base over what shadcn reports with --force, and warns that the primitives will be mixed", async () => {
    const cwd = await makeProject({ style: "base-nova" });
    const { log, lines } = logs();
    await init({ cwd, registry, base: "aria", force: true, log });
    expect(JSON.parse(await read(cwd, "tablewright.json"))).toMatchObject({ base: "aria" });
    expect(lines.join("\n")).toMatch(/Warning: .*aria.*base.*mixed/);
    await expect(init({ cwd: await makeProject(), registry, base: "nope", force: true, log })).rejects.toThrow('The "nope" base is not supported');
  });

  it.skipIf(process.platform === "win32")("refuses a tablewright.json that is a dangling symlink, and writes nothing through it", async () => {
    const cwd = await makeProject();
    const target = join(cwd, "elsewhere.json");
    await symlink(target, join(cwd, "tablewright.json"));
    await expect(init({ cwd, registry, log: () => {} })).rejects.toThrow("tablewright.json");
    await expect(readFile(target, "utf8")).rejects.toThrow("ENOENT");
  });

  it("does not overwrite a tablewright.json created while init was running", async () => {
    const cwd = await makeProject();
    const { run } = recordingRun();
    // `shadcn info` runs first: the config appears while it does.
    const racing: typeof run = async (command, options) => {
      const out = await run(command, options);
      await writeFile(join(cwd, "tablewright.json"), '{"keep":true}');
      return out;
    };
    await expect(init({ cwd, registry, run: racing, log: () => {} })).rejects.toThrow("tablewright.json");
    expect(await read(cwd, "tablewright.json")).toBe('{"keep":true}');
  });

  it("does not support other frameworks yet", async () => {
    const cwd = await makeProject({ dependencies: { vue: "3.5.0" } });
    await expect(init({ cwd, registry, log: () => {} })).rejects.toThrow("Vue is not supported yet");
    const empty = await makeProject({ dependencies: {} });
    await expect(init({ cwd: empty, registry })).rejects.toThrow("No React or Next.js");
  });

  it("asks for shadcn init when there is no components.json", async () => {
    const cwd = await makeProject();
    await rm(join(cwd, "components.json"));
    await expect(init({ cwd, registry, log: () => {} })).rejects.toThrow("shadcn@latest init");
  });

  it("leaves an existing tablewright.json alone", async () => {
    const cwd = await makeProject();
    await writeFile(join(cwd, "tablewright.json"), '{"keep":true}');
    const { log, lines } = logs();
    await init({ cwd, registry, log });
    expect(await read(cwd, "tablewright.json")).toBe('{"keep":true}');
    expect(lines[0]).toContain("already exists");
  });
});

async function initialised(options: Parameters<typeof makeProject>[0] = {}) {
  const cwd = await makeProject(options);
  await init({ cwd, registry, log: () => {} });
  return cwd;
}

describe("add", () => {
  it("copies data-table with the user's aliases, then installs packages and missing shadcn components", async () => {
    const cwd = await initialised({
      style: "radix-nova",
      aliases: { ui: "@/ui", utils: "@/lib/cn" },
      ui: ["button"],
      dependencies: { next: "16.3.8", react: "19.2.8", "react-dom": "19.2.8", nuqs: "2.10.3" },
    });
    const { run, commands } = recordingRun();
    const { log, lines } = logs();
    await add({ cwd, registry, items: ["data-table"], run, log });

    const table = await read(cwd, "src/components/tablewright/data-table/data-table.tsx");
    expect(table).toContain('from "@/ui/table"');
    expect(table).toContain('from "@/lib/cn"');
    expect(table).toContain('from "./use-data-table"');
    expect(table).not.toMatch(/@repo\/|@\/components\/ui|@\/lib\/utils/);
    expect(await read(cwd, "src/components/tablewright/data-table/use-data-table.ts")).toContain('from "@/lib/tablewright"');
    // Radix files, not another base's.
    expect(await read(cwd, "src/components/tablewright/data-table/data-table-toolbar.tsx")).toContain("asChild");
    // The stamp covers the body as written, so an unedited file is recognised.
    const stamp = parseStamp(table)!;
    expect(stamp.path).toBe("react/data-table/data-table.tsx");
    expect(lines.filter((line) => line.startsWith("wrote src/components/tablewright/data-table/"))).toHaveLength(21);

    const [npm, shadcn] = commands;
    // nuqs is already listed, so it is not installed again.
    expect(npm).toEqual(["bun", "add", "--", "@tanstack/react-table@9.3.1", "lucide-react@1.87.0"]);
    // button exists in the project, so shadcn is not asked for it.
    expect(shadcn?.slice(shadcn.indexOf("add"))).toEqual([
      "add", "--yes", "--", "badge", "calendar", "checkbox", "command", "drawer", "dropdown-menu", "input-group", "popover", "select", "skeleton", "table", "tooltip",
    ]);
    expect(commands).toHaveLength(2);
  });

  it("copies data-grid with the user's aliases, rewriting the shared view's Base UI `cn` import for a Radix project", async () => {
    const cwd = await initialised({
      style: "radix-nova",
      aliases: { ui: "@/ui", utils: "@/lib/cn" },
      dependencies: { next: "16.3.8", react: "19.2.8", "react-dom": "19.2.8" },
    });
    const { run, commands } = recordingRun();
    await add({ cwd, registry, items: ["data-grid"], run, log: () => {} });

    const folder = "src/components/tablewright/data-grid";
    const view = await read(cwd, `${folder}/data-grid-view.tsx`);
    expect(view).toContain('from "@/lib/cn"');
    expect(view).toContain('from "@/lib/tablewright"');
    expect(view).not.toMatch(/@repo\/|@\/lib\/utils/);
    expect(await read(cwd, `${folder}/data-grid-context-menu.tsx`)).toContain('from "@/ui/context-menu"');
    expect(await read(cwd, `${folder}/use-data-grid.ts`)).toContain('from "./edit-value"');
    expect(commands[0]).toEqual(["bun", "add", "--", "@tanstack/react-table@9.3.1", "@tanstack/react-virtual@3.14.26", "lucide-react@1.87.0"]);
    expect(commands[1]?.slice(commands[1].indexOf("add"))).toEqual(["add", "--yes", "--", "context-menu", "input", "select"]);
  });

  it("uses the package manager of the lockfile", async () => {
    for (const [lockfile, expected] of [["pnpm-lock.yaml", ["pnpm", "add"]], ["package-lock.json", ["npm", "install"]], ["yarn.lock", ["yarn", "add"]]] as const) {
      const cwd = await initialised({ lockfile });
      const { run, commands } = recordingRun();
      await add({ cwd, registry, items: ["use-data-table"], run, log: () => {} });
      expect(commands[0]?.slice(0, 2)).toEqual(expected);
    }
  });

  it("installs nothing with install: false and prints what is needed", async () => {
    const cwd = await initialised();
    const { run, commands } = recordingRun();
    const { log, lines } = logs();
    await add({ cwd, registry, items: ["data-table-advanced-filter"], install: false, run, log });
    expect(commands).toEqual([]);
    expect(lines.some((line) => line.startsWith("Install: @tanstack/react-table@9.3.1"))).toBe(true);
    expect(lines.some((line) => line.startsWith("Add the shadcn components: badge button"))).toBe(true);
    // The item's own files and the items it depends on were copied.
    await expect(read(cwd, "src/components/tablewright/data-table/data-table-filter-rule.tsx")).resolves.toContain("tablewright: ");
    await expect(read(cwd, "src/components/tablewright/data-table/use-data-table.ts")).resolves.toContain("tablewright: ");
  });

  it("never overwrites a file you edited, and says so", async () => {
    const cwd = await initialised();
    const file = "src/components/tablewright/data-table/data-table.tsx";
    await add({ cwd, registry, items: ["data-table"], install: false, log: () => {} });
    const edited = `${await read(cwd, file)}// my change\n`;
    await writeFile(join(cwd, file), edited);
    const unstamped = "src/components/tablewright/data-table/sort-state.ts";
    await writeFile(join(cwd, unstamped), "export const mine = 1;\n");

    const { log, lines } = logs();
    await add({ cwd, registry, items: ["data-table"], install: false, log });
    expect(await read(cwd, file)).toBe(edited);
    expect(await read(cwd, unstamped)).toBe("export const mine = 1;\n");
    expect(lines).toContain(`skipped ${file}: you edited it`);
    expect(lines).toContain(`skipped ${unstamped}: you edited it`);
    expect(lines.filter((line) => /^(wrote|updated) /.test(line))).toEqual([]);
    expect(lines.filter((line) => line.startsWith("unchanged ")).length).toBeGreaterThan(20);
  });

  it("updates a file you did not edit when the registry has a newer one", async () => {
    const cwd = await initialised();
    const file = "src/lib/tablewright/url/parse.ts";
    // An older copy: stamped, and its body matches its hash.
    await writeFile(join(cwd, file), addStamp("core/url/parse.ts", "0.0.1", "export const old = 1;\n"));
    const { log, lines } = logs();
    await add({ cwd, registry, items: ["core"], log });
    expect(lines).toContain(`updated ${file}`);
    expect(parseStamp(await read(cwd, file))?.version).toBe("0.1.0");
  });

  it("reads the registry from a server, rebasing dependencies on it", async () => {
    const cwd = await initialised();
    const server = await serveFolder(registry);
    try {
      const { log, lines } = logs();
      await add({ cwd, registry: server.url, items: ["data-table"], install: false, log });
      expect(lines.filter((line) => line.startsWith("wrote "))).toHaveLength(21);
    } finally {
      await server.close();
    }
  });

  it("rejects unknown items, bad names and a missing init", async () => {
    const cwd = await initialised();
    await expect(add({ cwd, registry, items: ["data-chart"], log: () => {} })).rejects.toThrow('Unknown item "data-chart" for the base base');
    await expect(add({ cwd, registry, items: ["../core"], log: () => {} })).rejects.toThrow("is not an item name");
    await expect(add({ cwd, registry, items: [], log: () => {} })).rejects.toThrow("Name at least one item");
    const fresh = await makeProject();
    await expect(add({ cwd: fresh, registry, items: ["data-table"] })).rejects.toThrow("Run `npx tablewright init` first");
  });
});

describe("add and the base", () => {
  it("stops before copying when shadcn's base is no longer the saved one and shadcn components would be added", async () => {
    const cwd = await initialised({ style: "base-nova" });
    await writeFile(join(cwd, "components.json"), (await read(cwd, "components.json")).replace("base-nova", "radix-nova"));
    const { run, commands } = recordingRun();
    await expect(add({ cwd, registry, items: ["data-table"], run, log: () => {} })).rejects.toThrow('tablewright.json says the "base" base, but shadcn reports "radix"');
    await expect(read(cwd, "src/components/tablewright/data-table/data-table.tsx")).rejects.toThrow("ENOENT");
    expect(commands).toEqual([]);
    // Nothing from shadcn is added with --no-install, so the check is not needed.
    await add({ cwd, registry, items: ["data-table"], install: false, log: () => {} });
  });
});

describe("list", () => {
  it("shows the items and which are installed, with edits", async () => {
    const cwd = await initialised();
    const before = logs();
    await list({ cwd, registry, log: before.log });
    expect(before.lines[0]).toContain("react, base base");
    expect(before.lines.find((line) => line.includes("data-table "))).toContain("not installed");
    expect(before.lines.find((line) => line.includes("core "))).toContain("0.1.0");

    await add({ cwd, registry, items: ["data-table"], install: false, log: () => {} });
    const after = logs();
    await list({ cwd, registry, log: after.log });
    expect(after.lines.find((line) => /^ {2}data-table /.test(line))).toMatch(/0\.1\.0 +A native <table>/);
    expect(after.lines.find((line) => line.includes("data-table-advanced-filter"))).toContain("not installed");

    const file = join(cwd, "src/components/tablewright/data-table/selection.ts");
    await writeFile(join(cwd, "src/components/tablewright/data-table/selection.ts"), `${readFileSync(file, "utf8")}// edit\n`);
    const edited = logs();
    await list({ cwd, registry, log: edited.log });
    expect(edited.lines.find((line) => /^ {2}data-table /.test(line))).toContain("0.1.0 (edited)");
  });
});

describe("import aliases", () => {
  it("takes shadcn's alias and folder as a pair, whatever the alias is called", async () => {
    // `@shared` is an exact alias for src/shared: its name has nothing in common with the folder's path.
    const cwd = await makeProject({
      lib: "@shared",
      paths: { "@shared": ["./src/shared"], "@shared/*": ["./src/shared/*"], "@/*": ["./src/*"] },
    });
    await init({ cwd, registry, log: () => {} });
    expect(JSON.parse(await read(cwd, "tablewright.json"))).toMatchObject({
      paths: { core: "src/shared/tablewright", components: "src/components/tablewright" },
      aliases: { core: "@shared/tablewright" },
    });
    expect(await read(cwd, "src/shared/tablewright/index.ts")).toContain("tablewright: core/index.ts@");
  });

  it("writes imports that reach the core when aliases.lib is not @/lib", async () => {
    const cwd = await makeProject({
      lib: "~/shared",
      components: "~/components",
      aliases: { ui: "~/components/ui", utils: "~/shared/utils" },
      paths: { "~/*": ["./src/*"] },
    });
    await init({ cwd, registry, log: () => {} });
    await add({ cwd, registry, items: ["use-data-table"], install: false, log: () => {} });
    const hook = await read(cwd, "src/components/tablewright/data-table/use-data-table.ts");
    expect(hook).toContain('from "~/shared/tablewright"');
    await expect(read(cwd, "src/shared/tablewright/index.ts")).resolves.toContain("tablewright: ");
  });

  it("follows TypeScript: an exact path beats a wildcard that would match", async () => {
    // The old check accepted any matching pattern. TypeScript uses only the exact one, which leads elsewhere.
    const cwd = await makeProject({
      lib: "@shared",
      paths: { "@shared/tablewright": ["./src/elsewhere"], "@shared/*": ["./src/shared/*"], "@shared": ["./src/shared"], "@/*": ["./src/*"] },
    });
    await expect(init({ cwd, registry, log: () => {} })).rejects.toThrow('"@shared/tablewright" does not lead to');
    await expect(read(cwd, "tablewright.json")).rejects.toThrow("ENOENT");
  });

  it("skips the check with a note when the project has no TypeScript compiler to ask", async () => {
    const cwd = await makeProject({
      typescript: false,
      lib: "@shared",
      paths: { "@shared": ["./src/shared"], "@shared/*": ["./src/other/*"], "@/*": ["./src/*"] },
    });
    const { log, lines } = logs();
    await init({ cwd, registry, log });
    expect(lines.join("\n")).toContain("could not check the import alias @shared/tablewright");
  });

  it("stops when the tsconfig paths would send the import somewhere else", async () => {
    const cwd = await makeProject({
      lib: "@shared",
      paths: { "@shared": ["./src/shared"], "@shared/*": ["./src/other/*"], "@/*": ["./src/*"] },
    });
    await expect(init({ cwd, registry, log: () => {} })).rejects.toThrow('"@shared/tablewright" does not lead to');
    await expect(read(cwd, "tablewright.json")).rejects.toThrow("ENOENT");
  });
});

describe("existing dependencies", () => {
  it("stops before copying when TanStack Table v8 is installed and the hook needs v9", async () => {
    const cwd = await initialised({
      dependencies: { next: "16.3.8", react: "19.2.8", "react-dom": "19.2.8", "@tanstack/react-table": "^8.21.0", nuqs: "2.10.3" },
    });
    const { run, commands } = recordingRun();
    await expect(add({ cwd, registry, items: ["data-table"], run, log: () => {} })).rejects.toThrow(
      "@tanstack/react-table ^8.21.0 is installed, but these items need @tanstack/react-table@9.3.1.",
    );
    await expect(add({ cwd, registry, items: ["data-table"], install: false, log: () => {} })).rejects.toThrow("`bun add -- '@tanstack/react-table@9.3.1'`");
    // Nothing was copied or installed, and package.json is as it was.
    await expect(read(cwd, "src/components/tablewright/data-table/data-table.tsx")).rejects.toThrow("ENOENT");
    expect(commands).toEqual([]);
    expect(JSON.parse(await read(cwd, "package.json")).dependencies["@tanstack/react-table"]).toBe("^8.21.0");
  });

  it("prefers the installed version over the range in package.json, and accepts the same major", async () => {
    const cwd = await initialised({
      dependencies: { next: "16.3.8", react: "19.2.8", "react-dom": "19.2.8", "@tanstack/react-table": "^9.0.0", nuqs: "2.10.3", "lucide-react": "1.87.0" },
    });
    await mkdir(join(cwd, "node_modules/@tanstack/react-table"), { recursive: true });
    await writeFile(join(cwd, "node_modules/@tanstack/react-table/package.json"), '{"version":"9.4.0"}');
    await add({ cwd, registry, items: ["use-data-table"], install: false, log: () => {} });
    await writeFile(join(cwd, "node_modules/@tanstack/react-table/package.json"), '{"version":"8.21.0"}');
    await expect(add({ cwd, registry, items: ["use-data-table"], install: false, log: () => {} })).rejects.toThrow("@tanstack/react-table 8.21.0 is installed");
  });
});

describe("edit detection", () => {
  it("does not count CRLF line endings or a BOM (a formatter, Git on Windows) as an edit", async () => {
    const cwd = await initialised();
    const file = "src/components/tablewright/data-table/selection.ts";
    await add({ cwd, registry, items: ["data-table"], install: false, log: () => {} });
    await writeFile(join(cwd, file), `\uFEFF${(await read(cwd, file)).replaceAll("\n", "\r\n")}`);
    const { log, lines } = logs();
    await add({ cwd, registry, items: ["data-table"], install: false, log });
    expect(lines).toContain(`unchanged ${file}`);
    expect((await read(cwd, file)).startsWith("\uFEFF// tablewright:")).toBe(true);
    const listed = logs();
    await list({ cwd, registry, log: listed.log });
    expect(listed.lines.find((line) => /^ {2}data-table /.test(line))).not.toContain("(edited)");
  });
});
