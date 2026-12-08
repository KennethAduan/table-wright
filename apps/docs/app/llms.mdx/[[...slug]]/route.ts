import { notFound } from "next/navigation";
import { docsLlms } from "@/lib/source";

export const revalidate = false;

// `next.config.js` rewrites `/docs/<page>.md` here.
export async function GET(_req: Request, ctx: RouteContext<"/llms.mdx/[[...slug]]">) {
  const { slug = [] } = await ctx.params;
  return (await docsLlms.serve(`/${slug.join("/")}`)) ?? notFound();
}

export async function generateStaticParams() {
  return (await docsLlms.files())
    .filter((path) => path.endsWith(".md"))
    .map((path) => ({ slug: path.slice(1).split("/") }));
}
