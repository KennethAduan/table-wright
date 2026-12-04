/** @type {import('next').NextConfig} */
const nextConfig = {
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@repo/ui", "@tablewright/core", "@tablewright/react"],
};

export default nextConfig;
