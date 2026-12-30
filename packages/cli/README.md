# tablewright

Copies [Tablewright](https://github.com/KennethAduan/table-wright) Data Tables and Data Grids into your project as source code. You own the files; the CLI tracks upstream changes and merges them without touching what you edited.

Needs Node 22 or newer and a project set up with [shadcn/ui](https://ui.shadcn.com) (Base UI, Radix or React Aria).

Run it with `npx` in your app (Next.js, Vite, TanStack or React Router, with shadcn already initialised). Nothing is added to your dependencies for the CLI itself:

```sh
npx tablewright init              # detect the project, write tablewright.json, copy the core
npx tablewright add data-table    # copy the table and install what it needs
npx tablewright add data-grid     # the same for the Data Grid
npx tablewright list              # items and the versions you have
npx tablewright diff              # what changed upstream since you copied (exit 1: updates exist)
npx tablewright update            # apply it; your edited files stay, a conflict writes a .tablewright-merge file
```

`add data-table` ends with the nuqs adapter step. It prints the exact file and snippet for Next.js (App or Pages Router), plain Vite + React, TanStack Router or Start (file-based root route) and React Router 7/8 framework mode, when there is exactly one root file; for anything else it links the docs. It never edits files.

Options: `--registry <url|folder>`, `--base base|radix|aria` (`init`), `--no-install` (`add`, `update`), `--dry-run` (`update`), `--json` (`diff`), `--cwd <dir>`. Run `npx tablewright --help` for all of them.

A custom `--registry` is trusted like any code you install: its files become your source code. Use only a registry you trust.

MIT
