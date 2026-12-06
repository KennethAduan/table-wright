import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join, posix } from "node:path";
import { BASES, CANONICAL_REGISTRY_URL, CORE_ALIAS, TARGET_COMPONENTS, TARGET_CORE, UI_ALIAS, UTILS_ALIAS, type Base } from "./canonical";
import { coreItem, reactItems, type ItemDef, type ItemType } from "./items";
import { listSpecifiers, mapSpecifiers } from "./rewrite";
import { addStamp } from "./stamp";

export interface RegistryFile {
  path: string;
  type: ItemType;
  content: string;
  target: string;
}

export interface RegistryItem {
  $schema: string;
  name: string;
  type: ItemType;
  title: string;
  description: string;
  dependencies?: string[];
  registryDependencies?: string[];
  files: RegistryFile[];
  meta: { version: string; base: Base };
}

export interface BuildOptions {
  /** Repository root. */
  root: string;
  /** Where `react/<base>/*.json` is written. */
  outDir: string;
}

const ITEM_SCHEMA = "https://ui.shadcn.com/schema/registry-item.json";
const REGISTRY_SCHEMA = "https://ui.shadcn.com/schema/registry.json";
/** Packages the user's project always has. */
const PEERS = new Set(["react", "react-dom"]);

interface SourceFile {
  /** Logical path, the one in the stamp: `core/filters/operators.ts`. */
  path: string;
  /** Where the file lands, as a shadcn target. */
  target: string;
  source: string;
  /** The file sits in a per-base folder, so `../x` imports become `./x`. */
  inBaseDir: boolean;
}

async function listCoreFiles(dir: string, prefix = ""): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(join(dir, prefix), { withFileTypes: true })) {
    const rel = posix.join(prefix, entry.name);
    if (entry.isDirectory()) found.push(...(await listCoreFiles(dir, rel)));
    else if (rel.endsWith(".ts") && !rel.endsWith(".test.ts")) found.push(rel);
  }
  return found.sort();
}

async function sourceFiles(root: string, item: ItemDef | typeof coreItem, base: Base): Promise<SourceFile[]> {
  if (item.name === "core") {
    const dir = join(root, "packages/core/src");
    return Promise.all(
      (await listCoreFiles(dir)).map(async (rel) => ({
        path: `core/${rel}`,
        target: `${TARGET_CORE}/${rel}`,
        source: await readFile(join(dir, rel), "utf8"),
        inBaseDir: false,
      })),
    );
  }
  const { feature, shared, perBase } = item as ItemDef;
  const dir = join(root, "packages/react/src", feature);
  const read = (from: string, name: string, inBaseDir: boolean) =>
    readFile(join(dir, from, name), "utf8").then((source) => ({
      path: `react/${feature}/${name}`,
      target: `${TARGET_COMPONENTS}/${feature}/${name}`,
      source,
      inBaseDir,
    }));
  return Promise.all([...shared.map((name) => read("", name, false)), ...perBase.map((name) => read(base, name, true))]);
}

/** The UI package a file may import: its own base's, or Base UI's for a shared file (AGENTS.md, "Primitive bases"). */
const uiPackage = (file: { inBaseDir: boolean }, base: Base) => (file.inBaseDir ? `@repo/ui-${base}` : "@repo/ui-base");

