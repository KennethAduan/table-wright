import { spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readdir, readFile, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bodyOf, buildTestRegistry, makeProject, nextRegistry, removeProjects, repoRoot, setBody } from "../commands/test-project";

// `bun run smoke` points this at the CLI installed from the packed tarball.
const cli = process.env["TABLEWRIGHT_CLI"] ?? join(import.meta.dirname, "../../dist/index.js");
const stub = join(import.meta.dirname, "shadcn-stub.ts");
const tsc = join(import.meta.dirname, "../../node_modules/typescript/bin/tsc");

let registry: string;
let fakeBin: string;
beforeAll(async () => {
  registry = await buildTestRegistry();
  // A package manager that installs nothing: the dependencies are linked into the app below.
  fakeBin = await mkdtemp(join(tmpdir(), "tablewright-bin-"));
  for (const manager of ["bun", "npm", "pnpm", "yarn"]) {
    await writeFile(join(fakeBin, manager), `#!/bin/sh\necho "${manager} $@" >> "$FAKE_PM_LOG"\n`);
    await chmod(join(fakeBin, manager), 0o755);
  }
});
afterAll(async () => {
  await rm(registry, { recursive: true, force: true });
  await rm(fakeBin, { recursive: true, force: true });
  await removeProjects();
});

/** Links the packages a base needs, the way `bun add` would have installed them. */
async function linkPackages(cwd: string, base: string) {
  const modules = join(cwd, "node_modules");
  for (const from of ["packages/react", `packages/ui-${base}`]) {
    const source = join(repoRoot, from, "node_modules");
    for (const entry of await readdir(source)) {
      if (entry === "@repo" || entry.startsWith(".")) continue;
      if (entry.startsWith("@")) {
        await mkdir(join(modules, entry), { recursive: true });
        for (const child of await readdir(join(source, entry))) {
          await symlink(join(source, entry, child), join(modules, entry, child)).catch(() => {});
        }
      } else {
        await mkdir(modules, { recursive: true });
        await symlink(join(source, entry), join(modules, entry)).catch(() => {});
      }
    }
  }
}

const USAGE = `"use client";

import { DataTable } from "@/components/tablewright/data-table/data-table";
import { DataTableActionBar } from "@/components/tablewright/data-table/data-table-action-bar";
import { DataTableAdvancedFilter } from "@/components/tablewright/data-table/data-table-advanced-filter";
import { DataTableColumnHeader } from "@/components/tablewright/data-table/data-table-column-header";
import { DataTablePagination } from "@/components/tablewright/data-table/data-table-pagination";
import { selectColumn } from "@/components/tablewright/data-table/data-table-select-column";
import { DataTableSkeleton } from "@/components/tablewright/data-table/data-table-skeleton";
import { DataTableToolbar } from "@/components/tablewright/data-table/data-table-toolbar";
import { DataTableViewOptions } from "@/components/tablewright/data-table/data-table-view-options";
import { useDataTable, useDataTableQuery, type DataTableColumnDef } from "@/components/tablewright/data-table/use-data-table";
import { evaluate, parse } from "@/lib/tablewright";

interface Task {
  id: string;
  title: string;
  status: string;
}

const columns: DataTableColumnDef<Task>[] = [
  selectColumn<Task>(),
  {
    accessorKey: "title",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Title" />,
    meta: { kind: "text", label: "Title" },
  },
  {
    accessorKey: "status",
    header: "Status",
    meta: { kind: "enum", label: "Status", options: [{ label: "Todo", value: "todo" }] },
  },
];

export function Tasks({ data }: { data: Task[] }) {
  const { table, filters } = useDataTable({ data, columns, mode: "client", getRowId: (task) => task.id });
  const { query } = useDataTableQuery();
  void [query, evaluate, parse, DataTableSkeleton];
  return (
    <>
      <DataTable table={table} actionBar={<DataTableActionBar table={table} />}>
        <DataTableToolbar table={table} filters={filters} searchColumn="title">
          <DataTableAdvancedFilter table={table} filters={filters} />
          <DataTableViewOptions table={table} />
        </DataTableToolbar>
      </DataTable>
      <DataTablePagination table={table} />
    </>
  );
}
`;

