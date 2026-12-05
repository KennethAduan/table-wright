// Packs the CLI, installs the tarball into a fresh project outside the repo and runs the end-to-end suite
// (init, add, diff, update, type-check, all three bases) against that installed binary and a locally built registry.
// Run it as `bun run smoke` before `npm publish`. It needs no network: the package has no dependencies.
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const work = await mkdtemp(join(tmpdir(), "tablewright-smoke-"));

function run(command: string, args: string[], options: { cwd?: string; env?: Record<string, string> } = {}) {
  const result = spawnSync(command, args, { cwd: options.cwd ?? root, encoding: "utf8", env: { ...process.env, ...options.env } });
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed:\n${result.stdout}${result.stderr}`);
  return result.stdout;
}

try {
  // `--no-workspaces`: npm would otherwise read the root `devEngines` (bun) and refuse.
  const packed = JSON.parse(run("npm", ["pack", "--no-workspaces", "--json", "--pack-destination", work])) as { filename: string; size: number; unpackedSize: number; files: { path: string }[] }[];
  const { filename, size, unpackedSize, files } = packed[0]!;
  const names = files.map((file) => file.path).sort();
  console.log(`tarball ${filename}: ${size} bytes packed, ${unpackedSize} unpacked\n  ${names.join("\n  ")}`);
  if (names.join() !== ["LICENSE", "README.md", "dist/index.js", "package.json"].join()) throw new Error("unexpected tarball contents");

  await writeFile(join(work, "package.json"), JSON.stringify({ name: "smoke", private: true }));
  run("npm", ["install", "--offline", "--no-audit", "--no-fund", "--ignore-scripts", join(work, filename)], { cwd: work });
  const bin = join(work, "node_modules/tablewright/dist/index.js");
  const source = await readFile(bin, "utf8");
  if (!source.startsWith("#!/usr/bin/env node\n")) throw new Error("dist/index.js has no shebang");
  if (!((await stat(bin)).mode & 0o100)) throw new Error("dist/index.js is not executable");
  // Every runtime import must be a Node built-in: the bundle has no dependencies (no `@repo/*`, `@tablewright/*`, `diff`, ...).
  const imports = [...source.matchAll(/^import\b.*?"([^"./][^"]*)";?$|\brequire\("([^"./][^"]*)"\)/gm)].map((match) => match[1] ?? match[2]!).filter((name) => !name.startsWith("node:"));
  if (imports.length) throw new Error(`dist/index.js imports packages that are not dependencies: ${[...new Set(imports)].join(", ")}`);

  const installed = join(work, "node_modules/.bin/tablewright");
  console.log(run(installed, ["--version"]).trim());
  if (!run(installed, ["--help"]).includes("Usage: tablewright")) throw new Error("--help printed no usage");

  // The suite runs the installed binary, not dist/index.js of the repo.
  const result = spawnSync("bunx", ["vitest", "run", "--config", "vitest.e2e.config.ts"], { cwd: root, stdio: "inherit", env: { ...process.env, TABLEWRIGHT_CLI: bin } });
  if (result.status !== 0) throw new Error("end-to-end suite failed");
  console.log("smoke: ok");
} finally {
  await rm(work, { recursive: true, force: true });
}
