/** @type {import('next').NextConfig} */
const nextConfig = {
  // Workspace packages ship TypeScript source.
  transpilePackages: [
    "@repo/ui-base",
    "@repo/ui-radix",
    "@repo/ui-aria",
    "@tablewright/core",
    "@tablewright/react",
  ],
  redirects: async () => [{ source: "/", destination: "/base", permanent: false }],
};

export default nextConfig;