const GRID_USAGE = `"use client";

import { DataGrid } from "@/components/tablewright/data-grid/data-grid";
import { useDataGrid, type DataGridColumnDef } from "@/components/tablewright/data-grid/use-data-grid";

interface Person {
  id: string;
  name: string;
}

const columns: DataGridColumnDef<Person>[] = [
  { accessorKey: "name", header: "Name", meta: { editor: "text" } },
];
const getRowId = (person: Person) => person.id;

export function People({ data }: { data: Person[] }) {
  const grid = useDataGrid({ data, columns, getRowId, onCellsEdit: () => {} });
  return <DataGrid grid={grid} label="People" />;
}
`;

function cliRun(cwd: string, args: string[], env: Record<string, string>, from = registry) {
  return spawnSync(process.execPath, [cli, ...args, "--cwd", cwd, "--registry", from], {
    encoding: "utf8",
    env: { ...process.env, ...env, PATH: `${fakeBin}:${process.env["PATH"]}` },
  });
}

describe.each([
  ["base", "base-nova"],
  ["radix", "radix-nova"],
  ["aria", "aria-nova"],
  ["radix", "new-york"],
])("temp Next app, %s base (style %s)", (base, style) => {
  it("runs init and add data-table and data-grid, then type-checks", async () => {
    const cwd = await makeProject({ style });
    const env = {
      TABLEWRIGHT_SHADCN: JSON.stringify([process.execPath, stub]),
      STUB_BASE: base,
      STUB_STYLE: style,
      STUB_REPO: repoRoot,
      STUB_UI_DIR: join(cwd, "src/components/ui"),
      FAKE_PM_LOG: join(cwd, "pm.log"),
    };
    const init = cliRun(cwd, ["init"], env);
    expect(init.status, init.stderr + init.stdout).toBe(0);
    expect(JSON.parse(await readFile(join(cwd, "tablewright.json"), "utf8")).base).toBe(base);

    const added = cliRun(cwd, ["add", "data-table", "data-table-advanced-filter", "data-grid"], env);
    expect(added.status, added.stderr + added.stdout).toBe(0);
    // The package manager was asked for the packages, and shadcn for the components.
    expect(await readFile(join(cwd, "pm.log"), "utf8")).toMatch(/^bun add .*@tanstack\/react-table@9\.3\.1/m);
    expect(added.stdout).toContain("added shadcn components");
    expect(await readFile(join(cwd, "pm.log"), "utf8")).toMatch(/^bun add .*@tanstack\/react-virtual@3\.14\.26/m);

    await linkPackages(cwd, base);
    await writeFile(join(cwd, "src/app/tasks.tsx"), USAGE);
    await writeFile(join(cwd, "src/app/people.tsx"), GRID_USAGE);
    await writeFile(
      join(cwd, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          target: "ES2022",
          lib: ["dom", "dom.iterable", "esnext"],
          module: "esnext",
          moduleResolution: "bundler",
          jsx: "react-jsx",
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          paths: { "@/*": ["./src/*"] },
        },
        include: ["src"],
      }),
    );
    const check = spawnSync(process.execPath, [tsc, "--noEmit", "-p", cwd], { encoding: "utf8" });
    expect(check.status, check.stdout + check.stderr).toBe(0);

    // The check is not vacuous: it sees the copied files and fails on a type error in them.
    const file = join(cwd, "src/components/tablewright/data-table/page-sizes.ts");
    await writeFile(file, `${await readFile(file, "utf8")}\nexport const broken: number = "text";\n`);
    const broken = spawnSync(process.execPath, [tsc, "--noEmit", "-p", cwd], { encoding: "utf8" });
    expect(broken.status).not.toBe(0);
    expect(broken.stdout).toContain("page-sizes.ts");
  });
});

async function initialized(layout = true) {
  const cwd = await makeProject();
  if (layout) await writeFile(join(cwd, "src/app/layout.tsx"), "export default function Layout() {}\n");
  const env = {
    TABLEWRIGHT_SHADCN: JSON.stringify([process.execPath, stub]),
    STUB_BASE: "base",
    STUB_REPO: repoRoot,
    STUB_UI_DIR: join(cwd, "src/components/ui"),
    FAKE_PM_LOG: join(cwd, "pm.log"),
  };
  expect(cliRun(cwd, ["init"], env).status).toBe(0);
  return { cwd, env };
}

