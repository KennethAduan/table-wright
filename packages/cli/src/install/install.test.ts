import type { RegistryItem } from "@repo/registry/build";
import { addStamp } from "@repo/registry/stamp";
import { chmod, link, mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { TablewrightConfig } from "../project/config";
import { assertCompatible, destination, writeItems } from "./install";

const config: TablewrightConfig = {
  framework: "react",
  base: "base",
  paths: { core: "src/lib/tablewright", components: "src/components/tablewright" },
  aliases: { core: "@/lib/tablewright" },
  registry: "",
};
const aliases = { ui: "@/components/ui", utils: "@/lib/utils", core: "@/lib/tablewright" };

const dirs: string[] = [];
const temp = async () => {
  const dir = await mkdtemp(join(tmpdir(), "tablewright-install-"));
  dirs.push(dir);
  return dir;
};
afterEach(async () => {
  for (const dir of dirs.splice(0)) {
    await chmod(join(dir, "src/lib/tablewright/a.ts"), 0o644).catch(() => {});
    await rm(dir, { recursive: true, force: true });
  }
});

const item = (...targets: string[]) =>
  ({ files: targets.map((target) => ({ path: `core/${target}`, type: "registry:lib", target, content: addStamp(`core/${target}`, "0.1.0", "export const x = 1;\n") })) }) as unknown as RegistryItem;

describe("destination", () => {
  it("maps shadcn's placeholders to the configured folders", () => {
    expect(destination("@lib/tablewright/a/b.ts", config.paths)).toBe("src/lib/tablewright/a/b.ts");
    expect(destination("@components/tablewright/data-table/x.tsx", { ...config.paths, components: "ui/tw" })).toBe("ui/tw/data-table/x.tsx");
    expect(destination("@lib/tablewright/a/../b.ts", config.paths)).toBe("src/lib/tablewright/b.ts");
  });

  it.each([
    ["@lib/tablewright/../../x.ts"],
    ["@lib/tablewright/../../../../etc/passwd"],
    ["@lib/../x.ts"],
    ["@lib/tablewright/.."],
    ["@lib/tablewright/..\\..\\x.ts"],
    ["/etc/passwd"],
    ["C:\\Windows\\x.ts"],
    ["../../x.ts"],
    ["lib/tablewright/x.ts"],
    ["@components/tablewright/../../../x.ts"],
  ])("refuses %s", (target) => {
    expect(() => destination(target, config.paths)).toThrow("Refusing the target");
  });
});

describe("writeItems", () => {
  it("refuses a target that escapes, and writes nothing, not even the good files before it", async () => {
    const cwd = await temp();
    await expect(writeItems([item("@lib/tablewright/ok.ts", "@lib/tablewright/../../../escaped.ts")], config, aliases, cwd)).rejects.toThrow("Refusing the target");
    await expect(writeItems([item(join(cwd, "absolute.ts"))], config, aliases, cwd)).rejects.toThrow("Refusing the target");
    expect(await readdir(cwd)).toEqual([]);
  });

  it.skipIf(process.platform === "win32")("refuses to write through a symlinked folder that leads outside the install folder", async () => {
    const cwd = await temp();
    const outside = await temp();
    await mkdir(join(cwd, "src/lib/tablewright"), { recursive: true });
    await symlink(outside, join(cwd, "src/lib/tablewright/filters"));
    await expect(writeItems([item("@lib/tablewright/ok.ts", "@lib/tablewright/filters/x.ts")], config, aliases, cwd)).rejects.toThrow("a symlink leads out of src/lib/tablewright");
    // A folder that does not exist yet below the symlink is checked too.
    await expect(writeItems([item("@lib/tablewright/filters/deep/x.ts")], config, aliases, cwd)).rejects.toThrow("a symlink leads out");
    expect(await readdir(outside)).toEqual([]);
    expect(await readdir(join(cwd, "src/lib/tablewright"))).toEqual(["filters"]);
  });

  it.skipIf(process.platform === "win32")("refuses a file that is a symlink to somewhere else, even a dangling one", async () => {
    const cwd = await temp();
    const outside = await temp();
    await mkdir(join(cwd, "src/lib/tablewright"), { recursive: true });
    await symlink(join(outside, "target.ts"), join(cwd, "src/lib/tablewright/a.ts"));
    await expect(writeItems([item("@lib/tablewright/a.ts")], config, aliases, cwd)).rejects.toThrow("symlink");
    await writeFile(join(outside, "target.ts"), "mine\n");
    await expect(writeItems([item("@lib/tablewright/a.ts")], config, aliases, cwd)).rejects.toThrow("a symlink leads out");
    expect(await readFile(join(outside, "target.ts"), "utf8")).toBe("mine\n");
  });

  it("accepts an install folder you symlinked yourself", async () => {
    const cwd = await temp();
    const shared = await temp();
    await mkdir(join(cwd, "src/lib"), { recursive: true });
    if (process.platform !== "win32") await symlink(shared, join(cwd, "src/lib/tablewright"));
    const results = await writeItems([item("@lib/tablewright/a.ts")], config, aliases, cwd);
    expect(results).toEqual([{ path: "src/lib/tablewright/a.ts", status: "wrote" }]);
  });

  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)("stops on a file it cannot read instead of treating it as missing", async () => {
    const cwd = await temp();
    await writeItems([item("@lib/tablewright/a.ts")], config, aliases, cwd);
    const file = join(cwd, "src/lib/tablewright/a.ts");
    const before = await readFile(file, "utf8");
    await chmod(file, 0o000);
    await expect(writeItems([item("@lib/tablewright/a.ts")], config, aliases, cwd)).rejects.toThrow("Could not read");
    await chmod(file, 0o644);
    expect(await readFile(file, "utf8")).toBe(before);
  });

  it("stops when a path below the install folder is a file, not a folder", async () => {
    const cwd = await temp();
    await mkdir(join(cwd, "src/lib/tablewright"), { recursive: true });
    await writeFile(join(cwd, "src/lib/tablewright/filters"), "a file");
    await expect(writeItems([item("@lib/tablewright/filters/x.ts")], config, aliases, cwd)).rejects.toThrow();
    expect(await readFile(join(cwd, "src/lib/tablewright/filters"), "utf8")).toBe("a file");
  });
});

