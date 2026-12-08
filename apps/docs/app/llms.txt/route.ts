import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { source } from "@/lib/source";
import { appName, siteUrl } from "@/lib/shared";

export const revalidate = false;

export async function GET() {
  // The same files the Data Table page shows, so the two cannot drift.
  const read = (name: string) => readFile(join(process.cwd(), "examples/data-table", name), "utf8");
  const [table, pageFile] = await Promise.all([read("minimal-table.tsx"), read("page.tsx")]);
  const firstExample = `components/tasks-table.tsx:\n\n\`\`\`tsx\n${table}\`\`\`\n\napp/tasks/page.tsx:\n\n\`\`\`tsx\n${pageFile}\`\`\`\n\nThe app must be wrapped in \`NuqsAdapter\` (step 4 above) and the table needs the \`<Suspense>\` boundary shown. Sorting Title writes \`?sort=title.asc\`.`;

  const pages = source
    .getPages()
    .map((page) => `- [${page.data.title}](${siteUrl}${page.url}): ${page.data.description ?? ""}`)
    .join("\n");

  return new Response(
    `# ${appName}

> Data tables you own for React: a framework-agnostic TypeScript core and hand-written, native-<table> UI that you copy into your project. Page, page size, sort and filters live in the URL.

Status: pre-release. The shadcn registry is live. The \`tablewright\` CLI is not on npm yet (run it from a clone). Only React is supported; other frameworks are not built. The Data Grid has a keyboard-only end-to-end suite and axe checks in CI; a local script (\`bun run bench\`, not run in CI) measures scroll, edit and paste with its own stated criteria. Its numbers are local measurements, not a claim that the spec's performance budgets are met.

## Supported shadcn bases

Base UI (\`base\`, default), Radix (\`radix\`) and React Aria (\`aria\`). The registry URL names the base, so run the command for the base the project already has (read \`config.base\` in \`npx shadcn@latest info --json\`).

## Install

1. Set \`aliases.lib\` (for example \`@/lib\`) in components.json.
2. Find the project's base: run \`npx shadcn@latest info --json\` and read \`config.base\`. It is \`base\`, \`radix\` or \`aria\`, and each value is the base of one command below. Do not guess from the style name.
3. Run exactly ONE of the three commands below, the one for that base. Do not run more than one. Use \`pnpm dlx\`, \`yarn dlx\` or \`bunx\` in place of \`npx\` if the project uses that manager.
4. Wrap the app in \`NuqsAdapter\` (for the Next.js App Router: \`import { NuqsAdapter } from "nuqs/adapters/next/app"\` around \`{children}\` in app/layout.tsx).

Base UI (\`config.base\` is \`base\`, the default; style \`base-nova\`):

\`\`\`bash
npx shadcn@latest add ${siteUrl}/r/react/base/data-table.json
\`\`\`

Radix (\`config.base\` is \`radix\`; style \`radix-nova\`, and the legacy styles \`new-york\` and \`default\` are also Radix):

\`\`\`bash
npx shadcn@latest add ${siteUrl}/r/react/radix/data-table.json
\`\`\`

React Aria (\`config.base\` is \`aria\`; style \`aria-nova\`; this one also installs \`@internationalized/date\`):

\`\`\`bash
npx shadcn@latest add ${siteUrl}/r/react/aria/data-table.json
\`\`\`

## Data Grid

For spreadsheet-style editing (keyboard navigation, range selection, inline editors, copy, paste, a context menu) use the Data Grid instead of the Data Table. It is a virtualized \`role="grid"\`, with no URL state and no \`NuqsAdapter\`. Install it with the command for the project's base, the same way as above, with \`data-grid.json\` in place of \`data-table.json\`:

\`\`\`bash
npx shadcn@latest add ${siteUrl}/r/react/<base>/data-grid.json
\`\`\`

\`<base>\` is \`base\`, \`radix\` or \`aria\`. Use \`useDataGrid({ data, columns, getRowId, onCellsEdit })\` with \`<DataGrid grid={grid} />\`. A column is editable when its \`meta.editor\` is \`text\`, \`number\`, \`select\`, \`date\` or \`checkbox\`. The grid owns no data: write each edit from \`onCellsEdit\` into your rows, matching by \`rowId\`. Sorting, filtering, paging and right-to-left are not supported. Guide: ${siteUrl}/docs/data-grid

## First example

${firstExample}

## Docs

Every page below is also plain Markdown at its URL plus \`.md\` (for example \`${siteUrl}/docs/installation.md\`; the docs index is \`${siteUrl}/docs.md\`). All pages in one file: ${siteUrl}/llms-full.txt

${pages}
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
}
