import { loader } from "fumadocs-core/source";
import { metaSchema, pageSchema } from "fumadocs-core/source/schema";
import { defineDocs } from "fumadocs-mdx/macro";
import { docsRoute } from "./shared";

const docs = defineDocs({
  dir: "content/docs",
  docs: { schema: pageSchema },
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