describe("updating a file", () => {
  const old = addStamp("core/@lib/tablewright/a.ts", "0.0.1", "export const old = 1;\n");
  const setup = async () => {
    const cwd = await temp();
    await mkdir(join(cwd, "src/lib/tablewright"), { recursive: true });
    return { cwd, file: join(cwd, "src/lib/tablewright/a.ts") };
  };

  it.skipIf(process.platform === "win32")("replaces the file, so a hard link to it keeps its content, and keeps the mode", async () => {
    const { cwd, file } = await setup();
    await writeFile(file, old);
    await chmod(file, 0o755);
    await link(file, join(cwd, "other-name.ts"));
    expect(await writeItems([item("@lib/tablewright/a.ts")], config, aliases, cwd)).toEqual([{ path: "src/lib/tablewright/a.ts", status: "updated" }]);
    expect(await readFile(file, "utf8")).not.toBe(old);
    expect(await readFile(join(cwd, "other-name.ts"), "utf8")).toBe(old);
    expect((await stat(file)).mode & 0o777).toBe(0o755);
    // No temp file is left behind.
    expect(await readdir(join(cwd, "src/lib/tablewright"))).toEqual(["a.ts"]);
  });

  it.skipIf(process.platform === "win32")("refuses to update a file that is a symlink, even to a file inside the install folder", async () => {
    const { cwd, file } = await setup();
    const real = join(cwd, "src/lib/tablewright/real.ts");
    await writeFile(real, old);
    await symlink(real, file);
    await expect(writeItems([item("@lib/tablewright/a.ts")], config, aliases, cwd)).rejects.toThrow("is a symlink");
    expect(await readFile(real, "utf8")).toBe(old);
  });
});

