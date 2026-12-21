import { checkTitles, renderedPages } from "./rendered-titles.mjs";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { getWorkerAssetsDir } from "@cloudflare/build-output-utils";
import { parse } from "node-html-parser";
import { preview } from "vite";
import { checkListPages } from "./crawlable-pagination.mjs";

export async function checkDeploymentAssets(root, mode) {
  // Database files must ship only as content-hashed gzip copies.
  const databases = readdirSync(getWorkerAssetsDir(root), {
    recursive: true,
  }).filter((path) => /\.(?:db|sqlite3?)$/i.test(path));
  assert.deepEqual(
    databases,
    [],
    `Database files among the built assets: ${databases.join(", ")}. Keep databases in website/data.`,
  );

  // Serve the build output using the adapter's local Workers runtime.
  const server = await preview({
    root,
    mode,
    preview: { host: "127.0.0.1", port: 0 },
  });
  try {
    const { port } = server.httpServer.address();
    const fetchAsset = (path) =>
      fetch(`http://127.0.0.1:${port}${path}`, { redirect: "error" });
    const response = await fetchAsset("/robots.txt");
    if (response.status !== 200) {
      throw new Error(
        `Built assets are not readable: robots.txt returned ${response.status}`,
      );
    }

    // Search engines reach list entries through the numbered list pages.
    const fetchPage = async (path) => {
      const page = await fetchAsset(path);
      assert.equal(page.status, 200, `${path} returned ${page.status}`);
      return page.text();
    };
    const sitemap = new Set(
      parse(await fetchPage("/sitemap.xml"))
        .querySelectorAll("loc")
        .map((loc) => loc.textContent),
    );
    const { origin } = new URL([...sitemap][0]);
    console.log(
      checkTitles(
        renderedPages(getWorkerAssetsDir(root), await fetchPage("/")),
        origin,
        sitemap,
      ),
    );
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
    console.log(
      `Cloudflare deployment assets validated, with ${lists.length} paginated lists.`,
    );
  } finally {
    await server.close();
  }
}
