import { renderPlaceholder } from "fumadocs-core/mdx-plugins/remark-llms.runtime";
import { replaceSource, type Stringifier } from "fumadocs-core/mdx-plugins/stringifier";
import { siteUrl } from "./shared";

/** Live demos: the build leaves a placeholder that `docsMarkdown` turns into a link to the live page. */
export const demos = ["DocsDemo", "DocsGridDemo", "FirstTable"];
/** Interactive parts and redirect helpers that mean nothing in plain Markdown. */
const hidden = new Set(["AgentPrompt", "OldInstallHashes", "OpenBaseTab"]);

/** The loose shape of an mdast node this plugin reads. */
interface Node {
  type: string;
  name?: string | null;
  url?: string;
  attributes?: { type: string; name?: string; value?: unknown }[];
  children?: Node[];
  position?: { start: { offset?: number }; end: { offset?: number } };
}
type Target = Parameters<typeof replaceSource>[1];

const absolute = (url: string) => (/^\/(?!\/)/.test(url) ? `${siteUrl}${url}` : url);
const attr = (node: Node, name: string) => {
  const value = node.attributes?.find((a) => a.type === "mdxJsxAttribute" && a.name === name)?.value;
  return typeof value === "string" ? value : undefined;
};
const quote = (text: string) => text.split("\n").map((line) => (line ? `> ${line}` : ">")).join("\n");

/** A navigation card as a list item: the title links to the card's page, the description follows. */
const card = (node: Node, s: Stringifier) => {
  const title = attr(node, "title") ?? "";
  const href = attr(node, "href");
  const description = s.inner(node as Target).replace(/\s+/g, " ").trim();
  return `- ${href ? `[${title}](${absolute(href)})` : title}${description ? `: ${description}` : ""}`;
};

/**
 * Remark plugin for the processed Markdown (`getText("processed")`, the page's `.md` URL and `/llms-full.txt`). It
 * works on the MDX tree, so code, protocol-relative URLs and attribute values are never mistaken for syntax:
 * tabs, steps and accordion items become plain sections, a callout a blockquote, cards a list of links, and
 * `/docs/...` link destinations absolute. Runs before `remarkLLMs`, which applies these edits.
 */
export function remarkMarkdownExport() {
  return (tree: Node, file: Parameters<typeof replaceSource>[0]) => {
    const edit = (node: Node, text: Parameters<typeof replaceSource>[2]) => replaceSource(file, node as Target, text, "markdown");
    const labelled = (node: Node, label: string | undefined) =>
      edit(node, (s) => (label === undefined ? s.inner(node as Target) : `**${label}**\n\n${s.inner(node as Target)}`));

    const visit = (node: Node) => {
      node.children?.forEach(visit);
      const { type, name } = node;
      if (type === "mdxJsxFlowElement" || type === "mdxJsxTextElement") {
        if (name && hidden.has(name)) edit(node, "");
        else if (name === "Tab") labelled(node, attr(node, "value"));
        else if (name === "Accordion") labelled(node, attr(node, "title"));
        else if (name === "Tabs" || name === "Steps" || name === "Step" || name === "Accordions") labelled(node, undefined);
        else if (name === "Card") edit(node, (s) => card(node, s));
        else if (name === "Cards") edit(node, (s) => (node.children ?? []).filter((c) => c.name === "Card").map((c) => card(c, s)).join("\n"));
        else if (name === "Callout") {
          edit(node, (s) => {
            const title = attr(node, "title");
            return quote(`${title ? `**${title}**\n\n` : ""}${s.inner(node as Target)}`);
          });
        }
      } else if (type === "link" || type === "definition") {
        edit(node, (s) => {
          const raw = s.stringify(node as Target);
          const start = node.position?.start.offset;
          const after = node.children?.at(-1)?.position?.end.offset;
          if (type === "definition") return raw.replace(/^(\[[^\]]*\]:\s*<?)(\/(?!\/))/, `$1${siteUrl}$2`);
          // shortcut: a link over several lines keeps its relative URL, rewrite it if one ever shows up.
          if (start === undefined || raw.includes("\n")) return raw;
          const at = (after ?? start + 1) - start;
          return raw.slice(0, at) + raw.slice(at).replace(/^(\]\(\s*<?)(\/(?!\/))/, `$1${siteUrl}$2`);
        });
      }
    };
    visit(tree);
  };
}

/** The Markdown of a docs page as a reader outside the site needs it: each demo is a link to the live page. */
export function docsMarkdown(text: string, pageUrl: string) {
  return renderPlaceholder(text, Object.fromEntries(demos.map((name) => [name, async () => `[Live demo](${pageUrl})`])));
}