describe("what one item may write", () => {
  const named = (name: string, ...targets: string[]) => ({ ...item(...targets), name }) as unknown as RegistryItem;

  it("rejects two items that write the same target, naming both, and writes nothing", async () => {
    const cwd = await temp();
    await expect(writeItems([named("one", "@lib/tablewright/a.ts"), named("two", "@lib/tablewright/b.ts", "@lib/tablewright/a.ts")], config, aliases, cwd)).rejects.toThrow(
      "one and two both write src/lib/tablewright/a.ts",
    );
    expect(await readdir(cwd)).toEqual([]);
  });

  it("does not replace an unedited file whose stamp names another registry file", async () => {
    const cwd = await temp();
    await mkdir(join(cwd, "src/lib/tablewright"), { recursive: true });
    const foreign = addStamp("core/other.ts", "0.0.1", "export const other = 1;\n");
    await writeFile(join(cwd, "src/lib/tablewright/a.ts"), foreign);
    expect(await writeItems([named("core", "@lib/tablewright/a.ts")], config, aliases, cwd, { update: true })).toEqual([{ path: "src/lib/tablewright/a.ts", status: "skipped" }]);
    expect(await readFile(join(cwd, "src/lib/tablewright/a.ts"), "utf8")).toBe(foreign);
  });

  it("does not overwrite saved originals another run saved while this one was writing", async () => {
    const cwd = await temp();
    await writeItems([named("seed", "@lib/tablewright/seed.ts")], config, aliases, cwd);
    const many = Array.from({ length: 30 }, (_, index) => `@lib/tablewright/b${index}.ts`);
    // The second run has many files to write, so the first one saves its originals while it is still busy.
    const [, slow] = await Promise.allSettled([writeItems([named("fast", "@lib/tablewright/fast.ts")], config, aliases, cwd), writeItems([named("slow", ...many)], config, aliases, cwd)]);
    expect(slow.status).toBe("rejected");
    expect((slow as PromiseRejectedResult).reason.message).toContain(".tablewright/base.json changed while this ran");
    expect(Object.keys(JSON.parse(await readFile(join(cwd, ".tablewright/base.json"), "utf8")) as object)).toEqual(["fast", "seed"]);
  });
});

describe("assertCompatible", () => {
  const project = async (installed: string) => {
    const cwd = await temp();
    await writeFile(join(cwd, "package.json"), JSON.stringify({ dependencies: { nuqs: "^2.0.0" } }));
    await mkdir(join(cwd, "node_modules/nuqs"), { recursive: true });
    await writeFile(join(cwd, "node_modules/nuqs/package.json"), JSON.stringify({ version: installed }));
    return cwd;
  };

  it("accepts an installed version inside the required range", async () => {
    await expect(assertCompatible(["nuqs@>=1 <3"], await project("2.10.3"), "bun")).resolves.toBeUndefined();
    await expect(assertCompatible(["nuqs@^1.2.3 || ^2.4.0"], await project("2.10.3"), "bun")).resolves.toBeUndefined();
  });

  it("reads an exact version the registry pins as that version or newer in its major", async () => {
    await expect(assertCompatible(["nuqs@2.10.3"], await project("2.11.0"), "bun")).resolves.toBeUndefined();
    await expect(assertCompatible(["nuqs@2.10.3"], await project("3.0.0"), "bun")).rejects.toThrow("nuqs 3.0.0 is installed");
    // An older minor can lack an API the items use (React Aria's Popover `restoreFocus` arrived in 1.23).
    await expect(assertCompatible(["nuqs@2.10.3"], await project("2.9.0"), "bun")).rejects.toThrow("nuqs 2.9.0 is installed");
  });

  it("quotes the version in the command it prints: single quotes on POSIX, double on Windows", async () => {
    const cwd = await project("3.0.0");
    await expect(assertCompatible(["nuqs@>=1 <3"], cwd, "bun", "linux")).rejects.toThrow("`bun add -- 'nuqs@>=1 <3'`");
    await expect(assertCompatible(["nuqs@>=1 <3"], cwd, "npm", "win32")).rejects.toThrow('`npm install -- "nuqs@>=1 <3"`');
  });
});
