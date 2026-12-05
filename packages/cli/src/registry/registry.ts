import type { RegistryItem } from "@repo/registry/build";
import { CANONICAL_REGISTRY_URL, type Base } from "@repo/registry/canonical";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CliError, assertComponentName, assertPackageSpec, packageName } from "../project/project";

/** The registry has no such file: an unknown item, as opposed to an unreachable registry. */
class NotFoundError extends CliError {}

const isUrl = (value: string) => /^https?:\/\//.test(value);

const MAX_REDIRECTS = 5;
/** `new URL(...).hostname` keeps the brackets of an IPv6 address. */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** https only. Plain http is for a registry on this machine (tests, local servers). */
function assertSecure(url: URL, original: URL) {
  const local = url.protocol === "http:" && LOOPBACK.has(url.hostname) && original.protocol === "http:";
  if (url.protocol !== "https:" && !local) {
    throw new CliError(`Refusing ${url.href}: a remote registry must use https (http is allowed for localhost only).`);
  }
}

/** Follows redirects by hand, so every hop is checked: a registry cannot send the CLI to plain http. */
async function secureFetch(first: string) {
  const original = new URL(first);
  let url = original;
  for (let hops = 0; ; hops++) {
    assertSecure(url, original);
    const response = await fetch(url, { redirect: "manual" }).catch((error: Error) => {
      throw new CliError(`Could not reach ${url.href}: ${error.message}`);
    });
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) return response;
    if (hops === MAX_REDIRECTS) throw new CliError(`${first} redirected more than ${MAX_REDIRECTS} times.`);
    url = new URL(location, url);
  }
}

/** Reads `<registry>/<path>`. `registry` is an https URL (http on localhost), a `file://` URL or a folder. */
export async function fetchJson<T>(registry: string, path: string, cwd: string): Promise<T> {
  if (isUrl(registry)) {
    const url = `${registry.replace(/\/$/, "")}/${path}`;
    const response = await secureFetch(url);
    if (!response.ok) throw new (response.status === 404 ? NotFoundError : CliError)(`${url} returned ${response.status}.`);
    return (await response.json()) as T;
  }
  const file = join(registry.startsWith("file://") ? fileURLToPath(registry) : resolve(cwd, registry), path);
  const text = await readFile(file, "utf8").catch(() => {
    throw new NotFoundError(`Could not read ${file}.`);
  });
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new CliError(`${file} is not valid JSON.`);
  }
}

export interface Resolved {
  /** Dependencies first. */
  items: RegistryItem[];
  /** shadcn components, by name. */
  components: string[];
  /** npm packages as `name@version`. */
  packages: string[];
}

/** Fetches the items and everything they depend on. Dependencies between Tablewright items are canonical URLs; they are read from `registry` instead. */
export async function resolveItems(names: string[], options: { registry: string; base: Base; cwd: string }): Promise<Resolved> {
  const { registry, base, cwd } = options;
  const seen = new Set<string>();
  const items: RegistryItem[] = [];
  const components = new Set<string>();
  const packages = new Map<string, string>();

  async function visit(path: string, requested?: string) {
    if (seen.has(path)) return;
    seen.add(path);
    const item = await fetchJson<RegistryItem>(registry, path, cwd).catch((error: unknown) => {
      if (requested && error instanceof NotFoundError) {
        throw new CliError(`Unknown item "${requested}" for the ${base} base. Run \`tablewright list\` to see the items.`);
      }
      throw error;
    });
    for (const dependency of item.registryDependencies ?? []) {
      if (!isUrl(dependency)) {
        assertComponentName(dependency);
        components.add(dependency);
      } else if (dependency.startsWith(`${CANONICAL_REGISTRY_URL}/`)) await visit(dependency.slice(CANONICAL_REGISTRY_URL.length + 1));
      else throw new CliError(`${item.name} depends on ${dependency}, which is not a Tablewright registry URL.`);
    }
    for (const spec of item.dependencies ?? []) {
      assertPackageSpec(spec);
      packages.set(packageName(spec), spec);
    }
    items.push(item);
  }

  for (const name of names) {
    if (!/^[a-z0-9-]+$/.test(name)) throw new CliError(`"${name}" is not an item name.`);
    await visit(`react/${base}/${name}.json`, name);
  }
  return { items, components: [...components].sort(), packages: [...packages.values()].sort() };
}
