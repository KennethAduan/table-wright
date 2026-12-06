import { addStamp, isEdited, parseStamp } from "@repo/registry/stamp";
import { mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { add, diff, init, update } from "./commands";
import { bodyOf, buildTestRegistry, makeProject, nextRegistry, recordingRun, removeProjects, setBody, useLocalShadcn, type RegistryFile } from "./test-project";
import type { RegistryItem } from "@repo/registry/build";

let registry: string;
beforeAll(async () => {
  useLocalShadcn();
  registry = await buildTestRegistry();
});
afterAll(async () => {
  await rm(registry, { recursive: true, force: true });
  await removeProjects();
});

const LIB = "src/lib/tablewright";
const read = (cwd: string, path: string) => readFile(join(cwd, path), "utf8");
const logs = () => {
  const lines: string[] = [];
  return { lines, log: (message: string) => void lines.push(message) };
};
const core = (items: Record<string, RegistryItem>, path: string) => items["core"]!.files.find((file) => file.path === `core/${path}`)!;
const prepend = (file: RegistryFile, text: string) => setBody(file, `${text}\n${bodyOf(file)}`);

async function initialised(options: Parameters<typeof makeProject>[0] = {}) {
  const cwd = await makeProject(options);
  await init({ cwd, registry, log: () => {} });
  return cwd;
}

/** Every file of the project (not node_modules) with its content. */
async function snapshot(cwd: string) {
  const files: Record<string, string> = {};
  for (const entry of await readdir(cwd, { recursive: true, withFileTypes: true })) {
    const dir = join(entry.parentPath, entry.name);
    if (entry.isFile() && !dir.includes("node_modules")) files[dir.slice(cwd.length)] = await readFile(dir, "utf8");
  }
  return files;
}

/** Release 0.2.0 of the core, and a project that has 0.1.0 with edits in it. */
async function scenario() {
  const cwd = await initialised();
  const next = await nextRegistry(registry, (items) => {
    prepend(core(items, "index.ts"), "// upstream index");
    prepend(core(items, "url/parse.ts"), "// upstream top");
    setBody(core(items, "url/serialize.ts"), bodyOf(core(items, "url/serialize.ts")).replace(/^[^\n]*/, "// upstream line"));
    prepend(core(items, "columns/column-meta.ts"), "// upstream meta");
    items["core"]!.files = items["core"]!.files.filter((file) => file.path !== "core/filters/types.ts");
    items["core"]!.files.push({ path: "core/extra.ts", type: "registry:lib", target: "@lib/tablewright/extra.ts", content: addStamp("core/extra.ts", "0.1.0", "export const extra = 1;\n") });
  });
  // Yours: an edit at the end (merges with the upstream edit at the top), an edit of the same line (conflicts), an
  // edit upstream did not touch, a deleted file, and a file a formatter gave CRLF and a BOM.
  const path = (name: string) => join(cwd, LIB, name);
  await writeFile(path("url/parse.ts"), `${await readFile(path("url/parse.ts"), "utf8")}// mine\n`);
  const serialize = (await readFile(path("url/serialize.ts"), "utf8")).split("\n");
  serialize[2] = "// mine line";
  await writeFile(path("url/serialize.ts"), serialize.join("\n"));
  await writeFile(path("sorting/types.ts"), `${await readFile(path("sorting/types.ts"), "utf8")}// mine\n`);
  await rm(path("sorting/cycle-sort.ts"));
  await writeFile(path("columns/column-meta.ts"), `\uFEFF${(await readFile(path("columns/column-meta.ts"), "utf8")).replaceAll("\n", "\r\n")}`);
  return { cwd, next };
}

const states = (files: { path: string; state: string }[]) => Object.fromEntries(files.map((file) => [file.path.replace(`${LIB}/`, ""), file.state]));

describe("diff", () => {
  it("classifies every file and prints a unified diff of what changed upstream", async () => {
    const { cwd, next } = await scenario();
    const { log, lines } = logs();
    const result = await diff({ cwd, registry: next, log });
    expect(states(result.files)).toEqual({
      "index.ts": "upstream-changed",
      "columns/column-meta.ts": "upstream-changed",
      "url/parse.ts": "conflict",
      "url/serialize.ts": "conflict",
      "sorting/types.ts": "user-edited",
      "sorting/cycle-sort.ts": "missing",
      "extra.ts": "new",
      "filters/types.ts": "removed",
    });
    expect(result.updates).toBe(true);
    const text = lines.join("\n");
    expect(text).toContain(`upstream-changed ${LIB}/index.ts (0.1.0 -> 0.2.0)`);
    expect(text).toContain(`--- ${LIB}/index.ts\tinstalled`);
    expect(text).toContain("+// upstream index");
    expect(text).toContain("+export const extra = 1;");
    expect(text).toMatch(/^missing +src\/lib\/tablewright\/sorting\/cycle-sort\.ts/m);
    expect(text).toContain("5 files can be updated");
    // The conflicting file's patch is upstream's change only (from the saved original), not your edit.
    expect(text).not.toContain("-// mine");
    expect(text).not.toContain("// mine line");
  });

  it("is quiet and says nothing to update when only you changed files", async () => {
    const cwd = await initialised();
    await writeFile(join(cwd, LIB, "index.ts"), `${await read(cwd, `${LIB}/index.ts`)}// mine\n`);
    const { log, lines } = logs();
    const result = await diff({ cwd, registry, log });
    expect(result).toEqual({ files: [expect.objectContaining({ state: "user-edited" })], dependencies: { packages: [], components: [] }, updates: false });
    expect(lines.at(-1)).toBe("Nothing to update.");
    expect((await diff({ cwd, registry, log: () => {} })).updates).toBe(false);
  });

  it("has a JSON shape for tools, and writes nothing", async () => {
    const { cwd, next } = await scenario();
    const before = await snapshot(cwd);
    const { log, lines } = logs();
    const result = await diff({ cwd, registry: next, json: true, log });
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!)).toEqual(result);
    expect(result.files.find((file) => file.path === `${LIB}/index.ts`)).toEqual({ item: "core", path: `${LIB}/index.ts`, state: "upstream-changed", installed: "0.1.0", upstream: "0.2.0" });
    expect(result.files.find((file) => file.state === "removed")).toEqual({ item: "core", path: `${LIB}/filters/types.ts`, state: "removed", installed: null, upstream: null });
    expect(result.files.find((file) => file.state === "new")).toMatchObject({ upstream: "0.2.0", installed: null });
    expect(await snapshot(cwd)).toEqual(before);
  });

  it("limits itself to the items you name, and says when one is not installed", async () => {
    const cwd = await initialised();
    await expect(diff({ cwd, registry, items: ["data-table"], log: () => {} })).rejects.toThrow("data-table is not installed. Run `tablewright add data-table` first.");
    await expect(diff({ cwd, registry, items: ["data-chart"], log: () => {} })).rejects.toThrow('Unknown item "data-chart"');
    expect((await diff({ cwd, registry, items: ["core"], log: () => {} })).files).toEqual([]);
  });

  it("refuses a target that escapes, like add does", async () => {
    const cwd = await initialised();
    const next = await nextRegistry(registry, (items) => {
      items["core"]!.files.push({ path: "core/evil.ts", type: "registry:lib", target: "@lib/tablewright/../../evil.ts", content: addStamp("core/evil.ts", "0.1.0", "x\n") });
    });
    await expect(diff({ cwd, registry: next, log: () => {} })).rejects.toThrow("Refusing the target");
  });
});