describe("nuqs adapter step", () => {
  it("is printed by add data-table for a Next App Router app, and not by add data-grid", async () => {
    const { cwd, env } = await initialized();
    const grid = cliRun(cwd, ["add", "data-grid"], env);
    expect(grid.status, grid.stderr + grid.stdout).toBe(0);
    expect(grid.stdout).not.toContain("NuqsAdapter");

    const table = cliRun(cwd, ["add", "data-table"], env);
    expect(table.status, table.stderr + table.stdout).toBe(0);
    expect(table.stdout).toContain("In src/app/layout.tsx:");
    expect(table.stdout).toContain('import { NuqsAdapter } from "nuqs/adapters/next/app";');
    // The CLI prints the step; it does not edit the layout.
    expect(await readFile(join(cwd, "src/app/layout.tsx"), "utf8")).toBe("export default function Layout() {}\n");
  });

  it("links the docs when there is no layout file to point at", async () => {
    const { cwd, env } = await initialized(false);
    const table = cliRun(cwd, ["add", "data-table"], env);
    expect(table.status, table.stderr + table.stdout).toBe(0);
    expect(table.stdout).toContain("https://table-wright.vercel.app/docs/installation#add-the-nuqs-adapter");
    expect(table.stdout).not.toContain("In src/app/layout.tsx:");
  });

  it("links the docs for a Next app that also has a Pages Router page", async () => {
    const { cwd, env } = await initialized();
    await mkdir(join(cwd, "src/pages"), { recursive: true });
    await writeFile(join(cwd, "src/pages/about.tsx"), "export default function About() {}\n");
    const table = cliRun(cwd, ["add", "data-table"], env);
    expect(table.status, table.stderr + table.stdout).toBe(0);
    expect(table.stdout).toContain("https://table-wright.vercel.app/docs/installation#add-the-nuqs-adapter");
    expect(table.stdout).not.toContain("In src/app/layout.tsx:");
  });
});

describe("options a command does not support", () => {
  it("add --dry-run stops before it writes anything", async () => {
    const { cwd, env } = await initialized();
    const added = cliRun(cwd, ["add", "data-table", "--dry-run"], env);
    expect(added.status).toBe(1);
    expect(added.stderr).toContain("--dry-run is for update");
    expect(added.stdout).toBe("");
    await expect(readdir(join(cwd, "src/components/tablewright"))).rejects.toThrow();
    // `update --dry-run` is still allowed.
    expect(cliRun(cwd, ["update", "--dry-run"], env).stderr).not.toContain("--dry-run is for");
  });

  it("names the commands an option is for", () => {
    const base = cliRun(process.cwd(), ["list", "--base", "radix"], {});
    expect(base.status).toBe(1);
    expect(base.stderr).toContain("--base is for init");
    expect(cliRun(process.cwd(), ["init", "--no-install"], {}).stderr).toContain("--no-install is for add, update");
    // `diff` exits 2 on an error, so a bad option there is 2 too.
    const diff = cliRun(process.cwd(), ["diff", "--dry-run"], {});
    expect(diff.status).toBe(2);
    expect(diff.stderr).toContain("--dry-run is for update");
  });
});

