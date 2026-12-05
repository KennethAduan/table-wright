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

Status: pre-release. The shadcn registry is live. The \`tablewright\` CLI is not on npm yet (run it from a clone). Only React is supported; the Data Grid and other frameworks are not built.

## Supported shadcn bases

Base UI (\`base\`, default), Radix (\`radix\`) and React Aria (\`aria\`). The registry URL names the base, so run the command for the base the project already has (see components.json or \`shadcn info\`).

## Install

1. Set \`aliases.lib\` (for example \`@/lib\`) in components.json.
2. Find the project's base: \`npx shadcn@latest info\`. Do not guess from the style prefix.
3. Run exactly ONE of the three commands below, the one for that base. Do not run more than one. Use \`pnpm dlx\`, \`yarn dlx\` or \`bunx\` in place of \`npx\` if the project uses that manager.
4. Wrap the app in \`NuqsAdapter\` (for the Next.js App Router: \`import { NuqsAdapter } from "nuqs/adapters/next/app"\` around \`{children}\` in app/layout.tsx).

Base UI (style \`base-nova\`, the default):

\`\`\`bash
npx shadcn@latest add ${siteUrl}/r/react/base/data-table.json
\`\`\`

Radix (style \`radix-nova\`; the legacy styles \`new-york\` and \`default\` are also Radix):

\`\`\`bash
npx shadcn@latest add ${siteUrl}/r/react/radix/data-table.json
\`\`\`

React Aria (style \`aria-nova\`; this one also installs \`@internationalized/date\`):

\`\`\`bash
npx shadcn@latest add ${siteUrl}/r/react/aria/data-table.json
\`\`\`

## First example

${firstExample}

## Docs

${pages}
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
}