describe("diff for CI", () => {
  it("finds an item whose files were all replaced, from the saved originals", async () => {
    const cwd = await initialised();
    const next = await nextRegistry(registry, (items) => {
      for (const file of items["core"]!.files) file.target = file.target.replace("@lib/tablewright/", "@lib/tablewright/v2/");
    });
    const result = await diff({ cwd, registry: next, log: () => {} });
    expect(result.updates).toBe(true);
    expect(result.files.find((file) => file.path === `${LIB}/v2/index.ts`)?.state).toBe("new");
    expect(result.files.find((file) => file.path === `${LIB}/index.ts`)?.state).toBe("removed");
  });

  it("compares a file whose stamp you removed with the saved original", async () => {
    const cwd = await initialised();
    const next = await nextRegistry(registry, (items) => prepend(core(items, "index.ts"), "// upstream index"));
    const file = join(cwd, LIB, "index.ts");
    await writeFile(file, (await read(cwd, `${LIB}/index.ts`)).split("\n").slice(2).join("\n"));
    expect(states((await diff({ cwd, registry: next, log: () => {} })).files)["index.ts"]).toBe("conflict");
    await update({ cwd, registry: next, log: () => {} });
    const proposal = await read(cwd, `${LIB}/index.ts.tablewright-merge`);
    expect(proposal).toContain("// upstream index\n");
    expect(proposal).not.toContain("<<<<<<<");
  });

  it("counts a new npm package or shadcn component as an update, and lists it in the JSON", async () => {
    const cwd = await initialised({ dependencies: { next: "16.3.8", react: "19.2.8", "react-dom": "19.2.8", "@tanstack/react-table": "9.3.1", nuqs: "2.10.3", "lucide-react": "1.87.0" } });
    await add({ cwd, registry, items: ["use-data-table"], install: false, log: () => {} });
    expect((await diff({ cwd, registry, log: () => {} })).updates).toBe(false);
    const next = await nextRegistry(registry, (items) => {
      items["use-data-table"]!.dependencies = [...(items["use-data-table"]!.dependencies ?? []), "date-fns@4.1.0"];
      items["use-data-table"]!.registryDependencies = [...(items["use-data-table"]!.registryDependencies ?? []), "tooltip"];
    });
    const { log, lines } = logs();
    const result = await diff({ cwd, registry: next, json: true, log });
    expect(result).toEqual({ files: [], dependencies: { packages: ["date-fns@4.1.0"], components: ["tooltip"] }, updates: true });
    expect(JSON.parse(lines[0]!)).toEqual(result);
    const text = logs();
    await diff({ cwd, registry: next, log: text.log });
    expect(text.lines).toContain("needs packages: date-fns@4.1.0");
    expect(text.lines.at(-1)).toBe("Run `tablewright update` (add --dry-run to preview).");
  });

  it("reports a file you edited into the upstream body as a restamp, which update clears and which is no update", async () => {
    const cwd = await initialised();
    let upstreamBody = "";
    const next = await nextRegistry(registry, (items) => {
      prepend(core(items, "index.ts"), "// upstream index");
      upstreamBody = bodyOf(core(items, "index.ts"));
    });
    const file = join(cwd, LIB, "index.ts");
    // The old stamp, the upstream body: you applied the upstream change by hand.
    await writeFile(file, `${(await read(cwd, `${LIB}/index.ts`)).split("\n").slice(0, 2).join("\n")}\n${upstreamBody}`);
    const before = await diff({ cwd, registry: next, log: () => {} });
    expect(states(before.files)).toEqual({ "index.ts": "restamp" });
    expect(before.updates).toBe(false);

    const { log, lines } = logs();
    await update({ cwd, registry: next, log });
    expect(lines).toContain(`updated ${LIB}/index.ts`);
    expect(parseStamp(await read(cwd, `${LIB}/index.ts`))?.version).toBe("0.2.0");
    expect(isEdited(await read(cwd, `${LIB}/index.ts`))).toBe(false);
    expect(await diff({ cwd, registry: next, log: () => {} })).toEqual({ files: [], dependencies: { packages: [], components: [] }, updates: false });
  });
});

