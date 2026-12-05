// Stands in for `npx shadcn@latest` in the end-to-end test, which must not use the network.
// `info --json` is the real shadcn. `add <name...>` copies the component from this repository's
// `packages/ui-<base>`, which holds what `shadcn add` produced, with the imports shadcn would write.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [command, ...args] = process.argv.slice(2);
const shadcn = createRequire(import.meta.url).resolve("shadcn");

if (command === "info") {
  const result = spawnSync(process.execPath, [shadcn, command, ...args], { stdio: "inherit" });
  process.exit(result.status ?? 1);
}

const base = process.env["STUB_BASE"]!;
const source = join(process.env["STUB_REPO"]!, "packages", `ui-${base}`, "src");
const components = process.env["STUB_UI_DIR"]!;
const done = new Set<string>();

function copy(name: string) {
  if (done.has(name)) return;
  done.add(name);
  const content = readFileSync(join(source, "components", `${name}.tsx`), "utf8")
    .replaceAll(`@repo/ui-${base}/lib/utils`, "@/lib/utils")
    .replaceAll(`@repo/ui-${base}/components/`, "@/components/ui/");
  mkdirSync(components, { recursive: true });
  writeFileSync(join(components, `${name}.tsx`), content);
  for (const [, sibling] of content.matchAll(/from "@\/components\/ui\/([^"]+)"/g)) copy(sibling!);
}

if (command === "add") {
  for (const name of args.filter((arg) => !arg.startsWith("--"))) copy(name);
  mkdirSync(join(components, "../../lib"), { recursive: true });
  cpSync(join(source, "lib", "utils.ts"), join(components, "../../lib/utils.ts"));
  console.log(`stub: added ${[...done].join(", ")}`);
}
