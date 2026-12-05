import type { RegistryItem } from "@repo/registry/build";
import { CORE_ALIAS, TARGET_COMPONENTS, TARGET_CORE, UI_ALIAS, UTILS_ALIAS } from "@repo/registry/canonical";
import { mapSpecifiers } from "@repo/registry/rewrite";
import { addStamp, isEdited, normalizeText, parseStamp } from "@repo/registry/stamp";
import { randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, posix, relative, resolve, sep } from "node:path";
import { major, minVersion, satisfies, valid, validRange } from "semver";
import type { TablewrightConfig } from "../project/config";
import { CliError, installCommand, packageName, readJson, type PackageJson, type PackageManager } from "../project/project";
import type { Run } from "../project/run";

/** The aliases of the user's own project, from `components.json` and `tablewright.json`. */
export interface UserAliases {
  ui: string;
  utils: string;
  core: string;
}

export async function readUserAliases(cwd: string, config: TablewrightConfig): Promise<UserAliases> {
  const components = await readJson<{ aliases?: { components?: string; ui?: string; utils?: string } }>(join(cwd, "components.json"));
  const aliases = components?.aliases;
  if (!aliases?.components || !aliases.utils) throw new CliError("components.json not found or has no aliases. Run `npx shadcn@latest init` first.");
  return { ui: aliases.ui ?? `${aliases.components}/ui`, utils: aliases.utils, core: config.aliases.core };
}

/** The registry writes shadcn's default names; the user's project may use others. */
function toUserImports(body: string, aliases: UserAliases) {
  return mapSpecifiers(body, (specifier) => {
    if (specifier === UTILS_ALIAS) return aliases.utils;
    if (specifier === UI_ALIAS || specifier.startsWith(`${UI_ALIAS}/`)) return aliases.ui + specifier.slice(UI_ALIAS.length);
    if (specifier === CORE_ALIAS) return aliases.core;
    return specifier;
  });
}

/** Where a registry `target` lands: the install folder it belongs to, and the path in the project (relative to its root). */
function place(target: string, paths: TablewrightConfig["paths"]) {
  // Normalise first: `@lib/tablewright/../../x` must not pass a prefix check made on the raw string.
  const normalized = posix.normalize(target.replaceAll("\\", "/"));
  for (const [prefix, root] of [[TARGET_CORE, paths.core], [TARGET_COMPONENTS, paths.components]] as const) {
    if (normalized.startsWith(`${prefix}/`) && normalized.length > prefix.length + 1) {
      return { root, path: join(root, normalized.slice(prefix.length + 1)) };
    }
  }
  throw new CliError(`Refusing the target "${target}": a file must stay inside ${TARGET_CORE}/ or ${TARGET_COMPONENTS}/.`);
}

/** `@lib/tablewright/x.ts` (shadcn's placeholder, as the registry writes it) to the folder in `tablewright.json`. */
export const destination = (target: string, paths: TablewrightConfig["paths"]) => place(target, paths).path;

/** `realpath` of the deepest part of `path` that exists, with the missing rest added back. A dangling symlink is an error. */
async function realpathOfDeepest(path: string) {
  const missing: string[] = [];
  for (let dir = path; ; dir = dirname(dir)) {
    try {
      return join(await realpath(dir), ...missing.reverse());
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      if (await lstat(dir).then(() => true, () => false)) throw new CliError(`${dir} is a symlink that leads nowhere.`);
      missing.push(basename(dir));
    }
  }
}

/** The absolute path of `path`, if no symlink in it leads out of `root`. A symlink you made to the install folder itself is fine. */
async function insideRoot(cwd: string, root: string, path: string) {
  const inside = relative(await realpathOfDeepest(resolve(cwd, root)), await realpathOfDeepest(resolve(cwd, path)));
  if (inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    throw new CliError(`Refusing to write ${path}: a symlink leads out of ${root}.`);
  }
  return resolve(cwd, path);
}

/** `undefined` only when the file does not exist: any other error (no permission, not a folder) stops the install. */
export async function readIfExists(path: string) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new CliError(`Could not read ${path}: ${(error as Error).message}`);
  }
}

/**
 * Replaces `absolute` through a temp file in the same folder, so a hard link to the old file keeps its content
 * and a symlink is never followed. The old file is checked again right before the rename.
 * shortcut: a process that swaps the file between that check and the rename still wins; a local race needs
 * openat-style anchoring, so add it only if the CLI ever runs in a folder other users can write to.
 */
