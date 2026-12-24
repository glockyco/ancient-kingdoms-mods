import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

// Opens the main parts of the built site once. Checks of a single page's
// details belong in unit tests, so that this stays short.
const server = await preview({
  preview: { host: "127.0.0.1", port: 0, open: false },
});
let browser;
try {
  const { port } = server.httpServer.address();
  browser = await chromium.launch({
    // On a Mac the map draws on the GPU, because the processor takes seconds.
    args:
      process.platform === "darwin"
        ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
        : [],
  });
  const page = await browser.newPage({ baseURL: `http://127.0.0.1:${port}` });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
  // deck.gl reports layers that fail to start through the console.
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().startsWith("deck:"))
      errors.push(message.text());
  });
  // Keep the test out of the site's analytics.
  await page.route("https://static.cloudflareinsights.com/**", (route) =>
    route.abort(),
  );
  const open = async (path) => {
    console.log("Opening", path);
    const response = await page.goto(path);
    assert.equal(response.status(), 200, path);
    await page.waitForFunction(() => window.__sitebooted);
  };

  await open("/");
  await page.keyboard.press("ControlOrMeta+k");
  await page
    .getByPlaceholder("Search items, monsters, mechanics...")
    .fill("Iron Ore");
  await page
    .getByRole("option", { name: /Iron Ore/ })
    .first()
    .waitFor();

  await open("/items/iron_ore");
  await page.getByRole("heading", { name: "Iron Ore" }).first().waitFor();

  // The drop comes from the database that the map downloads.
  await open("/map?entity=urzak_the_untamed&etype=monster");
  await page.getByText("Savage Blood", { exact: true }).first().waitFor();

  await open("/mods");
  const download = await page.request.get(
    await page.locator("a[download]").first().getAttribute("href"),
  );
  assert.equal(download.status(), 200, "Mod download");

  assert.deepEqual(errors, []);
  console.log("Smoke test passed");
} finally {
  await browser?.close();
  await server.close();
}
