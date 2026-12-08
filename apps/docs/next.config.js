import { createMDX } from "fumadocs-mdx/next";

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // `/docs/<page>.md` is the page as Markdown (the docs index is `/docs.md`).
  rewrites: async () => [
    { source: "/docs.md", destination: "/llms.mdx/docs.md" },
    { source: "/docs/:path*.md", destination: "/llms.mdx/docs/:path*.md" },
  ],
  // Workspace packages ship TypeScript source.
  transpilePackages: [
    "@repo/ui-base",
    "@repo/ui-radix",
    "@repo/ui-aria",
    "@tablewright/core",
    "@tablewright/react",
  ],
};

export default withMDX(nextConfig);
