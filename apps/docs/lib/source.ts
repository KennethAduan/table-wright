import { loader } from "fumadocs-core/source";
import { metaSchema, pageSchema } from "fumadocs-core/source/schema";
import { applyMdxPreset } from "fumadocs-mdx/config";
import { defineDocs } from "fumadocs-mdx/macro";
import { docsRoute } from "./shared";

const docs = defineDocs({
  dir: "content/docs",
  docs: {
    schema: pageSchema,
    // `npm` code fences become one npm/pnpm/yarn/bun tab group; the choice is remembered and shared by every group.
    mdxOptions: applyMdxPreset({ remarkNpmOptions: { persist: { id: "package-manager" } } }),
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
