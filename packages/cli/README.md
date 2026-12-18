# tablewright

Copies [Tablewright](https://github.com/KennethAduan/table-wright) Data Tables and Data Grids into your project as source code. You own the files; the CLI tracks upstream changes and merges them without touching what you edited.

Needs Node 22 or newer and a project set up with [shadcn/ui](https://ui.shadcn.com) (Base UI, Radix or React Aria).

The CLI is **not on npm yet**, so `npx tablewright` does not work today. Build it from a clone and run its entry file (it reads the live registry by default):

```sh
git clone https://github.com/KennethAduan/table-wright
cd table-wright && bun install
(cd packages/cli && bun run build)
TW_CLI="$PWD/packages/cli/dist/index.js"   # absolute, so it still works after `cd`

cd ../your-app                             # Next.js, Vite, TanStack or React Router; shadcn already initialised
node "$TW_CLI" init                        # detect the project, write tablewright.json, copy the core
node "$TW_CLI" add data-table              # copy the table and install what it needs
node "$TW_CLI" add data-grid               # the same for the Data Grid
node "$TW_CLI" list                        # items and the versions you have
node "$TW_CLI" diff                        # what changed upstream since you copied (exit 1: updates exist)
node "$TW_CLI" update                      # apply it; a file you edited gets a .tablewright-merge file
```

`add data-table` ends with the nuqs adapter step. It prints the exact file and snippet for Next.js (App or Pages Router), plain Vite + React, TanStack Router or Start (file-based root route) and React Router 7/8 framework mode, when there is exactly one root file; for anything else it links the docs. It never edits files.

After the npm release, `npx tablewright <command>` replaces `node "$TW_CLI" <command>`.

Options: `--registry <url|folder>`, `--base base|radix|aria` (`init`), `--no-install` (`add`, `update`), `--dry-run` (`update`), `--json` (`diff`), `--cwd <dir>`. Run `tablewright --help` for all of them.

A custom `--registry` is trusted like any code you install: its files become your source code. Use only a registry you trust.

MIT
