import type { RegistryItem } from "@repo/registry/build";
import { CORE_ALIAS, TARGET_COMPONENTS, TARGET_CORE, UI_ALIAS, UTILS_ALIAS } from "@repo/registry/canonical";
import { mapSpecifiers } from "@repo/registry/rewrite";
import { addStamp, normalizeText, parseStamp, shortSha } from "@repo/registry/stamp";
import { randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, posix, relative, resolve, sep } from "node:path";
import { minVersion, satisfies, valid, validRange } from "semver";
import type { TablewrightConfig } from "../project/config";
import { CliError, installCommand, packageName, readJson, type PackageJson, type PackageManager } from "../project/project";
import type { Run } from "../project/run";
import { merge3 } from "../merge/merge";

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

/** Where a registry `target` lands: the install folder it belongs to, the path in the project (relative to its root) and the normalised target. */
function place(target: string, paths: TablewrightConfig["paths"]) {
  // Normalise first: `@lib/tablewright/../../x` must not pass a prefix check made on the raw string.
  const normalized = posix.normalize(target.replaceAll("\\", "/"));
  for (const [prefix, root] of [[TARGET_CORE, paths.core], [TARGET_COMPONENTS, paths.components]] as const) {
    if (normalized.startsWith(`${prefix}/`) && normalized.length > prefix.length + 1) {
      return { root, path: join(root, normalized.slice(prefix.length + 1)), target: normalized };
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

/**
 * What Tablewright wrote last, by item, normalised target and stamp hash: the base of a three-way merge. A target
 * keeps more than one hash while a merge proposal waits, so the file you adopt it as still has its base. Commit it with your code.
 */
const BASE_FILE = ".tablewright/base.json";
type BaseStore = Record<string, Record<string, Record<string, string>>>;
/** Next to your file, never over it: a merge of your edits with the new upstream file. */
export const MERGE_SUFFIX = ".tablewright-merge";

/** No prototype, so an item or target named `__proto__` or `constructor` is plain data. */
const dict = <T>() => Object.create(null) as Record<string, T>;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The saved originals that can be trusted, and the text of the file they came from (`undefined`: none). Nothing
 * invalid reaches a write: a file that is not an object is ignored, and so is every entry whose target leaves the
 * install folders or whose body does not match its hash (a hand-edited body with the stamp kept). No saved original
 * means a whole-file conflict, never a silent loss of your edit.
 */
async function readBaseStore(cwd: string, config: TablewrightConfig, warn?: (message: string) => void) {
  // The project is the root: a `.tablewright` folder that is a symlink out of it is refused.
  await insideRoot(cwd, ".", BASE_FILE);
  const raw = await readIfExists(join(cwd, BASE_FILE));
  const store: BaseStore = dict();
  if (raw === undefined) return { store, raw };
  let json: unknown = null;
  try {
    json = JSON.parse(raw);
  } catch {
    // Not JSON: handled below like any other file that is not an object.
  }
  if (!isRecord(json)) {
    warn?.(`Warning: ${BASE_FILE} is not a JSON object, so it is ignored (no saved originals) and will be rewritten.`);
    return { store, raw };
  }
  let dropped = 0;
  const sound = (sha: string, content: unknown) => {
    const stamp = typeof content === "string" ? parseStamp(content) : null;
    return stamp !== null && stamp.sha === sha && shortSha(stamp.body) === sha;
  };
  const inside = (target: string) => {
    try {
      return place(target, config.paths).target === target;
    } catch {
      return false;
    }
  };
  for (const [item, targets] of Object.entries(json)) {
    for (const [target, hashes] of isRecord(targets) ? Object.entries(targets) : []) {
      const kept = Object.entries(isRecord(hashes) ? hashes : {}).filter(([sha, content]) => inside(target) && sound(sha, content));
      if (!kept.length) dropped++;
      else ((store[item] ??= dict())[target] = Object.fromEntries(kept) as Record<string, string>);
    }
    if (!isRecord(targets)) dropped++;
  }
  if (dropped) warn?.(`Warning: ${BASE_FILE} has ${dropped} invalid entr${dropped > 1 ? "ies" : "y"}, ignored: those files have no saved original.`);
  return { store, raw };
}

/** The items the saved originals know, for items whose files all moved. */
export async function savedItems(cwd: string, config: TablewrightConfig) {
  return Object.keys((await readBaseStore(cwd, config)).store);
}

const sortKeys = (_key: string, value: unknown) =>
  value && typeof value === "object" ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value;

/** `raw` is the file as planning read it. Another run that saved in between wins: its newer state is never overwritten. */
async function writeStore(cwd: string, text: string, raw: string | undefined) {
  const absolute = join(cwd, BASE_FILE);
  const changed = new CliError(`${BASE_FILE} changed while this ran (another tablewright run?), so it was not overwritten. The files above were written: run this again to save their originals.`);
  if (raw === undefined) {
    await mkdir(dirname(absolute), { recursive: true });
    // `wx` fails when the file appeared since planning.
    await writeFile(absolute, text, { flag: "wx" }).catch((error: unknown) => {
      throw (error as NodeJS.ErrnoException).code === "EEXIST" ? changed : error;
    });
  } else {
    if ((await readIfExists(absolute)) !== raw) throw changed;
    await replaceFile(absolute, text, raw);
  }
}

/** `content` (LF, no BOM) in the newline style and BOM of the file it replaces: an update does not turn CRLF into LF. */
const likeFile = (content: string, like: string) => {
  const text = like.includes("\r\n") ? content.replaceAll("\n", "\r\n") : content;
  return like.startsWith("\uFEFF") ? `\uFEFF${text}` : text;
};

/** Creates the proposal with `wx`, or `.1`, `.2`, ... when the name is taken (maybe by one you are resolving): never overwrites. */
async function writeProposal(path: string, content: string, dryRun?: boolean) {
  for (let n = 0; ; n++) {
    const candidate = n ? `${path}.${n}` : path;
    if (dryRun) {
      if (!(await lstat(candidate).then(() => true, () => false))) return candidate;
    } else {
      try {
        await writeFile(candidate, content, { flag: "wx" });
        return candidate;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    }
  }
}

/**
 * - `unchanged`: your file has the upstream body.
 * - `upstream-changed`: you did not edit it, upstream differs: safe to update.
 * - `restamp`: you edited it into exactly the upstream body, so only the stamp is old: `update` rewrites it. Not an update.
 * - `user-edited`: you edited it (or it has no stamp), upstream is what your file came from.
 * - `conflict`: you edited it and upstream changed since: never overwritten, a merge is proposed.
 * - `missing`: you deleted it. `new`: a file you never had.
 */
export type FileState = "unchanged" | "upstream-changed" | "restamp" | "user-edited" | "conflict" | "missing" | "new";

export interface PlannedFile {
  item: string;
  /** The registry target, normalised. */
  target: string;
  /** Path in the project, relative. */
  path: string;
  absolute: string;
  /** Where a merge proposal goes (`conflict` only), before a name that is taken gets `.1`, `.2`, ... */
  proposal?: string;
  /** The upstream file with your aliases and a stamp. */
  content: string;
  existing?: string;
  /** Your file's stamp version, `undefined` when it has none (or the stamp names another registry file). */
  installed?: string;
  /** What Tablewright last wrote and your file came from: by your stamp hash, or, without a stamp, the saved original of the older version. */
  base?: string;
  state: FileState;
}

/** A file an item had and no longer has upstream, that is still in your project. */
export interface RemovedFile {
  item: string;
  path: string;
}

/**
 * Reads the project and classifies every file of `items`. Writes nothing. Every target is checked first:
 * one that escapes (`..`, an absolute path, a symlink out of the install folder) throws, and so do two items that
 * write the same target.
 */
export async function planItems(items: RegistryItem[], config: TablewrightConfig, aliases: UserAliases, cwd: string, warn?: (message: string) => void) {
  const { store, raw } = await readBaseStore(cwd, config, warn);
  const files = new Map<string, PlannedFile>();
  const removed: RemovedFile[] = [];
  for (const item of items) {
    const targets = new Set<string>();
    for (const file of item.files) {
      const { root, path, target } = place(file.target, config.paths);
      targets.add(target);
      const claimed = files.get(path);
      if (claimed) throw new CliError(`${claimed.item} and ${item.name} both write ${path}: a target belongs to one item.`);
      const absolute = await insideRoot(cwd, root, path);
      const upstream = parseStamp(file.content);
      if (!upstream) throw new CliError(`${file.path} in the registry has no stamp.`);
      const content = addStamp(upstream.path, upstream.version, toUserImports(upstream.body, aliases));
      const next = parseStamp(content)!;
      const existing = await readIfExists(absolute);
      const found = existing === undefined ? null : parseStamp(existing);
      // A stamp that names another registry file does not make this file ours to replace.
      const stamp = found?.path === upstream.path ? found : null;
      const saved = store[item.name]?.[target];
      // shortcut: without a stamp, the first saved original that is not the upstream one stands for the version you copied; upgrade if two proposals wait at once.
      const base = stamp ? saved?.[stamp.sha] : found === null && saved ? Object.entries(saved).find(([sha]) => sha !== next.sha)?.[1] ?? saved[next.sha] : undefined;
      // The hash of the upstream body your file came from: it tells whether upstream moved on since.
      const from = stamp ? stamp.sha : base && parseStamp(base)!.sha;
      let state: FileState;
      if (existing === undefined) state = saved ? "missing" : "new";
      else if (stamp && shortSha(stamp.body) === stamp.sha) state = stamp.body === next.body ? "unchanged" : "upstream-changed";
      else if (stamp?.body === next.body) state = "restamp";
      else state = from !== undefined && from !== next.sha ? "conflict" : "user-edited";
      files.set(path, {
        item: item.name,
        target,
        path,
        absolute,
        content,
        existing,
        installed: stamp?.version,
        state,
        ...(state === "conflict" && { proposal: await insideRoot(cwd, root, `${path}${MERGE_SUFFIX}`) }),
        ...(base !== undefined && { base }),
      });
    }
    for (const stored of Object.keys(store[item.name] ?? {})) {
      if (targets.has(stored)) continue;
      const { root, path } = place(stored, config.paths);
      if ((await readIfExists(await insideRoot(cwd, root, path))) !== undefined) removed.push({ item: item.name, path });
      // The file is gone upstream and in your project: nothing is left to remember.
      else delete store[item.name]![stored];
    }
    if (store[item.name] && !Object.keys(store[item.name]!).length) delete store[item.name];
  }
  return { files: [...files.values()], removed, store, raw };
}

export type FileStatus = "wrote" | "updated" | "unchanged" | "skipped" | "proposed" | "missing";

export interface WriteResult {
  path: string;
  status: FileStatus;
  /** `proposed` only: how many regions need you, and the file written. */
  conflicts?: number;
  proposal?: string;
}

export interface WriteOptions {
  /** `update`: a deleted file is not restored and an edited file with upstream changes gets a merge proposal. `add` skips such a file. */
  update?: boolean;
  /** Report what would happen, write nothing. */
  dryRun?: boolean;
  /** Told when `.tablewright/base.json` is not trusted (see `planItems`). */
  warn?: (message: string) => void;
}

/**
 * Writes the files of `items` with the user's import aliases and a stamp of the written body.
 * A file the user edited (or one without a stamp) is never overwritten. Every target is checked before the first write.
 * An update keeps your file's line endings and BOM; the two stamp lines are Tablewright's, so an edit to them is not kept.
 */
export async function writeItems(items: RegistryItem[], config: TablewrightConfig, aliases: UserAliases, cwd: string, options: WriteOptions = {}) {
  const { files, store, raw } = await planItems(items, config, aliases, cwd, options.warn);
  const results: WriteResult[] = [];
  for (const file of files) {
    const { item, target, path, absolute, content, existing, state } = file;
    const upstream = parseStamp(content)!;
    let status: FileStatus;
    let remember = false;
    if (state === "new" || (state === "missing" && !options.update)) {
      status = "wrote";
      if (!options.dryRun) {
        await mkdir(dirname(absolute), { recursive: true });
        // `wx` fails when the file appeared since the read, so a new file never replaces one nobody checked.
        await writeFile(absolute, content, { flag: "wx" });
      }
      remember = true;
    } else if (state === "missing") status = "missing";
    else if (state === "upstream-changed" || state === "restamp") {
      status = "updated";
      if (!options.dryRun) await replaceFile(absolute, likeFile(content, existing!), existing!);
      remember = true;
    } else if (state === "unchanged") {
      status = "unchanged";
      remember = true;
    } else if (state === "conflict" && options.update) {
      const yours = parseStamp(existing!)?.body ?? normalizeText(existing!);
      const merged = merge3(yours, file.base && parseStamp(file.base)!.body, upstream.body);
      // The stamp stays the upstream one, so an adopted proposal that still differs from upstream counts as edited.
      const text = likeFile(content.slice(0, content.length - upstream.body.length) + merged.text, existing!);
      const written = await writeProposal(file.proposal!, text, options.dryRun);
      // Once you adopt the proposal its stamp is the upstream hash: save that upstream file as the base of the next merge.
      ((store[item] ??= dict())[target] ??= dict())[upstream.sha] = content;
      results.push({ path, status: "proposed", conflicts: merged.conflicts, proposal: relative(cwd, written) });
      continue;
    } else {
      status = "skipped";
      // Your file still comes from this very upstream file: that is the base for the next merge.
      remember = state === "user-edited" && file.installed !== undefined;
    }
    if (remember) (store[item] ??= dict())[target] = { [upstream.sha]: content };
    results.push({ path, status });
  }
  const text = `${JSON.stringify(store, sortKeys, 2)}\n`;
  if (!options.dryRun && (raw === undefined ? Object.keys(store).length > 0 : text !== raw)) await writeStore(cwd, text, raw);
  return results;
}

/**
 * An exact version the registry pins means "this version or newer in its major" (`^9.3.1`): a project on 9.4.0 is fine
 * for `9.3.1`, one on 9.2.0 or 10.0.0 is not (an older minor can lack an API the items use). A range is kept as it is.
 */
const requiredRange = (version: string) => (valid(version) ? `^${version}` : version);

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

/** The packages `package.json` does not list yet. */
export async function missingPackages(specs: string[], cwd: string) {
  const pkg = await readJson<PackageJson>(join(cwd, "package.json"));
  const listed = { ...pkg?.dependencies, ...pkg?.devDependencies };
  return specs.filter((spec) => !(packageName(spec) in listed));
}

/** Installs the packages the project does not already list, with the manager its lockfile names. */
export async function installPackages(specs: string[], cwd: string, manager: PackageManager, run: Run) {
  const missing = await missingPackages(specs, cwd);
  if (missing.length) await run(installCommand(manager, missing), { cwd });
  return missing;
}
