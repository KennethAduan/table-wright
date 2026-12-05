import { createMDX } from "fumadocs-mdx/next";

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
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
