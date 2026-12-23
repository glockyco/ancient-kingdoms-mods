import assert from "node:assert/strict";
import { getWorkerConfigPath } from "@cloudflare/build-output-utils";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

// Exercise the bundled server with an isolated manifest in this process.
// No test route or fault switch ships in the Worker.
export async function checkServerFailure() {
  const dir = join(
    dirname(getWorkerConfigPath(process.cwd())),
    "bundle",
    "server",
  );
  const { create_server } = await import(
    pathToFileURL(join(dir, "index.js")).href
  );
  const { manifest } = await import(
    pathToFileURL(join(dir, "manifest.js")).href
  );
  const home = manifest.routes.find((route) => route.id === "/");
  const nodes = [...manifest.nodes];
  const leaf = home.page.leaf;
  const module = await nodes[leaf]();
  let called = false;
  const sentinel = "private fixture diagnostic";
  nodes[leaf] = async () => ({
    ...module,
    server: {
      ...module.server,
      load: () => {
        called = true;
        throw new Error(sentinel);
      },
    },
  });
  const server = create_server({ ...manifest, nodes });
  await server.init({ env: {} });
  const response = await server.respond(
    new Request("https://fixture.invalid/", {
      headers: { accept: "text/html", "sec-fetch-dest": "document" },
    }),
    { getClientAddress: () => "127.0.0.1" },
  );
  assert.ok(called);
  assert.equal(response.status, 500);
  const body = await response.text();
  assert.ok(!body.includes(sentinel));
  assert.match(body, /500 · The server couldn't load this page/);
  assert.match(body, /Recovery links/);
  assert.match(body, /noindex/);
}
