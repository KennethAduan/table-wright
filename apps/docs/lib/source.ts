import { llms, loader } from "fumadocs-core/source";
import { metaSchema, pageSchema } from "fumadocs-core/source/schema";
import { applyMdxPreset } from "fumadocs-mdx/config";
import { defineDocs } from "fumadocs-mdx/macro";
import { demos, docsMarkdown, remarkMarkdownExport } from "./markdown";
import { docsRoute, siteUrl } from "./shared";

const docs = defineDocs({
  dir: "content/docs",
  docs: {
    schema: pageSchema,
    // `npm` code fences become one npm/pnpm/yarn/bun tab group; the choice is remembered and shared by every group.
    mdxOptions: applyMdxPreset({ remarkNpmOptions: { persist: { id: "package-manager" } }, remarkPlugins: [remarkMarkdownExport] }),
    // Each page's Markdown for `/docs/<page>.md` and `/llms-full.txt` (`getText("processed")`).
    postprocess: { includeProcessedMarkdown: { output: "string", mdxAsPlaceholder: demos } },
  },
  meta: { schema: metaSchema },
});

export const source = loader({
  baseUrl: docsRoute,
  source: docs.toFumadocsSource(),
  plugins: [
    {
      name: "tablewright:overview",
      // A folder's own page would repeat the folder name as its first child.
      transformPageTree: {
        file(node, filePath) {
          if (filePath?.includes("/") && filePath.endsWith("index.mdx")) node.name = "Overview";
          return node;
        },
      },
    },
  ],
});

/** Every docs page as Markdown: `/docs/<page>.md` and `/llms-full.txt`. */
export const docsLlms = llms(source, {
  renderPage: async (page) => {
    const url = `${siteUrl}${page.url}`;
    return `# ${page.data.title}\n\nSource: ${url}\n\n${await docsMarkdown(await page.data.getText("processed"), url)}`;
  },
});
