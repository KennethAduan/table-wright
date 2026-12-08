import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { nuqsAdapterNotice, nuqsAdapterStep } from "./nuqs-adapter";

const run = (dependencies: Record<string, string>, paths: string[] = [], nextConfig?: string) =>
  nuqsAdapterStep({
    pkg: { dependencies },
    has: (path) => paths.some((existing) => existing === path || existing.startsWith(`${path}/`)),
    isFile: (path) => paths.includes(path),
    nextConfig,
  });
const step = (...args: Parameters<typeof run>) => {
  const found = run(...args);
  return found && [found.file, found.importPath];
};
const next = { next: "16.3.8" };

describe("nuqsAdapterStep", () => {
  it("Next.js App Router with the create-next-app config", () => {
    const config = 'import type { NextConfig } from "next";\n\nconst nextConfig: NextConfig = {\n  /* config options here */\n};\n\nexport default nextConfig;\n';
    expect(step(next, ["src/app/layout.tsx"], config)).toEqual(["src/app/layout.tsx", "nuqs/adapters/next/app"]);
    const js = "/** @type {import('next').NextConfig} */\nconst nextConfig = {};\n\nexport default nextConfig;\n";
    expect(step(next, ["app/layout.js"], js)).toEqual(["app/layout.js", "nuqs/adapters/next/app"]);
  });

  it("Next.js App Router, with and without src/", () => {
    expect(step(next, ["app/layout.tsx"])).toEqual(["app/layout.tsx", "nuqs/adapters/next/app"]);
    expect(step(next, ["src/app/layout.jsx"])).toEqual(["src/app/layout.jsx", "nuqs/adapters/next/app"]);
  });

  it("Next.js uses the root app/ and pages/ over src/ when both exist", () => {
    expect(step(next, ["app/layout.tsx", "src/app/layout.tsx"])).toEqual(["app/layout.tsx", "nuqs/adapters/next/app"]);
    expect(step(next, ["pages/_app.tsx", "src/pages/_app.tsx"])).toEqual(["pages/_app.tsx", "nuqs/adapters/next/pages"]);
  });

  it("Next.js Pages Router, with and without src/", () => {
    expect(step(next, ["pages/index.tsx", "pages/_app.tsx"])).toEqual(["pages/_app.tsx", "nuqs/adapters/next/pages"]);
    expect(step(next, ["src/pages/index.tsx", "src/pages/_app.jsx"])).toEqual(["src/pages/_app.jsx", "nuqs/adapters/next/pages"]);
  });

  it("falls back to the docs whenever the file is not certain", () => {
    // Any pages/ next to app/, even API-only or a nested _legacy route.
    expect(step(next, ["app/layout.tsx", "pages/about.tsx"])).toBeUndefined();
    expect(step(next, ["app/layout.tsx", "pages/api/hello.ts"])).toBeUndefined();
    expect(step(next, ["app/layout.tsx", "pages/_legacy/about.tsx"])).toBeUndefined();
    expect(step(next, ["src/app/layout.tsx", "src/pages/index.tsx", "src/pages/_app.tsx"])).toBeUndefined();
    // Two candidate files, or custom page extensions.
    expect(step(next, ["app/layout.js", "app/layout.tsx"])).toBeUndefined();
    expect(step(next, ["app/layout.js"], "module.exports = { pageExtensions: ['js'] }")).toBeUndefined();
    // A config that may set page extensions from another file.
    expect(step(next, ["src/app/layout.tsx"], 'import shared from "./shared.mjs";\nexport default shared;')).toBeUndefined();
    expect(step(next, ["src/app/layout.tsx"], "module.exports = require('./shared');")).toBeUndefined();
    expect(step(next, ["src/app/layout.tsx"], "export default { ...shared };")).toBeUndefined();
    // A folder named like the root file is not a root file.
    expect(step(next, ["src/app/layout.tsx/page.tsx", "src/app/(site)/layout.tsx"])).toBeUndefined();
    // No root file.
    expect(step(next, ["app/(shop)/layout.tsx", "app/(shop)/page.tsx"])).toBeUndefined();
    expect(step(next, ["pages/index.tsx"])).toBeUndefined();
    expect(step(next)).toBeUndefined();
  });

  it("falls back to the docs for every non-Next.js app", () => {
    expect(step({ "@tanstack/react-router": "1.0.0" }, ["src/routes/__root.tsx"])).toBeUndefined();
    expect(step({ "react-router": "7.1.0", "@react-router/dev": "7.1.0" }, ["app/root.tsx"])).toBeUndefined();
    expect(step({ react: "19.0.0", vite: "7.0.0" }, ["src/main.tsx"])).toBeUndefined();
    expect(step({ react: "19.0.0" })).toBeUndefined();
  });
});

describe("nuqsAdapterNotice", () => {
  const dirs: string[] = [];
  afterEach(async () => void (await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))));

  async function project(dependencies: Record<string, string>, files: Record<string, string>) {
    const cwd = await mkdtemp(join(tmpdir(), "tablewright-nuqs-"));
    dirs.push(cwd);
    for (const [path, content] of Object.entries({ "package.json": JSON.stringify({ dependencies }), ...files })) {
      await mkdir(dirname(join(cwd, path)), { recursive: true });
      await writeFile(join(cwd, path), content);
    }
    return cwd;
  }

  const docs = "https://table-wright.vercel.app/docs/installation#add-the-nuqs-adapter";
  const layout = "export default function Layout() {}";

  it("prints the import line, the file and a snippet", async () => {
    const notice = await nuqsAdapterNotice(await project(next, { "src/app/layout.tsx": layout }));
    expect(notice).toContain("In src/app/layout.tsx:");
    expect(notice).toContain('  import { NuqsAdapter } from "nuqs/adapters/next/app";');
    expect(notice).toContain("<NuqsAdapter>{children}</NuqsAdapter>");
    expect(notice).toContain("If your app is not wrapped in NuqsAdapter yet");
  });

  it("prints the Pages Router step", async () => {
    expect(await nuqsAdapterNotice(await project(next, { "pages/index.tsx": "", "pages/_app.tsx": "" }))).toContain('In pages/_app.tsx:\n  import { NuqsAdapter } from "nuqs/adapters/next/pages";');
  });

  it("links the docs for a hybrid Next.js app, custom page extensions, other routers and an unknown project", async () => {
    expect(await nuqsAdapterNotice(await project(next, { "app/layout.tsx": layout, "pages/about.tsx": "" }))).toContain(docs);
    expect(await nuqsAdapterNotice(await project(next, { "app/layout.js": layout, "next.config.mjs": "export default { pageExtensions: ['js'] }" }))).toContain(docs);
    expect(await nuqsAdapterNotice(await project({ "react-router": "7.1.0" }, { "src/main.tsx": "" }))).toContain(docs);
    expect(await nuqsAdapterNotice(await project({ react: "19.0.0" }, {}))).toContain(docs);
  });
});
