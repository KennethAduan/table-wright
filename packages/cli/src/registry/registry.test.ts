import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { fetchJson, resolveItems } from "./registry";

const cwd = tmpdir();
const servers: { close: () => void }[] = [];
async function serve(handler: RequestListener) {
  const server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  servers.push(server);
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
afterAll(() => servers.forEach((server) => server.close()));

describe("fetchJson: https only", () => {
  it.each([
    "http://example.com/r",
    "http://localhost.evil.com/r",
    "http://127.0.0.1.evil.com/r",
    "http://127.0.0.1@evil.com/r",
  ])("refuses plain http for %s before any request", async (registry) => {
    await expect(fetchJson(registry, "x.json", cwd)).rejects.toThrow(/Refusing .* must use https/);
  });

  it("allows plain http on this machine, and follows a redirect that stays allowed", async () => {
    const url = await serve((request, response) => {
      if (request.url === "/r/a.json") response.writeHead(302, { location: "/r/b.json" }).end();
      else response.writeHead(200).end('{"ok":true}');
    });
    expect(await fetchJson(`${url}/r`, "a.json", cwd)).toEqual({ ok: true });
    await expect(fetchJson("http://localhost:1/r", "x.json", cwd)).rejects.toThrow("Could not reach http://localhost:1/r/x.json");
    await expect(fetchJson("http://[::1]:1/r", "x.json", cwd)).rejects.toThrow("Could not reach http://[::1]:1/r/x.json");
  });

  it("checks every redirect: no hop to plain http on another host, none that never ends", async () => {
    const url = await serve((request, response) => {
      if (request.url?.startsWith("/loop")) response.writeHead(302, { location: "/loop" }).end();
      else response.writeHead(307, { location: "http://example.com/x.json" }).end();
    });
    await expect(fetchJson(`${url}/r`, "a.json", cwd)).rejects.toThrow("Refusing http://example.com/x.json");
    await expect(fetchJson(`${url}/loop`, "a.json", cwd)).rejects.toThrow("redirected more than 5 times");
  });
});

describe("resolveItems: what reaches a child process", () => {
  async function registryWith(item: object) {
    const dir = await mkdtemp(join(tmpdir(), "tablewright-evil-"));
    await mkdir(join(dir, "react/base"), { recursive: true });
    await writeFile(join(dir, "react/base/evil.json"), JSON.stringify({ name: "evil", files: [], ...item }));
    return dir;
  }
  const resolve = async (item: object) => {
    const dir = await registryWith(item);
    try {
      return await resolveItems(["evil"], { registry: dir, base: "base", cwd: dir });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  };

  it.each([
    "--foo",
    "--registry=http://evil.example",
    "-g@1.0.0",
    "file:../x",
    "foo@file:../x",
    "foo@git+ssh://git@github.com/x/y.git",
    "foo@https://evil.example/x.tgz",
    "git+ssh://git@github.com/x/y.git",
    "foo@latest",
    "foo@--foo",
    "foo",
    "foo@",
    "Foo@1.0.0",
    "@scope/@1.0.0",
    "foo@1.0.0 --ignore-scripts=false",
    "foo@1.0.0;rm",
  ])('refuses the package "%s"', async (spec) => {
    await expect(resolve({ dependencies: [spec] })).rejects.toThrow("not a valid package");
  });

  it.each(["--yes", "-y", "Button", "../x", "file:x", "a b", "a;b", ""])('refuses the shadcn component "%s"', async (name) => {
    await expect(resolve({ registryDependencies: [name] })).rejects.toThrow(/not a shadcn component name|not a Tablewright registry URL|not an item name/);
  });

  it("refuses a URL that is not a Tablewright item", async () => {
    await expect(resolve({ registryDependencies: ["https://evil.example/x.json"] })).rejects.toThrow("not a Tablewright registry URL");
  });

  it("accepts the packages and components a registry really has", async () => {
    const resolved = await resolve({
      dependencies: ["nuqs@2.10.3", "@tanstack/react-table@^9.3.1", "x@>=1.0.0 <2.0.0", "y@1.x", "z@2.0.0-beta.1"],
      registryDependencies: ["button", "dropdown-menu", "table2"],
    });
    expect(resolved.components).toEqual(["button", "dropdown-menu", "table2"]);
    expect(resolved.packages).toHaveLength(5);
  });
});
