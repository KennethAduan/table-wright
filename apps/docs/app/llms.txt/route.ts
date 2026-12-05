import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { source } from "@/lib/source";
import { appName, siteUrl } from "@/lib/shared";

export const revalidate = false;

export async function GET() {
  // The same file the Data Table page shows, so the two cannot drift.
  const example = await readFile(join(process.cwd(), "examples/data-table/minimal-table.tsx"), "utf8");
  const firstExample = `\`\`\`tsx\n${example}\`\`\`\nNeeds \`NuqsAdapter\` around the app and a \`<Suspense>\` around the table. Sorting Title writes \`?sort=title.asc\`.`;

  const pages = source
    .getPages()
    .map((page) => `- [${page.data.title}](${siteUrl}${page.url}): ${page.data.description ?? ""}`)
    .join("\n");

  return new Response(
    `# ${appName}

> Data tables you own for React: a framework-agnostic TypeScript core and hand-written, native-<table> UI that you copy into your project. Page, page size, sort and filters live in the URL.

Status: pre-release. The shadcn registry is live. The \`tablewright\` CLI is not on npm yet (run it from a clone). Only React is supported; the Data Grid and other frameworks are not built.

## Supported shadcn bases

Base UI (\`base\`, default), Radix (\`radix\`) and React Aria (\`aria\`). The base is the one shadcn resolves from components.json; legacy styles \`new-york\` and \`default\` are Radix.

## Install

Set \`aliases.lib\` (for example \`@/lib\`) in components.json, then run the command for your base:

\`\`\`bash
bunx shadcn@latest add ${siteUrl}/r/react/base/data-table.json
bunx shadcn@latest add ${siteUrl}/r/react/radix/data-table.json
bunx shadcn@latest add ${siteUrl}/r/react/aria/data-table.json
\`\`\`

## First example

${firstExample}

## Docs

${pages}
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
}