async function replaceFile(absolute: string, content: string, before: string) {
  const { mode, isSymbolicLink } = await lstat(absolute).then((stat) => ({ mode: stat.mode, isSymbolicLink: stat.isSymbolicLink() }));
  if (isSymbolicLink) throw new CliError(`Refusing to update ${absolute}: it is a symlink. Replace it with a real file or delete it.`);
  const temp = join(dirname(absolute), `.tablewright-${randomUUID()}.tmp`);
  await writeFile(temp, content, { flag: "wx", mode: mode & 0o777 });
  try {
    const now = await lstat(absolute);
    if (now.isSymbolicLink() || (await readIfExists(absolute)) !== before) throw new CliError(`${absolute} changed while it was being updated. Run this again.`);
    await rename(temp, absolute);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

export type FileStatus = "wrote" | "updated" | "unchanged" | "skipped";

/**
 * Writes the files of `items` with the user's import aliases and a stamp of the written body.
 * A file the user edited (or one without a stamp) is never overwritten. Every target is checked before the first write.
 */
export async function writeItems(items: RegistryItem[], config: TablewrightConfig, aliases: UserAliases, cwd: string) {
  const planned = new Map<string, { file: RegistryItem["files"][number]; absolute: string }>();
  for (const file of items.flatMap((item) => item.files)) {
    const { root, path } = place(file.target, config.paths);
    if (!planned.has(path)) planned.set(path, { file, absolute: await insideRoot(cwd, root, path) });
  }
  const results: { path: string; status: FileStatus }[] = [];
  for (const [path, { file, absolute }] of planned) {
    const upstream = parseStamp(file.content);
    if (!upstream) throw new CliError(`${file.path} in the registry has no stamp.`);
    const content = addStamp(upstream.path, upstream.version, toUserImports(upstream.body, aliases));
    const existing = await readIfExists(absolute);
    let status: FileStatus = "wrote";
    if (existing !== undefined) status = isEdited(existing) ? "skipped" : normalizeText(existing) === content ? "unchanged" : "updated";
    if (status === "wrote") {
      await mkdir(dirname(absolute), { recursive: true });
      // `wx` fails when the file appeared since the read, so a new file never replaces one nobody checked.
      await writeFile(absolute, content, { flag: "wx" });
    } else if (status === "updated") {
      await replaceFile(absolute, content, existing!);
    }
    results.push({ path, status });
  }
  return results;
}

/** An exact version the registry pins means "this major": a project on 9.4.0 is fine for `9.3.1`. A range is kept as it is. */
const requiredRange = (version: string) => (valid(version) ? `${major(version)}.x` : version);

const quote = (arg: string, platform: NodeJS.Platform) => (platform === "win32" ? `"${arg}"` : `'${arg}'`);

/**
 * Stops when a package the project already lists is outside the version the items need (a v8 TanStack Table
 * under a hook written for v9). Nothing is replaced: the user upgrades it. The installed version is the one in
 * `node_modules`, or the lowest version the range in `package.json` allows.
 */
export async function assertCompatible(specs: string[], cwd: string, manager: PackageManager, platform: NodeJS.Platform = process.platform) {
  const pkg = await readJson<PackageJson>(join(cwd, "package.json"));
  const listed = { ...pkg?.dependencies, ...pkg?.devDependencies };
  for (const spec of specs) {
    const name = packageName(spec);
    const range = listed[name];
    if (range === undefined) continue;
    const required = spec.slice(name.length + 1);
    const actual = (await readJson<{ version?: string }>(join(cwd, "node_modules", name, "package.json")))?.version;
    const installed = actual ?? (validRange(range) ? minVersion(range)?.version : undefined);
    // `workspace:*`, `catalog:` and the like have no version to compare.
    if (installed && valid(installed) && !satisfies(installed, requiredRange(required), { includePrerelease: true })) {
      const command = installCommand(manager, [spec]);
      command[command.length - 1] = quote(spec, platform);
      throw new CliError(
        `${name} ${actual ?? range} is installed, but these items need ${spec}. Tablewright does not change your dependencies: ` +
          `upgrade it yourself (\`${command.join(" ")}\`), check your code, then run this again.`,
      );
    }
  }
}

/** Installs the packages the project does not already list, with the manager its lockfile names. */
export async function installPackages(specs: string[], cwd: string, manager: PackageManager, run: Run) {
  const pkg = await readJson<PackageJson>(join(cwd, "package.json"));
  const listed = { ...pkg?.dependencies, ...pkg?.devDependencies };
  const missing = specs.filter((spec) => !(packageName(spec) in listed));
  if (missing.length) await run(installCommand(manager, missing), { cwd });
  return missing;
}
