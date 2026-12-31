import { checkTitles, renderedPages } from "./rendered-titles.mjs";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { getWorkerAssetsDir } from "@cloudflare/build-output-utils";
import { parse } from "node-html-parser";
import { preview } from "vite";
import { checkListPages } from "./crawlable-pagination.mjs";

import { checkPublicFiles } from "./public-files.mjs";

export async function checkDeploymentAssets(root, mode) {
  checkPublicFiles(readdirSync(getWorkerAssetsDir(root), { recursive: true }));

  // Serve the build output using the adapter's local Workers runtime.
  const server = await preview({
    root,
    mode,
    preview: { host: "127.0.0.1", port: 0 },
  });
  try {
    const { port } = server.httpServer.address();
    const fetchPage = async (path) => {
      try {
        const page = await fetch(`http://127.0.0.1:${port}${path}`, {
          redirect: "error",
        });
        assert.equal(page.status, 200, `${path} returned ${page.status}`);
        return await page.text();
      } catch (cause) {
        throw new Error(`Failed to read built asset ${path}`, { cause });
      }
    };
    await fetchPage("/robots.txt");
    // Old links to a removed entry must say so to search engines and lead players onward.
    const missing = await fetch(`http://127.0.0.1:${port}/items/no-such-item`);
    assert.equal(missing.status, 404, "An unknown address must answer 404");
    assert.match(await missing.text(), /href="\/items"/);
    // Search engines reach list entries through the numbered list pages.
    const sitemap = new Set(
      parse(await fetchPage("/sitemap.xml"))
        .querySelectorAll("loc")
        .map((loc) => loc.textContent),
    );
    const { origin } = new URL([...sitemap][0]);
    const lists = [...sitemap].flatMap(
      (url) => /^https:\/\/[^/]+(\/[a-z-]+)\/page\/2$/.exec(url)?.[1] ?? [],
    );
    assert.ok(lists.includes("/items"), "The item list has no numbered pages");
    for (const basePath of lists) {
      const pages = await checkListPages({
        fetchPage,
        basePath,
        origin,
        sitemap,
      });
      if (basePath === "/items") {
        const { items } = JSON.parse(await fetchPage("/items/list.json"));
        assert.deepEqual(
          pages.flatMap((page) => page.rows).sort(),
          items.map((item) => `/items/${item.id}`).sort(),
          "Every item must be on exactly one item page",
        );
      }
    }
    // Reading thousands of local HTML files blocks the event loop long
    // enough for idle preview connections to expire. Finish HTTP reads first.
    console.log(
      checkTitles(
        renderedPages(getWorkerAssetsDir(root), await fetchPage("/")),
        origin,
        sitemap,
      ),
    );
    console.log(
      `Cloudflare deployment assets validated, with ${lists.length} paginated lists.`,
    );
  } finally {
    await server.close();
  }
}
