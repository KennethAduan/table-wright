import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { source } from "@/lib/source";
import { appName, siteUrl } from "@/lib/shared";

export const revalidate = false;

export async function GET() {
  // The same files the Data Table page shows, so the two cannot drift.
  const read = (name: string) => readFile(join(process.cwd(), "examples/data-table", name), "utf8");
  const [table, pageFile] = await Promise.all([read("minimal-table.tsx"), read("page.tsx")]);
  const firstExample = `components/tasks-table.tsx:\n\n\`\`\`tsx\n${table}\`\`\`\n\napp/tasks/page.tsx:\n\n\`\`\`tsx\n${pageFile}\`\`\`\n\nThe app must be wrapped in \`NuqsAdapter\` (step 4 above) and in Next.js the table needs the \`<Suspense>\` boundary shown (Vite, TanStack and React Router do not). Sorting Title writes \`?sort=title.asc\`.`;

  const pages = source
    .getPages()
    .map((page) => `- [${page.data.title}](${siteUrl}${page.url}): ${page.data.description ?? ""}`)
    .join("\n");

  return new Response(
    `# ${appName}

> Data tables you own for React: a framework-agnostic TypeScript core and hand-written, native-<table> UI that you copy into your project. Page, page size, sort and filters live in the URL.

Status: released (v0.1). The shadcn registry is live. The \`tablewright\` CLI is on npm (\`npx tablewright init\`, then \`npx tablewright add data-table\`). React is supported on Next.js, Vite (no router), TanStack Router, TanStack Start and React Router v7 (framework mode). CI runs the Next.js App Router and one fixture each for the others; nuqs calls its TanStack Router adapter experimental. There is no Pages Router fixture, and React Router v8 is guidance only, not a fixture. Vue, Svelte and other frameworks are not built. The Data Grid has a keyboard-only end-to-end suite and axe checks in CI; a local script (\`bun run bench\`, not run in CI) measures scroll, edit and paste with its own stated criteria. Its numbers are local measurements, not a claim that the spec's performance budgets are met.

## Supported shadcn bases

Base UI (\`base\`, default), Radix (\`radix\`) and React Aria (\`aria\`). The registry URL names the base, so run the command for the base the project already has (read \`config.base\` in \`npx shadcn@latest info --json\`).

## Install

1. Set \`aliases.lib\` (for example \`@/lib\`) in components.json.
2. Find the project's base: run \`npx shadcn@latest info --json\` and read \`config.base\`. It is \`base\`, \`radix\` or \`aria\`, and each value is the base of one command below. Do not guess from the style name.
3. Run exactly ONE of the three commands below, the one for that base. Do not run more than one. Use \`pnpm dlx\`, \`yarn dlx\` or \`bunx\` in place of \`npx\` if the project uses that manager.
4. Wrap the app in \`NuqsAdapter\`, once, with the adapter for the project's setup (code for each is in ${siteUrl}/docs/installation.md):
   - Next.js App Router: \`nuqs/adapters/next/app\` around \`{children}\` in app/layout.tsx. Pages Router: \`nuqs/adapters/next/pages\` around \`<Component />\` in pages/_app.tsx.
   - Vite (React, no router): \`nuqs/adapters/react\` around \`<App />\` in src/main.tsx.
   - TanStack Router: \`nuqs/adapters/tanstack-router\` around \`<Outlet />\` in src/routes/__root.tsx. TanStack Start: the same adapter around \`{children}\` inside \`<body>\` of the root route's shellComponent.
   - React Router v7 framework mode: \`nuqs/adapters/react-router/v7\` around \`<Outlet />\` in app/root.tsx (v8: \`.../v8\`).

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

## shadcn MCP and the \`@tablewright\` namespace

There is no Tablewright MCP server. The shadcn MCP server (\`npx shadcn@latest mcp init --client claude\`; clients: claude, cursor, vscode, codex, opencode) works with this registry once components.json has a \`@tablewright\` entry. One URL cannot serve every project (shadcn's \`{style}\` expands to the style name, such as \`base-nova\`, not to the base), so add ONE of these three examples (a complete, valid \`components.json\` fragment each; merge it into the existing file, do not paste two). Use the one for \`config.base\` from \`npx shadcn@latest info --json\`:

Base UI (\`config.base\` is \`base\`):

\`\`\`json
{ "registries": { "@tablewright": "${siteUrl}/r/react/base/{name}.json" } }
\`\`\`

Radix (\`config.base\` is \`radix\`):

\`\`\`json
{ "registries": { "@tablewright": "${siteUrl}/r/react/radix/{name}.json" } }
\`\`\`

React Aria (\`config.base\` is \`aria\`):

\`\`\`json
{ "registries": { "@tablewright": "${siteUrl}/r/react/aria/{name}.json" } }
\`\`\`

Set \`aliases.lib\` first (install step 1). Then \`npx shadcn@latest search @tablewright --query data-table\`, \`view @tablewright/data-table\` and \`add @tablewright/data-table\` work, as do the MCP tools. Items: core, use-data-table, data-table, data-table-advanced-filter, use-data-grid, data-grid. Installs through shadcn carry no version stamp, so the Tablewright CLI's diff and update do not apply to them. Guide: ${siteUrl}/docs/installation/ai-agents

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
