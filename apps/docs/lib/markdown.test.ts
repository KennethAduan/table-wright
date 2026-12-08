import { createProcessor } from "@mdx-js/mdx";
import { remarkLLMs } from "fumadocs-core/mdx-plugins/remark-llms";
import { VFile } from "vfile";
import { describe, expect, it } from "vitest";
import { demos, docsMarkdown, remarkMarkdownExport } from "./markdown";
import { siteUrl } from "./shared";

const page = `${siteUrl}/docs/example`;

/** The page's Markdown as the build produces it: the same plugins, in the same order, then the demo links. */
async function markdown(source: string) {
  const file = new VFile({ value: source, path: "example.mdx", data: { unstable_runtimeOutputs: true } });
  await createProcessor({
    remarkPlugins: [remarkMarkdownExport, [remarkLLMs, { _data: true, output: "string", mdxAsPlaceholder: demos }]],
  }).process(file);
  return docsMarkdown(file.data.markdown as string, page);
}

describe("remarkMarkdownExport", () => {
  it("turns each tab into a labelled section with its code fence", async () => {
    const md = await markdown(`<Tabs groupId="base" persist items={["Base UI","Radix"]}>
<Tab value="Base UI">
\`\`\`ts
add base
\`\`\`
</Tab>

<Tab value="Radix">
\`\`\`ts
add radix
\`\`\`
</Tab>
</Tabs>`);
    expect(md).toBe("**Base UI**\n\n```ts\nadd base\n```\n\n**Radix**\n\n```ts\nadd radix\n```\n");
  });

  it("unwraps steps and labels accordion items", async () => {
    const md = await markdown(
      ["<Steps>", "<Step>", "### One", "", "<Accordions>", '<Accordion title="More">', "text", "</Accordion>", "</Accordions>", "</Step>", "</Steps>"].join("\n"),
    );
    expect(md).toBe("### One\n\n**More**\n\ntext\n");
  });

  it("replaces a demo with a link to the live page and drops the other interactive parts", async () => {
    const md = await markdown("Below:\n\n<DocsDemo />\n\n<AgentPrompt />\n\nEnd");
    expect(md).toBe(`Below:\n\n[Live demo](${page})\n\nEnd\n`);
  });

  it("makes cards a list of links and a callout a blockquote", async () => {
    const md = await markdown(`<Cards>
  <Card title="Install" href="/docs/installation">
    Run one command.
  </Card>
  <Card title="Web" href="https://example.com">
    Elsewhere.
  </Card>
</Cards>

<Callout title="Before you start">
  Wrap the app, see [Installation](/docs/installation).

  \`\`\`ts
  const a = 1;
  \`\`\`
</Callout>`);
    expect(md).toBe(
      [
        `- [Install](${siteUrl}/docs/installation): Run one command.`,
        "- [Web](https://example.com): Elsewhere.",
        "",
        "> **Before you start**",
        ">",
        `> Wrap the app, see [Installation](${siteUrl}/docs/installation).`,
        ">",
        "> ```ts",
        "> const a = 1;",
        "> ```",
        "",
      ].join("\n"),
    );
  });

  it("makes link and definition destinations absolute, and nothing else", async () => {
    const md = await markdown("[a](/docs/a#b) [b](https://x.dev) [c](//cdn.example.com/c.js) [d][ref]\n\n[ref]: /docs/ref");
    expect(md).toBe(`[a](${siteUrl}/docs/a#b) [b](https://x.dev) [c](//cdn.example.com/c.js) [d][ref]\n\n[ref]: ${siteUrl}/docs/ref\n`);
  });

  it("leaves literal examples alone: inline code and fences (MDX has no indented code)", async () => {
    const source = [
      "Write `[x](/docs/x)` in Markdown.",
      "",
      "~~~text",
      "[y](/docs/y)",
      "~~~~text",
      "<Step>",
      "~~~",
      "",
      "```md",
      "<Card title=\"C\" href=\"/docs/c\" />",
      "```",
    ].join("\n");
    expect(await markdown(source)).toBe(`${source}\n`);
  });

  it("is not fooled by a `>` inside a quoted attribute", async () => {
    const md = await markdown('<Tabs items={["a > b"]}>\n<Tab value="a > b">\ntext\n</Tab>\n</Tabs>');
    expect(md).toBe("**a > b**\n\ntext\n");
  });
});