describe("update", () => {
  it("replaces unedited files, copies new ones, and leaves everything you own alone", async () => {
    const { cwd, next } = await scenario();
    const edited = { parse: await read(cwd, `${LIB}/url/parse.ts`), serialize: await read(cwd, `${LIB}/url/serialize.ts`), types: await read(cwd, `${LIB}/sorting/types.ts`) };
    const { log, lines } = logs();
    await update({ cwd, registry: next, log });

    for (const path of ["index.ts", "columns/column-meta.ts"]) {
      const content = await read(cwd, `${LIB}/${path}`);
      expect(parseStamp(content)?.version).toBe("0.2.0");
      expect(isEdited(content)).toBe(false);
      expect(lines).toContain(`updated ${LIB}/${path}`);
    }
    expect(await read(cwd, `${LIB}/index.ts`)).toContain("// upstream index\n");
    expect(await read(cwd, `${LIB}/extra.ts`)).toContain("export const extra = 1;");
    expect(lines).toContain(`wrote ${LIB}/extra.ts`);
    // Your files are exactly as you left them.
    expect(await read(cwd, `${LIB}/url/parse.ts`)).toBe(edited.parse);
    expect(await read(cwd, `${LIB}/url/serialize.ts`)).toBe(edited.serialize);
    expect(await read(cwd, `${LIB}/sorting/types.ts`)).toBe(edited.types);
    expect(lines).toContain(`skipped ${LIB}/sorting/types.ts: you edited it`);
    // A deleted file is reported, not brought back; a file upstream dropped is reported, not deleted.
    await expect(read(cwd, `${LIB}/sorting/cycle-sort.ts`)).rejects.toThrow("ENOENT");
    expect(lines.join("\n")).toMatch(/missing src\/lib\/tablewright\/sorting\/cycle-sort\.ts: you deleted it/);
    expect(await read(cwd, `${LIB}/filters/types.ts`)).toContain("tablewright: core/filters/types.ts@0.1.0");
    expect(lines.join("\n")).toContain(`removed upstream ${LIB}/filters/types.ts`);
  });

  it("writes a clean three-way merge next to the file", async () => {
    const { cwd, next } = await scenario();
    const { log, lines } = logs();
    await update({ cwd, registry: next, log });
    const proposal = await read(cwd, `${LIB}/url/parse.ts.tablewright-merge`);
    expect(proposal).toContain("// upstream top\n");
    expect(proposal).toContain("// mine\n");
    expect(proposal).not.toContain("<<<<<<<");
    expect(lines).toContain(`wrote ${LIB}/url/parse.ts.tablewright-merge: your edits merged with upstream, no conflicts. ${LIB}/url/parse.ts is untouched.`);
    // The stamp is upstream's: the hash is of the upstream body, so the merge counts as edited once you adopt it.
    const stamp = parseStamp(proposal)!;
    expect(stamp.version).toBe("0.2.0");
    expect(isEdited(proposal)).toBe(true);
  });

  it("writes conflict markers when both sides changed the same lines", async () => {
    const { cwd, next } = await scenario();
    const { log, lines } = logs();
    await update({ cwd, registry: next, log });
    const proposal = await read(cwd, `${LIB}/url/serialize.ts.tablewright-merge`);
    expect(proposal).toMatch(/<<<<<<< yours\n\/\/ mine line\n=======\n\/\/ upstream line\n>>>>>>> upstream\n/);
    expect(lines.join("\n")).toContain("1 conflict to resolve");
  });

  it("makes the whole file one conflict when there is no saved original", async () => {
    const { cwd, next } = await scenario();
    await rm(join(cwd, ".tablewright"), { recursive: true });
    const { log, lines } = logs();
    await update({ cwd, registry: next, log });
    expect(await read(cwd, `${LIB}/url/parse.ts.tablewright-merge`)).toContain("<<<<<<< yours\n");
    // The files you did not edit need no original.
    expect(lines).toContain(`updated ${LIB}/index.ts`);
    // Nothing says "missing" without it: that needs a record of what was installed.
    expect(lines.join("\n")).not.toContain("missing ");
  });

  it("writes nothing with --dry-run, and says what it would do", async () => {
    const { cwd, next } = await scenario();
    const before = await snapshot(cwd);
    const { run, commands } = recordingRun();
    const { log, lines } = logs();
    await update({ cwd, registry: next, dryRun: true, run, log });
    expect(await snapshot(cwd)).toEqual(before);
    expect(commands).toEqual([]);
    expect(lines).toContain(`would update ${LIB}/index.ts`);
    expect(lines).toContain(`would write ${LIB}/extra.ts`);
    expect(lines.join("\n")).toContain(`would write ${LIB}/url/parse.ts.tablewright-merge`);
  });

  it("does nothing the second time, and a merge you adopted is yours: the next update merges against it", async () => {
    const { cwd, next } = await scenario();
    await update({ cwd, registry: next, log: () => {} });
    const again = logs();
    await update({ cwd, registry: next, log: again.log });
    expect(again.lines.filter((line) => /^(updated|wrote|would)/.test(line) && !line.includes("tablewright-merge"))).toEqual([]);
    // Until you resolve it, the merge is still pending.
    expect(states((await diff({ cwd, registry: next, log: () => {} })).files)["url/parse.ts"]).toBe("conflict");

    await rename(join(cwd, LIB, "url/parse.ts.tablewright-merge"), join(cwd, LIB, "url/parse.ts"));
    const adopted = await diff({ cwd, registry: next, log: () => {} });
    expect(states(adopted.files)["url/parse.ts"]).toBe("user-edited");
    await update({ cwd, registry: next, log: () => {} });

    // Release 0.3.0 changes a line in the middle: the saved original is 0.2.0, so it merges cleanly with your `// mine`.
    const third = await nextRegistry(next, (items) => {
      const file = core(items, "url/parse.ts");
      setBody(file, bodyOf(file).replace("Digits only, clamped", "Digits only (0.3.0), clamped"));
    }, { version: "0.3.0" });
    await update({ cwd, registry: third, log: () => {} });
    const proposal = await read(cwd, `${LIB}/url/parse.ts.tablewright-merge`);
    expect(proposal).not.toContain("<<<<<<<");
    expect(proposal).toContain("Digits only (0.3.0), clamped");
    expect(proposal).toContain("// mine\n");
    expect(proposal).toContain("// upstream top\n");
  });

  it("limits itself to the items you name", async () => {
    const cwd = await initialised();
    await add({ cwd, registry, items: ["use-data-table"], install: false, log: () => {} });
    const next = await nextRegistry(registry, (items) => {
      prepend(core(items, "index.ts"), "// upstream index");
      const hook = items["use-data-table"]!.files[0]!;
      prepend(hook, "// upstream hook");
    });
    await update({ cwd, registry: next, items: ["use-data-table"], install: false, log: () => {} });
    expect(await read(cwd, "src/components/tablewright/data-table/use-data-table.ts")).toContain("// upstream hook");
    // `core` is a dependency of the hook, so it is updated with it.
    expect(await read(cwd, `${LIB}/index.ts`)).toContain("// upstream index");
    await expect(update({ cwd, registry: next, items: ["data-table"], log: () => {} })).rejects.toThrow("data-table is not installed");
  });

  it("installs the npm packages and shadcn components a new version needs", async () => {
    const cwd = await initialised({ dependencies: { next: "16.3.8", react: "19.2.8", "react-dom": "19.2.8", "@tanstack/react-table": "9.3.1", nuqs: "2.10.3", "lucide-react": "1.87.0" } });
    await add({ cwd, registry, items: ["data-table"], install: false, log: () => {} });
    const next = await nextRegistry(registry, (items) => {
      items["use-data-table"]!.dependencies = [...(items["use-data-table"]!.dependencies ?? []), "date-fns@4.1.0"];
      items["data-table"]!.registryDependencies = [...(items["data-table"]!.registryDependencies ?? []), "tooltip"];
    });
    const { run, commands } = recordingRun();
    const { log, lines } = logs();
    await update({ cwd, registry: next, run, log });
    expect(commands[0]).toEqual(["bun", "add", "--", "date-fns@4.1.0"]);
    expect(commands[1]?.slice(commands[1].indexOf("add"))).toContain("tooltip");
    expect(lines).toContain("installed date-fns@4.1.0");

    const dry = logs();
    await update({ cwd, registry: next, dryRun: true, install: false, log: dry.log });
    expect(dry.lines).toContain("Would install: date-fns@4.1.0");
  });

  it("keeps the dependency check: it stops before writing when a new version needs another major of what you have", async () => {
    const cwd = await initialised({ dependencies: { next: "16.3.8", react: "19.2.8", "react-dom": "19.2.8", nuqs: "2.10.3" } });
    await add({ cwd, registry, items: ["use-data-table"], install: false, log: () => {} });
    const next = await nextRegistry(registry, (items) => {
      items["use-data-table"]!.dependencies = ["@tanstack/react-table@9.3.1", "nuqs@3.0.0"];
      prepend(core(items, "index.ts"), "// upstream index");
    });
    await expect(update({ cwd, registry: next, install: false, log: () => {} })).rejects.toThrow("nuqs 2.10.3 is installed, but these items need nuqs@3.0.0");
    expect(await read(cwd, `${LIB}/index.ts`)).not.toContain("// upstream index");
  });

  it("keeps the base check: it stops when shadcn's base is no longer the saved one", async () => {
    const cwd = await initialised({ style: "base-nova" });
    await add({ cwd, registry, items: ["data-table"], install: false, log: () => {} });
    await writeFile(join(cwd, "components.json"), (await read(cwd, "components.json")).replace("base-nova", "radix-nova"));
    const { run, commands } = recordingRun();
    await expect(update({ cwd, registry, run, log: () => {} })).rejects.toThrow('tablewright.json says the "base" base, but shadcn reports "radix"');
    expect(commands).toEqual([]);
  });

  it("refuses a target that escapes, and writes nothing, not even the good updates", async () => {
    const cwd = await initialised();
    const next = await nextRegistry(registry, (items) => {
      prepend(core(items, "index.ts"), "// upstream index");
      items["core"]!.files.push({ path: "core/evil.ts", type: "registry:lib", target: "@lib/tablewright/../../evil.ts", content: addStamp("core/evil.ts", "0.1.0", "x\n") });
    });
    const before = await snapshot(cwd);
    await expect(update({ cwd, registry: next, log: () => {} })).rejects.toThrow("Refusing the target");
    expect(await snapshot(cwd)).toEqual(before);
  });

  it.skipIf(process.platform === "win32")("never updates a symlink, nor writes a merge through one that leads out", async () => {
    const { cwd, next } = await scenario();
    const outside = await mkdtemp(join(tmpdir(), "tablewright-outside-"));
    try {
      // 1: a merge file that is a symlink out of the project.
      const target = join(outside, "victim.txt");
      await writeFile(target, "keep");
      await symlink(target, join(cwd, LIB, "url/parse.ts.tablewright-merge"));
      const before = await snapshot(cwd);
      await expect(update({ cwd, registry: next, log: () => {} })).rejects.toThrow("a symlink leads out");
      expect(await readFile(target, "utf8")).toBe("keep");
      expect(await snapshot(cwd)).toEqual(before);
      await rm(join(cwd, LIB, "url/parse.ts.tablewright-merge"));

      // 2: an unedited file that is a symlink to a file outside, or inside the install folder, with the same content.
      const content = await read(cwd, `${LIB}/index.ts`);
      for (const [copy, message] of [[join(outside, "index.ts"), "a symlink leads out"], [join(cwd, LIB, "real-index.ts"), "it is a symlink"]] as const) {
        await writeFile(copy, content);
        await rm(join(cwd, LIB, "index.ts"), { force: true });
        await symlink(copy, join(cwd, LIB, "index.ts"));
        await expect(update({ cwd, registry: next, log: () => {} })).rejects.toThrow(message);
        expect(await readFile(copy, "utf8")).toBe(content);
      }
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });

  it("does not follow a .tablewright folder that leads out of the project", async () => {
    const { cwd, next } = await scenario();
    const outside = await mkdtemp(join(tmpdir(), "tablewright-outside-"));
    try {
      await rm(join(cwd, ".tablewright"), { recursive: true });
      await symlink(outside, join(cwd, ".tablewright"));
      await expect(update({ cwd, registry: next, log: () => {} })).rejects.toThrow("a symlink leads out");
      expect(await readdir(outside)).toEqual([]);
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });

  it("reports that nothing is installed instead of installing", async () => {
    const cwd = await makeProject();
    await writeFile(join(cwd, "tablewright.json"), JSON.stringify({ framework: "react", base: "base", paths: { core: "src/lib/tablewright", components: "src/components/tablewright" }, aliases: { core: "@/lib/tablewright" }, registry }));
    const { log, lines } = logs();
    await update({ cwd, log });
    expect(lines).toEqual(["No Tablewright items are installed. Run `tablewright add data-table`."]);
    await mkdir(join(cwd, "src/lib"), { recursive: true });
    expect((await diff({ cwd, log: () => {} })).files).toEqual([]);
  });
});

describe("update keeps what you own", () => {
  it("never overwrites a merge file, even one you are resolving: the next one is .1, .2", async () => {
    const { cwd, next } = await scenario();
    await update({ cwd, registry: next, log: () => {} });
    const first = join(cwd, LIB, "url/parse.ts.tablewright-merge");
    await writeFile(first, "// half resolved by me\n");
    const { log, lines } = logs();
    await update({ cwd, registry: next, log });
    expect(await readFile(first, "utf8")).toBe("// half resolved by me\n");
    expect(await read(cwd, `${LIB}/url/parse.ts.tablewright-merge.1`)).toContain("// upstream top\n");
    expect(lines.join("\n")).toContain(`wrote ${LIB}/url/parse.ts.tablewright-merge.1:`);
    // A dry run names the path it would use, and writes nothing.
    const dry = logs();
    await update({ cwd, registry: next, dryRun: true, log: dry.log });
    expect(dry.lines.join("\n")).toContain(`would write ${LIB}/url/parse.ts.tablewright-merge.2:`);
    await update({ cwd, registry: next, log: () => {} });
    expect(await read(cwd, `${LIB}/url/parse.ts.tablewright-merge.2`)).toContain("// upstream top\n");
  });

  it("merges the release after a proposal you adopted, with no update in between", async () => {
    const { cwd, next } = await scenario();
    await update({ cwd, registry: next, log: () => {} });
    await rename(join(cwd, LIB, "url/parse.ts.tablewright-merge"), join(cwd, LIB, "url/parse.ts"));
    const third = await nextRegistry(next, (items) => {
      const file = core(items, "url/parse.ts");
      setBody(file, bodyOf(file).replace("Digits only, clamped", "Digits only (0.3.0), clamped"));
    }, { version: "0.3.0" });
    await update({ cwd, registry: third, log: () => {} });
    const proposal = await read(cwd, `${LIB}/url/parse.ts.tablewright-merge`);
    expect(proposal).not.toContain("<<<<<<<");
    expect(proposal).toContain("Digits only (0.3.0), clamped");
    expect(proposal).toContain("// mine\n");
  });

  it("keeps the newline style and BOM of your file in an update and in a proposal", async () => {
    const cwd = await initialised();
    const next = await nextRegistry(registry, (items) => {
      prepend(core(items, "index.ts"), "// upstream index");
      prepend(core(items, "url/parse.ts"), "// upstream top");
    });
    const crlf = (text: string) => `\uFEFF${text.replaceAll("\n", "\r\n")}`;
    const index = join(cwd, LIB, "index.ts");
    const parse = join(cwd, LIB, "url/parse.ts");
    await writeFile(index, crlf(await readFile(index, "utf8")));
    await writeFile(parse, crlf(`${await readFile(parse, "utf8")}// mine\n`));
    await update({ cwd, registry: next, log: () => {} });
    for (const content of [await readFile(index, "utf8"), await read(cwd, `${LIB}/url/parse.ts.tablewright-merge`)]) {
      expect(content.startsWith("\uFEFF// tablewright: ")).toBe(true);
      expect(content.replaceAll("\r\n", "")).not.toContain("\n");
    }
    expect(await readFile(index, "utf8")).toContain("// upstream index\r\n");
  });
});

describe("a saved original you cannot trust", () => {
  const baseFile = (cwd: string) => join(cwd, ".tablewright/base.json");
  const stored = async (cwd: string) => JSON.parse(await readFile(baseFile(cwd), "utf8")) as Record<string, Record<string, Record<string, string>>>;

  it("is ignored when the body no longer matches its hash: the whole file conflicts, your edit is not lost", async () => {
    const { cwd, next } = await scenario();
    const saved = await stored(cwd);
    const entry = saved["core"]!["@lib/tablewright/url/parse.ts"]!;
    const [sha, content] = Object.entries(entry)[0]!;
    // The stamp is kept, the body is yours: a merge against it would think you never edited anything.
    entry[sha] = `${content}// mine\n`;
    await writeFile(baseFile(cwd), JSON.stringify(saved));
    const { log, lines } = logs();
    await update({ cwd, registry: next, log });
    const proposal = await read(cwd, `${LIB}/url/parse.ts.tablewright-merge`);
    expect(proposal).toContain("<<<<<<< yours\n");
    expect(proposal).toContain("// mine\n");
    expect(lines.join("\n")).toContain("1 invalid entry");
  });

  it.each(["0", "[]", "null", "{oops", '{"core": 5}'])("ignores a base.json that holds %s with a warning, and writes nothing before knowing", async (text) => {
    const { cwd, next } = await scenario();
    await writeFile(baseFile(cwd), text);
    const { log, lines } = logs();
    await update({ cwd, registry: next, log });
    expect(lines.join("\n")).toMatch(/Warning: \.tablewright\/base\.json/);
    expect(await read(cwd, `${LIB}/url/parse.ts.tablewright-merge`)).toContain("<<<<<<< yours\n");
    expect(parseStamp(await read(cwd, `${LIB}/index.ts`))?.version).toBe("0.2.0");
    // The store is rewritten, valid again.
    expect(Object.keys((await stored(cwd))["core"]!)).toContain("@lib/tablewright/index.ts");
  });

  it("ignores an entry whose target leaves the install folders, and prunes one whose file is gone everywhere", async () => {
    const { cwd, next } = await scenario();
    const saved = await stored(cwd);
    const [sha, content] = Object.entries(saved["core"]!["@lib/tablewright/index.ts"]!)[0]!;
    saved["core"]!["@lib/tablewright/../../evil.ts"] = { [sha]: content };
    saved["core"]!["/etc/passwd"] = { [sha]: content };
    saved["core"]!["@lib/tablewright/gone.ts"] = { [sha]: content };
    await writeFile(baseFile(cwd), JSON.stringify(saved));
    await update({ cwd, registry: next, log: () => {} });
    expect(Object.keys((await stored(cwd))["core"]!).filter((target) => /evil|passwd|gone/.test(target))).toEqual([]);
  });
});

describe("the saved original (.tablewright/base.json)", () => {
  it("is written by init and add, and add never replaces the original of a file you edited", async () => {
    const cwd = await initialised();
    const store = async () => JSON.parse(await read(cwd, ".tablewright/base.json")) as Record<string, Record<string, Record<string, string>>>;
    // By item, target and the stamp hash of the file.
    const index = await read(cwd, `${LIB}/index.ts`);
    expect((await store())["core"]?.["@lib/tablewright/index.ts"]).toEqual({ [parseStamp(index)!.sha]: index });

    await add({ cwd, registry, items: ["use-data-table"], install: false, log: () => {} });
    const saved = await store();
    expect(Object.keys(saved)).toEqual(["core", "use-data-table"]);
    expect(Object.keys(saved["core"]!)).toEqual([...Object.keys(saved["core"]!)].sort());

    await writeFile(join(cwd, LIB, "index.ts"), `${await read(cwd, `${LIB}/index.ts`)}// mine\n`);
    await add({ cwd, registry, items: ["core"], install: false, log: () => {} });
    expect(await store()).toEqual(saved);
  });
});
