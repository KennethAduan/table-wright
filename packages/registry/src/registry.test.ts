import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import { registryItemSchema, registrySchema } from "shadcn/schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildRegistry, type RegistryItem } from "./build";
import { BASES, CANONICAL_REGISTRY_URL, type Base } from "./canonical";
import { listSpecifiers } from "./rewrite";
import { isEdited, parseStamp, shortSha } from "./stamp";

const root = join(import.meta.dirname, "../../..");
let outDir: string;
let built: Record<Base, RegistryItem[]>;
let version: string;

beforeAll(async () => {
  outDir = await mkdtemp(join(tmpdir(), "tablewright-registry-"));
  built = await buildRegistry({ root, outDir });
  version = (JSON.parse(await readFile(join(root, "packages/registry/package.json"), "utf8")) as { version: string }).version;
});
afterAll(() => rm(outDir, { recursive: true, force: true }));

const allFiles = (base: Base) => built[base].flatMap((item) => item.files.map((file) => ({ item, file })));

/** The rule ids named by every ESLint directive comment in `source`: eslint-disable(-line, -next-line), eslint-enable and `/* eslint rule: ... *\/` configs, on one line or many. */
function lintDirectiveRules(source: string): string[] {
  const rules: string[] = [];
  for (const [comment] of source.matchAll(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g)) {
    const text = comment.replace(/^\/\*|\*\/$|^\/\//g, "").trim();
    const directive = /^eslint(-disable-next-line|-disable-line|-disable|-enable)?\s/.exec(text + " ");
    if (!directive) continue;
    const body = text.slice(directive[0].length - 1);
    if (directive[1]) {
      // Everything after ` -- ` is the reason.
      for (const rule of body.split(/\s--\s/)[0]!.split(",")) if (rule.trim()) rules.push(rule.trim());
    } else {
      // A config comment: every `id:` key counts, including keys inside option objects (fails closed).
      for (const [, id] of body.matchAll(/([\w@][\w@/.-]*)\s*:/g)) rules.push(id!);
    }
  }
  return rules;
}

describe.each(BASES)("registry build: %s", (base) => {
  it("has the expected items, types and dependencies", () => {
    const summary = built[base].map(({ name, type, dependencies, registryDependencies }) => ({
      name,
      type,
      dependencies,
      shadcn: registryDependencies?.filter((dep) => !dep.startsWith("http")),
      items: registryDependencies?.filter((dep) => dep.startsWith("http")).map((dep) => posix.basename(dep, ".json")),
    }));
    expect(summary.map(({ name, type }) => [name, type])).toEqual([
      ["core", "registry:lib"],
      ["use-data-table", "registry:hook"],
      ["data-table", "registry:component"],
      ["data-table-advanced-filter", "registry:component"],
      ["use-data-grid", "registry:hook"],
      ["data-grid", "registry:component"],
    ]);
    const byName = Object.fromEntries(summary.map((item) => [item.name, item]));
    expect(byName["core"]).toMatchObject({ dependencies: undefined, shadcn: undefined, items: undefined });
    expect(byName["use-data-table"]).toMatchObject({
      dependencies: ["@tanstack/react-table@9.3.1", "nuqs@2.10.3"],
      items: ["core"],
    });
    expect(byName["data-table"]?.items).toEqual(["core", "use-data-table"]);
    expect(byName["data-table-advanced-filter"]?.items).toEqual(["core", "data-table", "use-data-table"]);
    expect(byName["data-table"]?.shadcn).toEqual(
      expect.arrayContaining(["badge", "button", "checkbox", "command", "drawer", "dropdown-menu", "input-group", "select", "skeleton"]),
    );
    expect(byName["data-table-advanced-filter"]?.shadcn).toEqual(["badge", "button", "drawer", "input", "popover", "select"]);
    expect(byName["use-data-grid"]).toMatchObject({
      dependencies: ["@tanstack/react-table@9.3.1", "@tanstack/react-virtual@3.14.26"],
      items: ["core"],
    });
    expect(byName["data-grid"]?.items).toEqual(["core", "use-data-grid"]);
    expect(byName["data-grid"]?.dependencies).toEqual(
      // React Aria's menu uses react-aria-components' Popover (shadcn's ContextMenu has no `getTargetRect`).
      base === "aria"
        ? ["@tanstack/react-table@9.3.1", "lucide-react@1.87.0", "react-aria-components@1.23.0"]
        : ["@tanstack/react-table@9.3.1", "lucide-react@1.87.0"],
    );
    expect(byName["data-grid"]?.shadcn).toEqual(base === "aria" ? ["button", "context-menu", "input", "select"] : ["context-menu", "input", "select"]);
  });

  it("validates against shadcn's registry schemas", async () => {
    for (const item of built[base]) {
      const result = registryItemSchema.safeParse(item);
      expect(result.success, `${item.name}: ${result.error?.message}`).toBe(true);
      // The file on disk is what gets served.
      const onDisk = JSON.parse(await readFile(join(outDir, "react", base, `${item.name}.json`), "utf8"));
      expect(onDisk).toEqual(item);
    }
    const index = JSON.parse(await readFile(join(outDir, "react", base, "registry.json"), "utf8"));
    const result = registrySchema.safeParse(index);
    expect(result.success, result.error?.message).toBe(true);
    expect(index.items).toHaveLength(built[base].length);
    expect(JSON.stringify(index)).not.toContain('"content"');
  });

  it("leaves no workspace import behind and flattens relative paths", () => {
    for (const { file } of allFiles(base)) {
      for (const specifier of listSpecifiers(file.content)) {
        expect(specifier, file.path).not.toMatch(/^@repo\//);
        expect(specifier, file.path).not.toMatch(/^@tablewright\//);
        if (file.path.startsWith("react/")) expect(specifier, file.path).not.toMatch(/^\.\.\//);
      }
    }
    const table = built[base].find((item) => item.name === "data-table")!.files.find((file) => file.path.endsWith("/data-table.tsx"))!;
    expect(listSpecifiers(table.content)).toEqual(
      expect.arrayContaining(["@/lib/utils", "./sort-state", "./use-data-table"]),
    );
    // React Aria's Data Table renders native table elements itself (spec §2 rule 1).
    expect(listSpecifiers(table.content).includes("@/components/ui/table")).toBe(base !== "aria");
    const hook = built[base].find((item) => item.name === "use-data-table")!.files.find((file) => file.path.endsWith("/use-data-table.ts"))!;
    expect(listSpecifiers(hook.content)).toContain("@/lib/tablewright");
    // The grid view is shared and imports Base UI's `cn` in the source; every base gets the neutral name.
    const view = built[base].find((item) => item.name === "data-grid")!.files.find((file) => file.path.endsWith("/data-grid-view.tsx"))!;
    expect(listSpecifiers(view.content)).toEqual(expect.arrayContaining(["@/lib/utils", "@/lib/tablewright", "./use-data-grid", "./edit-value"]));
    const grid = built[base].find((item) => item.name === "data-grid")!.files.find((file) => file.path.endsWith("/data-grid.tsx"))!;
    expect(listSpecifiers(grid.content)).toEqual(expect.arrayContaining(["./data-grid-view", "./data-grid-cell-editors", "./data-grid-context-menu"]));
  });

  it("stamps every file with a correct version and hash", () => {
    for (const { file } of allFiles(base)) {
      const stamp = parseStamp(file.content);
      expect(stamp, file.path).not.toBeNull();
      expect(stamp).toMatchObject({ path: file.path, version });
      expect(shortSha(stamp!.body)).toBe(stamp!.sha);
      expect(isEdited(file.content)).toBe(false);
      expect(file.content.split("\n")[1]).toBe(`// You own this file. To pull in upstream changes, run the CLI from a clone: https://table-wright.vercel.app/docs/installation/cli`);
      expect(file.content.split("\n")[1]).not.toContain("npx tablewright");
    }
    expect(isEdited(`${allFiles(base)[0]!.file.content}// edit`)).toBe(true);
  });

  it("does not count a BOM or CRLF line endings as an edit, but counts a real edit", () => {
    const { content } = allFiles(base)[0]!.file;
    expect(isEdited(`\uFEFF${content}`)).toBe(false);
    expect(isEdited(content.replaceAll("\n", "\r\n"))).toBe(false);
    expect(parseStamp(content.replaceAll("\n", "\r\n"))?.body).toBe(parseStamp(content)!.body);
    expect(isEdited(`\uFEFF${content.replaceAll("\n", "\r\n")}// edit\r\n`)).toBe(true);
  });

  it("ships no tests and no READMEs, and targets the default folders", () => {
    for (const { file } of allFiles(base)) {
      expect(file.path).not.toMatch(/\.test\.|README/);
      expect(file.target).toMatch(/^@(lib|components)\/tablewright\//);
    }
    expect(allFiles(base).filter(({ item }) => item.name === "core").every(({ file }) => file.target.startsWith("@lib/tablewright/"))).toBe(true);
  });

  it("resolves every relative import inside the item or the items it depends on", () => {
    const byUrl = new Map(built[base].map((item) => [`${CANONICAL_REGISTRY_URL}/react/${base}/${item.name}.json`, item]));
    const targets = (item: RegistryItem): Set<string> => {
      const own = item.files.map((file) => file.target.replace(/\.tsx?$/, ""));
      const required = (item.registryDependencies ?? []).flatMap((dep) => (byUrl.has(dep) ? [...targets(byUrl.get(dep)!)] : []));
      return new Set([...own, ...required]);
    };
    for (const item of built[base]) {
      const available = targets(item);
      for (const file of item.files) {
        for (const specifier of listSpecifiers(file.content).filter((s) => s.startsWith("."))) {
          const resolved = posix.join(posix.dirname(file.target), specifier);
          // `./x` may also point at a folder's index.
          expect(available.has(resolved) || available.has(posix.join(resolved, "index")), `${item.name}: ${file.path} -> ${specifier}`).toBe(true);
        }
      }
    }
  });

  it.each(["data-table", "data-grid"])("includes every source file of %s in some item", async (feature) => {
    const dir = join(root, "packages/react/src", feature);
    const isSource = (name: string) => /\.tsx?$/.test(name) && !name.includes(".test.");
    const shared = (await readdir(dir, { withFileTypes: true })).filter((e) => e.isFile() && isSource(e.name)).map((e) => e.name);
    const perBase = (await readdir(join(dir, base))).filter(isSource);
    const shipped = allFiles(base).filter(({ file }) => file.path.startsWith(`react/${feature}/`)).map(({ file }) => posix.basename(file.path));
    // Same names, none twice: a file is in exactly one item.
    expect([...shipped].sort()).toEqual([...shared, ...perBase].sort());
  });
});

describe("registry build: all bases", () => {
  it("ships no lint directive that names a rule", () => {
    // A directive naming a rule the user's ESLint does not know fails with "Definition for rule ... was not found"
    // (`shadcn/*` rules exist only in this repo; `react-hooks/incompatible-library` only in Hooks 6.1+). Exceptions for our
    // own files live in eslint.config.js. Add an exact rule id here only if every supported project knows it.
    const allowed = new Set(["react-hooks/exhaustive-deps", "@typescript-eslint/no-explicit-any"]);
    for (const base of BASES) {
      for (const { file } of allFiles(base)) {
        for (const rule of lintDirectiveRules(file.content)) {
          expect(allowed.has(rule), `${file.path} (${base}) names ${rule} in a lint directive`).toBe(true);
        }
      }
    }
  });

  it("finds the rule ids in every form of lint directive", () => {
    const rules = lintDirectiveRules;
    expect(rules("// eslint-disable-next-line a/one, b/two -- why, not a rule")).toEqual(["a/one", "b/two"]);
    expect(rules("foo(); // eslint-disable-line a/one")).toEqual(["a/one"]);
    expect(rules("/* eslint-disable a/one */\n/* eslint-enable a/one */")).toEqual(["a/one", "a/one"]);
    expect(rules("/* eslint-disable\n  react-hooks/exhaustive-deps,\n  a/late\n  -- why\n*/")).toEqual(["react-hooks/exhaustive-deps", "a/late"]);
    expect(rules('/* eslint shadcn/no-inline-styles: "off" */')).toEqual(["shadcn/no-inline-styles"]);
    expect(rules('/*\n eslint a/one: "off",\n   b/two: ["error", { "x": 1 }]\n*/')).toContain("b/two");
    expect(rules("// a comment about eslint-disable a/one\nconst eslint = 1; /* eslint is fine */")).toEqual([]);
    expect(rules("/* eslint-disable */")).toEqual([]);
  });

  it("ships the same file names for every base", () => {
    const names = (base: Base) => allFiles(base).map(({ file }) => file.path);
    expect(names("radix")).toEqual(names("base"));
    expect(names("aria")).toEqual(names("base"));
  });

  it("uses only its own base's primitives", () => {
    for (const base of BASES) {
      for (const { file } of allFiles(base)) expect(file.content).not.toMatch(new RegExp(`ui-(?!${base})`));
    }
    const aria = built["aria"].flatMap((item) => item.dependencies ?? []);
    expect(aria).toContain("@internationalized/date@3.12.4");
    expect(built["base"].flatMap((item) => item.dependencies ?? [])).not.toContain("@internationalized/date@3.12.4");
  });
});

/** Runs the real `shadcn add` for the core, the Data Table hook and the Data Grid of the base build in a project with the given `components.json` aliases. */
async function shadcnAdd(aliases: Record<string, string>) {
  const cwd = await mkdtemp(join(tmpdir(), "tablewright-shadcn-"));
  try {
    const write = async (path: string, content: string) => {
      await mkdir(join(cwd, path, ".."), { recursive: true });
      await writeFile(join(cwd, path), content);
    };
    await write("package.json", JSON.stringify({ name: "fixture", dependencies: { react: "19.2.8", next: "16.3.8" } }));
    await write("tsconfig.json", JSON.stringify({ compilerOptions: { baseUrl: ".", paths: { "~/*": ["./src/*"] } } }));
    await write("src/app/globals.css", '@import "tailwindcss";\n');
    await write(
      "components.json",
      JSON.stringify({
        style: "base-nova",
        rsc: true,
        tsx: true,
        tailwind: { config: "", css: "src/app/globals.css", baseColor: "neutral", cssVariables: true },
        aliases: { components: "~/components", utils: "~/shared/utils", ui: "~/components/ui", ...aliases },
      }),
    );
    // The item URLs in `registryDependencies` are the production ones; this test is offline, so it adds the items one by one.
    for (const name of ["use-data-table", "data-grid"]) {
      const item = built["base"].find((candidate) => candidate.name === name)!;
      await writeFile(join(cwd, `${name}.json`), JSON.stringify({ ...item, registryDependencies: undefined, dependencies: undefined }));
    }
    const shadcn = createRequire(import.meta.url).resolve("shadcn");
    for (const item of [join(outDir, "react/base/core.json"), join(cwd, "use-data-table.json"), join(cwd, "data-grid.json")]) {
      const result = spawnSync(process.execPath, [shadcn, "add", item, "--yes", "--overwrite", "--cwd", cwd], { encoding: "utf8" });
      expect(result.status, result.stdout + result.stderr).toBe(0);
    }
    const exists = (path: string) => readFile(join(cwd, path), "utf8").then(() => true, () => false);
    const importOf = async (file: string) => /from "([^"]*tablewright)";/.exec(await readFile(join(cwd, file), "utf8"))![1];
    const hookImport = await importOf("src/components/tablewright/data-table/use-data-table.ts");
    // The Data Grid lands in its own folder and its imports follow the same alias.
    expect(await importOf("src/components/tablewright/data-grid/data-grid-view.tsx")).toBe(hookImport);
    return { coreFolder: (await exists("src/shared/tablewright/index.ts")) ? "src/shared" : "src/lib", hookImport };
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

// Runs the real shadcn CLI: ~7s on a CI runner, past the 5s default.
describe("shadcn add <url>", { timeout: 60_000 }, () => {
  it("puts the files under the user's own lib and components aliases, where the imports point", async () => {
    // `aliases.lib` is not `@/lib`: the core must land in src/shared and the imports must say so.
    expect(await shadcnAdd({ lib: "~/shared" })).toEqual({ coreFolder: "src/shared", hookImport: "~/shared/tablewright" });
  });

  // Documented in installation/index.mdx: the direct route needs `aliases.lib`. The CLI route reads it from `shadcn info` and checks it.
  it("needs aliases.lib in components.json: without it the core lands next to utils but the imports say ~/lib", async () => {
    expect(await shadcnAdd({})).toEqual({ coreFolder: "src/shared", hookImport: "~/lib/tablewright" });
  });
});

describe("installation docs", () => {
  // The manual page is the Data Table's recipe; the Data Grid has its own on its docs page.
  it.each(BASES)("lists the shadcn components of the %s base, as the Data Table items need them", async (base) => {
    const docs = await readFile(join(root, "apps/docs/content/docs/installation/manual.mdx"), "utf8");
    // The manual-copy page has one base tab per component list; the `npm` fence is the npm form of the command.
    const tab = { base: "Base UI", radix: "Radix", aria: "React Aria" }[base];
    const listed = new RegExp(`<Tab value="${tab}">\\s*\`\`\`npm\\nnpx shadcn@latest add (?!https)(.+)\\n`).exec(docs)?.[1];
    const table = built[base].filter((item) => !item.name.includes("grid"));
    const needed = [...new Set(table.flatMap((item) => item.registryDependencies ?? []).filter((dep) => !dep.startsWith("http")))].sort();
    expect(listed?.split(" ")).toEqual(needed);
  });
});