describe("--cwd", () => {
  it("finds the lockfile of a monorepo root from a relative --cwd", async () => {
    const root = await mkdtemp(join(tmpdir(), "tablewright-mono-"));
    try {
      const app = await makeProject();
      await mkdir(join(root, "apps/other"), { recursive: true });
      await rename(app, join(root, "apps/web"));
      await rm(join(root, "apps/web/bun.lock"));
      await writeFile(join(root, "pnpm-lock.yaml"), "");
      const log = join(root, "pm.log");
      const env = { ...process.env, TABLEWRIGHT_SHADCN: JSON.stringify([process.execPath, stub]), STUB_BASE: "base", STUB_REPO: repoRoot, STUB_UI_DIR: join(root, "apps/web/src/components/ui"), FAKE_PM_LOG: log, PATH: `${fakeBin}:${process.env["PATH"]}` };
      // `../web` never reaches the root when it is walked as it is written.
      for (const command of [["init"], ["add", "use-data-table"]]) {
        const result = spawnSync(process.execPath, [cli, ...command, "--cwd", "../web", "--registry", registry], { cwd: join(root, "apps/other"), encoding: "utf8", env });
        expect(result.status, result.stderr + result.stdout).toBe(0);
      }
      expect(await readFile(log, "utf8")).toMatch(/^pnpm add /m);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

describe.each(["base", "radix", "aria"])("update from registry 0.1.0 to 0.2.0, %s base", (base) => {
  it("reports with exit codes, updates what you did not edit and proposes a merge for what you did", async () => {
    // The fake package manager installs nothing, so the packages `add` asks for are listed here, as a real install would.
    const dependencies = { next: "16.3.8", react: "19.2.8", "react-dom": "19.2.8", "@tanstack/react-table": "9.3.1", nuqs: "2.10.3", "lucide-react": "1.87.0", ...(base === "aria" && { "@internationalized/date": "3.12.4" }) };
    const cwd = await makeProject({ style: `${base}-nova`, dependencies });
    const env = {
      TABLEWRIGHT_SHADCN: JSON.stringify([process.execPath, stub]),
      STUB_BASE: base,
      STUB_REPO: repoRoot,
      STUB_UI_DIR: join(cwd, "src/components/ui"),
      FAKE_PM_LOG: join(cwd, "pm.log"),
    };
    expect(cliRun(cwd, ["init"], env).status).toBe(0);
    expect(cliRun(cwd, ["add", "data-table"], env).status).toBe(0);
    const upToDate = cliRun(cwd, ["diff"], env);
    expect(upToDate.status, upToDate.stdout + upToDate.stderr).toBe(0);
    expect(upToDate.stdout).toContain("Nothing to update.");

    const next = await nextRegistry(
      registry,
      (items) => {
        for (const name of ["data-table.tsx", "data-table-toolbar.tsx"]) {
          const file = items["data-table"]!.files.find((candidate) => candidate.path.endsWith(`/${name}`))!;
          setBody(file, `// upstream 0.2.0\n${bodyOf(file)}`);
        }
      },
      { base: base as "base" },
    );
    const folder = join(cwd, "src/components/tablewright/data-table");
    const toolbar = join(folder, "data-table-toolbar.tsx");
    await writeFile(toolbar, `${await readFile(toolbar, "utf8")}// mine\n`);

    const pending = cliRun(cwd, ["diff"], env, next);
    expect(pending.status).toBe(1);
    expect(pending.stdout).toContain("2 files can be updated");
    const json = JSON.parse(cliRun(cwd, ["diff", "--json"], env, next).stdout) as { updates: boolean; files: { path: string; state: string }[] };
    expect(json.updates).toBe(true);
    expect(json.files.map(({ path, state }) => [path.split("/").at(-1), state])).toEqual([
      ["data-table.tsx", "upstream-changed"],
      ["data-table-toolbar.tsx", "conflict"],
    ]);

    const dry = cliRun(cwd, ["update", "--dry-run"], env, next);
    expect(dry.status, dry.stderr).toBe(0);
    expect(await readFile(join(folder, "data-table.tsx"), "utf8")).not.toContain("upstream 0.2.0");

    const updated = cliRun(cwd, ["update"], env, next);
    expect(updated.status, updated.stderr + updated.stdout).toBe(0);
    expect(await readFile(join(folder, "data-table.tsx"), "utf8")).toContain("// upstream 0.2.0\n");
    expect(await readFile(toolbar, "utf8")).toMatch(/\/\/ mine\n$/);
    const proposal = await readFile(`${toolbar}.tablewright-merge`, "utf8");
    expect(proposal).toContain("// upstream 0.2.0\n");
    expect(proposal).toContain("// mine\n");
    expect(updated.stdout).toContain("no conflicts");

    // The merge waits for you: still an update. Once you take it, nothing is left.
    expect(cliRun(cwd, ["diff"], env, next).status).toBe(1);
    await rename(`${toolbar}.tablewright-merge`, toolbar);
    const done = cliRun(cwd, ["diff"], env, next);
    expect(done.status, done.stdout).toBe(0);
  });
});

describe("exit codes", () => {
  it("diff exits 2 on an error, update exits 1", async () => {
    const empty = await makeProject();
    const diff = spawnSync(process.execPath, [cli, "diff", "--cwd", empty], { encoding: "utf8" });
    expect(diff.status).toBe(2);
    expect(diff.stderr).toContain("tablewright.json not found");
    expect(spawnSync(process.execPath, [cli, "update", "--cwd", empty], { encoding: "utf8" }).status).toBe(1);
  });

  it("a bad argument is an error: exit 2 for diff, 1 for the other commands", async () => {
    for (const [args, status] of [[["diff", "--bogus"], 2], [["diff", "--registry"], 2], [["--bogus", "diff"], 2], [["update", "--bogus"], 1], [["--bogus"], 1]] as const) {
      const run = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
      expect(run.status, args.join(" ")).toBe(status);
      expect(run.stderr, args.join(" ")).toContain("Run `tablewright --help`");
    }
  });
});
