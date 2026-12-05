import { spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readdir, readFile, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildTestRegistry, makeProject, removeProjects, repoRoot } from "../commands/test-project";

const cli = join(import.meta.dirname, "../../dist/index.js");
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

function cliRun(cwd: string, args: string[], env: Record<string, string>) {
  return spawnSync(process.execPath, [cli, ...args, "--cwd", cwd, "--registry", registry], {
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
  it("runs init and add data-table, then type-checks", async () => {
    const cwd = await makeProject({ style });
    const env = {
      TABLEWRIGHT_SHADCN: JSON.stringify([process.execPath, stub]),
      STUB_BASE: base,
      STUB_REPO: repoRoot,
      STUB_UI_DIR: join(cwd, "src/components/ui"),
      FAKE_PM_LOG: join(cwd, "pm.log"),
    };
    const init = cliRun(cwd, ["init"], env);
    expect(init.status, init.stderr + init.stdout).toBe(0);
    expect(JSON.parse(await readFile(join(cwd, "tablewright.json"), "utf8")).base).toBe(base);

    const added = cliRun(cwd, ["add", "data-table", "data-table-advanced-filter"], env);
    expect(added.status, added.stderr + added.stdout).toBe(0);
    // The package manager was asked for the packages, and shadcn for the components.
    expect(await readFile(join(cwd, "pm.log"), "utf8")).toMatch(/^bun add .*@tanstack\/react-table@9\.3\.1/m);
    expect(added.stdout).toContain("added shadcn components");

    await linkPackages(cwd, base);
    await writeFile(join(cwd, "src/app/tasks.tsx"), USAGE);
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
