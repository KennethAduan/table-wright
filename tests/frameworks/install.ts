// Run from a fixture folder: `bun ../install.ts <root file> <adapter import path>`.
// Gets the Tablewright code the way a user does: the built registry (`apps/docs/public/r`) through the real CLI
// (`init`, `add data-table data-grid`), with shadcn stubbed like in `packages/cli/src/e2e` (no network). The CLI's
// own nuqs adapter step must name the root file and import this fixture uses, so a drift between them fails the build.
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const [file, importPath] = process.argv.slice(2);
const cwd = process.cwd();
// The next lines delete folders: only ever in one of the fixtures next to this file.
if (!["vite", "tanstack-router", "tanstack-start", "react-router"].some((name) => cwd === resolve(import.meta.dirname, name))) {
  throw new Error(`Run this from one of the fixture folders in ${import.meta.dirname}, not from ${cwd}.`);
}
const repo = join(import.meta.dirname, "../..");
const cli = join(repo, "packages/cli/dist/index.js");
// React Router keeps its code in `app/`, the other fixtures in `src/`.
const src = existsSync(join(cwd, "app")) ? "app" : "src";

for (const generated of [`${src}/components`, `${src}/lib`, "tablewright.json"]) rmSync(join(cwd, generated), { recursive: true, force: true });

// The shadcn theme: the repository's `globals.css` without its monorepo `@source` lines, plus the copied code and the demo
// (Tailwind skips git-ignored paths unless a `@source` names them).
const theme = readFileSync(join(repo, "packages/ui-base/src/styles/globals.css"), "utf8").replace(/^@source .*\n/gm, "");
writeFileSync(join(cwd, src, "theme.css"), `${theme}\n@source "./components";\n@source "./demo.tsx";\n`);
copyFileSync(join(import.meta.dirname, "demo.tsx"), join(cwd, src, "demo.tsx"));

// A package manager that installs nothing: the dependencies are in the fixture's package.json already.
const bin = mkdtempSync(join(tmpdir(), "tablewright-fixture-"));
for (const manager of ["bun", "npm", "pnpm", "yarn"]) {
  writeFileSync(join(bin, manager), "#!/bin/sh\n");
  chmodSync(join(bin, manager), 0o755);
}
const env = {
  ...process.env,
  PATH: `${bin}:${process.env["PATH"]}`,
  TABLEWRIGHT_SHADCN: JSON.stringify([process.execPath, join(repo, "packages/cli/src/e2e/shadcn-stub.ts")]),
  STUB_BASE: "base",
  STUB_REPO: repo,
  STUB_UI_DIR: join(cwd, src, "components/ui"),
};
const tablewright = (...args: string[]) => {
  const result = spawnSync("node", [cli, ...args, "--cwd", cwd, "--registry", join(repo, "apps/docs/public/r")], { encoding: "utf8", env });
  if (result.status !== 0) throw new Error(`tablewright ${args.join(" ")} failed:\n${result.stdout}${result.stderr}`);
  return result.stdout;
};
try {
  tablewright("init");
  const output = tablewright("add", "data-table", "data-grid");
  for (const expected of [`In ${file}:`, `import { NuqsAdapter } from "${importPath}";`]) {
    if (!output.includes(expected)) throw new Error(`The CLI's adapter step does not say "${expected}":\n${output}`);
  }
} finally {
  rmSync(bin, { recursive: true, force: true });
}
