import { createRelativeLink } from "fumadocs-ui/mdx";
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  ViewOptionsPopover,
} from "fumadocs-ui/layouts/docs/page";
import { TOC, TOCProvider } from "fumadocs-ui/layouts/docs/page/slots/toc";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CopyMarkdownButton } from "@/components/copy-markdown-button";
import { DocsTocPopover } from "@/components/docs-toc-popover";
import { getMDXComponents } from "@/components/mdx";
import { githubUrl, siteUrl } from "@/lib/shared";
import { source } from "@/lib/source";

export default async function Page(props: PageProps<"/docs/[[...slug]]">) {
  const { slug } = await props.params;
  const page = source.getPage(slug);
  if (!page) notFound();

  const MDX = page.data.body;
  const markdownUrl = `${page.url}.md`;
  return (
    <DocsPage
      toc={page.data.toc}
      full={page.data.full}
      // One highlighted section, and a mobile bar whose name does not carry the scroll progress.
      tableOfContent={{ single: true }}
      slots={{ toc: { provider: TOCProvider, main: TOC, popover: DocsTocPopover } }}
      // A top-level page's breadcrumb would only repeat its own title.
      breadcrumb={{ enabled: (slug?.length ?? 0) > 1 }}
    >
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <div className="flex flex-row flex-wrap items-center gap-2 border-b pt-2 pb-6">
        <CopyMarkdownButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover
          markdownUrl={markdownUrl}
          // The AI apps open the public page, not the address of a local server.
          pageUrl={`${siteUrl}${page.url}`}
          githubUrl={`${githubUrl}/blob/main/apps/docs/content/docs/${encodeURI(page.path)}`}
        />
      </div>
      <DocsBody>
        <MDX components={getMDXComponents({ a: createRelativeLink(source, page) })} />
      </DocsBody>
    </DocsPage>
  );
}

export function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(
  props: PageProps<"/docs/[[...slug]]">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const page = source.getPage(slug);
  if (!page) notFound();
  return { title: page.data.title, description: page.data.description };
}
