# tablewright

Copies [Tablewright](https://github.com/KennethAduan/table-wright) Data Tables into your project as source code. You own the files; the CLI tracks upstream changes and merges them without touching what you edited.

Needs Node 22 or newer and a project set up with [shadcn/ui](https://ui.shadcn.com) (Base UI, Radix or React Aria).

```sh
npx tablewright init             # detect the project, write tablewright.json, copy the core
npx tablewright add data-table   # copy the table and install what it needs
npx tablewright list             # items and the versions you have
npx tablewright diff             # what changed upstream since you copied (exit 1: updates exist)
npx tablewright update           # apply it; a file you edited gets a .tablewright-merge file
```

Options: `--registry <url|folder>`, `--base base|radix|aria` (`init`), `--no-install` (`add`, `update`), `--dry-run` (`update`), `--json` (`diff`), `--cwd <dir>`. Run `tablewright --help` for all of them.

A custom `--registry` is trusted like any code you install: its files become your source code. Use only a registry you trust.

MIT
