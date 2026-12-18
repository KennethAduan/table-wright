import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { nuqsAdapterNotice, nuqsAdapterStep, type ProjectFacts } from "./nuqs-adapter";

const run = (dependencies: Record<string, string>, paths: string[] = [], nextConfig?: string, extra: Partial<ProjectFacts> = {}) =>
  nuqsAdapterStep({
    pkg: { dependencies },
    has: (path) => paths.some((existing) => existing === path || existing.startsWith(`${path}/`)),
    isFile: (path) => paths.includes(path),
    nextConfig,
    ...extra,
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

  it("plain Vite + React (no router): the entry is the one module script in index.html", () => {
    const vite: Record<string, string> = { react: "19.2.8", vite: "8.4.4" };
    const html = (src: string) => `<body><div id="root"></div><script type="module" src="${src}"></script></body>`;
    const go = (paths: string[], indexHtml?: string, deps = vite) => step(deps, paths, undefined, { indexHtml });
    expect(go(["index.html", "src/main.tsx"], html("/src/main.tsx"))).toEqual(["src/main.tsx", "nuqs/adapters/react"]);
    expect(go(["index.html", "src/main.jsx"], html("./src/main.jsx?v=1"))).toEqual(["src/main.jsx", "nuqs/adapters/react"]);
    // The entry is whatever index.html names.
    expect(go(["index.html", "src/index.tsx"], html("/src/index.tsx"))).toEqual(["src/index.tsx", "nuqs/adapters/react"]);
    // Entry file missing or a folder, outside src, or not code.
    expect(go(["index.html", "src/main.tsx"], html("/src/bootstrap.tsx"))).toBeUndefined();
    expect(go(["index.html", "src/main.tsx/index.tsx"], html("/src/main.tsx"))).toBeUndefined();
    expect(go(["index.html", "main.tsx"], html("/main.tsx"))).toBeUndefined();
    expect(go(["index.html", "src/main.css"], html("/src/main.css"))).toBeUndefined();
    expect(go(["index.html", "src/main.tsx"], html("https://cdn.example.com/main.js"))).toBeUndefined();
    // Two module scripts, a commented-out one counts for nothing, a classic script is not an entry, none at all.
    expect(go(["index.html", "src/main.tsx", "src/other.tsx"], `${html("/src/main.tsx")}${html("/src/other.tsx")}`)).toBeUndefined();
    expect(go(["index.html", "src/main.tsx", "src/old.tsx"], `<!-- <script type="module" src="/src/old.tsx"></script> -->${html("/src/main.tsx")}`)).toEqual(["src/main.tsx", "nuqs/adapters/react"]);
    expect(go(["index.html", "src/main.tsx"], '<script src="/src/main.tsx"></script>')).toBeUndefined();
    expect(go(["index.html", "src/main.tsx"], "<body></body>")).toBeUndefined();
    // No index.html (a Vite-based framework, not a SPA).
    expect(go(["src/main.tsx"])).toBeUndefined();
    // A router this step does not cover.
    expect(go(["index.html", "src/main.tsx"], html("/src/main.tsx"), { ...vite, wouter: "3.7.0" })).toBeUndefined();
    // Not Vite, or not React.
    expect(go(["index.html", "src/main.tsx"], html("/src/main.tsx"), { react: "19.2.8" })).toBeUndefined();
    expect(go(["index.html", "src/main.tsx"], html("/src/main.tsx"), { vite: "8.4.4" })).toBeUndefined();
  });

  it("TanStack Router with a file-based root route", () => {
    const router = { react: "19.2.8", "@tanstack/react-router": "1.171.0", vite: "8.4.4" };
    expect(step(router, ["index.html", "src/main.tsx", "src/routes/__root.tsx"])).toEqual(["src/routes/__root.tsx", "nuqs/adapters/tanstack-router"]);
    expect(run(router, ["src/routes/__root.tsx"])?.snippet).toContain("<Outlet />");
    // Code-based routes have no root file, and two root files are not certain.
    expect(step(router, ["index.html", "src/main.tsx"])).toBeUndefined();
    expect(step(router, ["src/routes/__root.tsx", "src/routes/__root.jsx"])).toBeUndefined();
    expect(step(router, ["src/routes/__root.tsx/index.tsx"])).toBeUndefined();
  });

  it("TanStack Start: the root route's shell", () => {
    const start = { react: "19.2.8", "@tanstack/react-router": "1.171.0", "@tanstack/react-start": "1.170.1" };
    expect(step(start, ["src/routes/__root.tsx"])).toEqual(["src/routes/__root.tsx", "nuqs/adapters/tanstack-router"]);
    expect(run(start, ["src/routes/__root.tsx"])?.snippet).toContain("<Scripts />");
    expect(step(start, ["src/router.tsx"])).toBeUndefined();
  });

  it("React Router framework mode: app/root.tsx, with the adapter for its major version", () => {
    const framework = { react: "19.2.8", "react-router": "7.18.8", "@react-router/dev": "7.18.8" };
    expect(step(framework, ["app/root.tsx", "app/routes.ts"])).toEqual(["app/root.tsx", "nuqs/adapters/react-router/v7"]);
    expect(step({ ...framework, "react-router": "^7.1.0" }, ["app/root.tsx"])).toEqual(["app/root.tsx", "nuqs/adapters/react-router/v7"]);
    expect(step({ ...framework, "react-router": "^8.5.5", "@react-router/dev": "^8.5.5" }, ["app/root.jsx"])).toEqual(["app/root.jsx", "nuqs/adapters/react-router/v8"]);
    // The installed version wins over the declared range; a range over several majors, or a dev package on another major, is not certain.
    expect(step({ ...framework, "react-router": "^7 || ^8", "@react-router/dev": "^8" }, ["app/root.tsx"])).toBeUndefined();
    expect(step({ ...framework, "react-router": "^7 || ^8", "@react-router/dev": "^8" }, ["app/root.tsx"], undefined, { installedReactRouter: "8.5.5" })).toEqual(["app/root.tsx", "nuqs/adapters/react-router/v8"]);
    expect(step({ ...framework, "react-router": ">=7", "@react-router/dev": ">=7" }, ["app/root.tsx"])).toBeUndefined();
    expect(step({ ...framework, "react-router": "^7.1.0", "@react-router/dev": "^8.0.0" }, ["app/root.tsx"])).toBeUndefined();
    expect(step({ ...framework, "react-router": "^7.1.0", "@react-router/dev": "^7.2.0" }, ["app/root.tsx"])).toEqual(["app/root.tsx", "nuqs/adapters/react-router/v7"]);
    // Library or data mode (no @react-router/dev) owns `main`, so the docs say where. So does a version nobody can read, or v6.
    expect(step({ react: "19.2.8", "react-router": "7.18.8", vite: "8.4.4" }, ["index.html", "src/main.tsx", "app/root.tsx"])).toBeUndefined();
    expect(step({ ...framework, "react-router": "latest" }, ["app/root.tsx"])).toBeUndefined();
    expect(step({ ...framework, "react-router": "6.30.0" }, ["app/root.tsx"])).toBeUndefined();
    // No root file, or two of them.
    expect(step(framework, ["app/routes.ts"])).toBeUndefined();
    expect(step(framework, ["app/root.tsx", "app/root.js"])).toBeUndefined();
  });

  it("falls back to the docs for ambiguous or unsupported setups", () => {
    const files = ["index.html", "src/main.tsx", "src/routes/__root.tsx", "app/root.tsx"];
    // React Router library mode in a Vite app, Remix, or two routers at once.
    expect(step({ react: "19.2.8", vite: "8.4.4", "react-router-dom": "6.30.0" }, files)).toBeUndefined();
    expect(step({ react: "19.2.8", vite: "8.4.4", "@remix-run/react": "2.17.0" }, files)).toBeUndefined();
    expect(step({ react: "19.2.8", "@tanstack/react-router": "1.171.0", "react-router": "7.18.8", "@react-router/dev": "7.18.8" }, files)).toBeUndefined();
    // Next.js wins over everything else it has next to it, as before.
    expect(step({ ...next, vite: "8.4.4", react: "19.2.8" }, ["index.html", "src/main.tsx"])).toBeUndefined();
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

  it("prints the Vite, TanStack and React Router steps", async () => {
    const vite = await nuqsAdapterNotice(await project({ react: "19.2.8", vite: "8.4.4" }, { "index.html": '<script type="module" src="/src/main.tsx"></script>', "src/main.tsx": "" }));
    expect(vite).toContain('In src/main.tsx:\n  import { NuqsAdapter } from "nuqs/adapters/react";');
    expect(vite).toContain("<App />");
    const start = await nuqsAdapterNotice(await project({ react: "19.2.8", "@tanstack/react-start": "1.170.1" }, { "src/routes/__root.tsx": "" }));
    expect(start).toContain('In src/routes/__root.tsx:\n  import { NuqsAdapter } from "nuqs/adapters/tanstack-router";');
    expect(start).toContain("parseSearch: parseSearchWith((value) => value)");
    expect(vite).not.toContain("parseSearch");
    const rr = await nuqsAdapterNotice(await project({ react: "19.2.8", "react-router": "7.18.8", "@react-router/dev": "7.18.8" }, { "app/root.tsx": "" }));
    expect(rr).toContain('In app/root.tsx:\n  import { NuqsAdapter } from "nuqs/adapters/react-router/v7";');
  });

  it("links the docs for a hybrid Next.js app, custom page extensions, other routers and an unknown project", async () => {
    expect(await nuqsAdapterNotice(await project(next, { "app/layout.tsx": layout, "pages/about.tsx": "" }))).toContain(docs);
    expect(await nuqsAdapterNotice(await project(next, { "app/layout.js": layout, "next.config.mjs": "export default { pageExtensions: ['js'] }" }))).toContain(docs);
    expect(await nuqsAdapterNotice(await project({ "react-router": "7.1.0" }, { "src/main.tsx": "" }))).toContain(docs);
    expect(await nuqsAdapterNotice(await project({ react: "19.2.8", vite: "8.4.4", "@tanstack/react-router": "1.171.0" }, { "index.html": "", "src/main.tsx": "" }))).toContain(docs);
    expect(await nuqsAdapterNotice(await project({ react: "19.0.0" }, {}))).toContain(docs);
  });
});