/** Rewrites one file's imports to the registry's neutral names. Throws on an import it does not know. */
export function rewriteImports(file: { path: string; source: string; inBaseDir: boolean }, base: Base) {
  const ui = uiPackage(file, base);
  return mapSpecifiers(file.source, (specifier) => {
    if (specifier.startsWith(`${ui}/components/`)) return specifier.replace(`${ui}/components`, UI_ALIAS);
    if (specifier === `${ui}/lib/utils`) return UTILS_ALIAS;
    if (specifier === "@tablewright/core") return CORE_ALIAS;
    if (specifier.startsWith("../")) {
      if (file.inBaseDir && !specifier.slice(3).includes("/")) return `./${specifier.slice(3)}`;
      if (file.path.startsWith("core/")) return specifier;
    } else if (specifier.startsWith("./") || !/^(@repo|@tablewright)\//.test(specifier)) return specifier;
    throw new Error(`${file.path}: cannot rewrite the import "${specifier}"`);
  });
}

function packageName(specifier: string) {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!;
}

async function buildBase(root: string, base: Base, version: string): Promise<RegistryItem[]> {
  const reactPkg = JSON.parse(await readFile(join(root, "packages/react/package.json"), "utf8")) as {
    dependencies: Record<string, string>;
  };
  const items: ItemDef[] = [{ ...coreItem, feature: "data-table", shared: [], perBase: [] }, ...reactItems];
  const sources = new Map(await Promise.all(items.map(async (item) => [item.name, await sourceFiles(root, item, base)] as const)));
  /** The item that owns each file, by name without extension, to turn relative imports into item dependencies. */
  const owner = new Map<string, string>();
  for (const [name, files] of sources) {
    if (name !== "core") for (const file of files) owner.set(posix.parse(file.path).name, name);
  }
  const url = (name: string) => `${CANONICAL_REGISTRY_URL}/react/${base}/${name}.json`;

  return items.map((item) => {
    const files = sources.get(item.name)!;
    const npm = new Set<string>();
    const shadcn = new Set<string>();
    const requires = new Set<string>();
    for (const file of files) {
      for (const specifier of listSpecifiers(file.source)) {
        const ui = new RegExp(`^${uiPackage(file, base)}/components/([^/]+)$`).exec(specifier);
        if (ui) shadcn.add(ui[1]!);
        else if (specifier === "@tablewright/core") requires.add("core");
        else if (specifier.startsWith(".")) {
          const dependency = item.name === "core" ? undefined : owner.get(posix.basename(specifier));
          if (dependency && dependency !== item.name) requires.add(dependency);
        } else if (!specifier.startsWith("@repo/") && !PEERS.has(packageName(specifier))) {
          const name = packageName(specifier);
          const range = reactPkg.dependencies[name];
          if (!range) throw new Error(`${file.path}: "${name}" is not in packages/react/package.json`);
          npm.add(`${name}@${range}`);
        }
      }
    }
    return {
      $schema: ITEM_SCHEMA,
      name: item.name,
      type: item.type,
      title: item.title,
      description: item.description,
      ...(npm.size ? { dependencies: [...npm].sort() } : {}),
      ...(shadcn.size || requires.size
        ? { registryDependencies: [...[...shadcn].sort(), ...[...requires].sort().map(url)] }
        : {}),
      files: files.map((file) => ({
        path: file.path,
        type: item.type,
        content: addStamp(file.path, version, rewriteImports(file, base)),
        target: file.target,
      })),
      meta: { version, base },
    };
  });
}

/** Builds `react/<base>/<item>.json` and `react/<base>/registry.json` for every base. */
export async function buildRegistry({ root, outDir }: BuildOptions) {
  const { version } = JSON.parse(await readFile(join(root, "packages/registry/package.json"), "utf8")) as { version: string };
  await rm(join(outDir, "react"), { recursive: true, force: true });
  const built = {} as Record<Base, RegistryItem[]>;
  for (const base of BASES) {
    const items = (built[base] = await buildBase(root, base, version));
    const dir = join(outDir, "react", base);
    await mkdir(dir, { recursive: true });
    for (const item of items) await writeFile(join(dir, `${item.name}.json`), `${JSON.stringify(item, null, 2)}\n`);
    const index = {
      $schema: REGISTRY_SCHEMA,
      name: "tablewright",
      homepage: new URL(CANONICAL_REGISTRY_URL).origin,
      items: items.map(({ $schema, files, ...item }) => ({
        ...item,
        files: files.map(({ content, ...file }) => file),
      })),
    };
    await writeFile(join(dir, "registry.json"), `${JSON.stringify(index, null, 2)}\n`);
  }
  return built;
}
