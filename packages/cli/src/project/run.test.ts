import { describe, expect, it } from "vitest";
import { installCommand, assertPackageSpec } from "./project";
import { spawnArgs } from "./run";

describe("spawnArgs", () => {
  it("starts the command itself everywhere but Windows", () => {
    expect(spawnArgs(["npm", "install", "--", "nuqs@2.10.3"], "linux")).toEqual({ file: "npm", args: ["install", "--", "nuqs@2.10.3"], options: {} });
    expect(spawnArgs(["npx", "shadcn@latest"], "darwin").file).toBe("npx");
  });

  it("runs a Windows command line through cmd.exe, one quoted argument at a time", () => {
    const { file, args, options } = spawnArgs(["npm", "install", "--", "nuqs@^2.10.3", "@tanstack/react-table@9.3.1"], "win32");
    expect(file).toBe("cmd.exe");
    expect(args).toEqual(["/d", "/s", "/c", '""npm" "install" "--" "nuqs@^2.10.3" "@tanstack/react-table@9.3.1""']);
    expect(options).toEqual({ windowsVerbatimArguments: true });
  });

  it("keeps the boundary of an argument with spaces, and of a trailing backslash", () => {
    const { args } = spawnArgs(["C:\\Program Files\\nodejs\\node.exe", "C:\\my tools\\shadcn\\", "info"], "win32");
    expect(args[3]).toBe('""C:\\Program Files\\nodejs\\node.exe" "C:\\my tools\\shadcn\\\\" "info""');
  });

  it.each(['say "hi"', "%PATH%", "a\nb", "a!b"])("refuses %j on Windows, where cmd.exe cannot quote it", (arg) => {
    expect(() => spawnArgs(["npm", "add", arg], "win32")).toThrow("cmd.exe cannot quote");
    expect(spawnArgs(["npm", "add", arg], "linux").args).toEqual(["add", arg]);
  });
});

describe("installCommand", () => {
  it("puts `--` before the packages, except for yarn", () => {
    expect(installCommand("npm", ["nuqs@2.10.3"])).toEqual(["npm", "install", "--", "nuqs@2.10.3"]);
    expect(installCommand("bun", ["nuqs@2.10.3"])).toEqual(["bun", "add", "--", "nuqs@2.10.3"]);
    expect(installCommand("pnpm", ["nuqs@2.10.3"])).toEqual(["pnpm", "add", "--", "nuqs@2.10.3"]);
    expect(installCommand("yarn", ["nuqs@2.10.3"])).toEqual(["yarn", "add", "nuqs@2.10.3"]);
  });

  it("refuses what is not a package", () => {
    expect(() => installCommand("npm", ["--foo"])).toThrow("not a valid package");
    expect(() => installCommand("bun", ["nuqs@2.10.3", "file:../x"])).toThrow("not a valid package");
    expect(() => assertPackageSpec("@scope/pkg@^1.2.3")).not.toThrow();
  });

  it.each(["nuqs@>=1 <3", "nuqs@^1.2.3 || ^2", "nuqs@2.x", "nuqs@1.0.0 - 2.0.0", "nuqs@2.0.0-beta.1"])("accepts the semver range %s", (spec) => {
    expect(() => assertPackageSpec(spec)).not.toThrow();
  });

  it.each(["x@./foo.tgz", "x@1.0.0-x.tgz", "x@1.0.0-x.tar.gz", "x@../foo", "x@a/b", "x@a:b", "x@a\\b", "x@", "x@latest", "x@github:a/b", "x@1.0.0 || ./foo"])("refuses %s, which a package manager can read as a file, URL or tag", (spec) => {
    expect(() => assertPackageSpec(spec)).toThrow("not a valid package");
  });
});
