import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

// Always create our own loopback server. These tests deliberately break
// requests, so they must never take a configured deployment URL.
const server = await preview({
  preview: { host: "127.0.0.1", port: 0, open: false },
});
const phone = { width: 390, height: 844 };
let browser;
try {
  const { port } = server.httpServer.address();
  browser = await chromium.launch();
  async function check(name, run, options = {}) {
    console.log("Checking", name);
    const page = await browser.newPage({
      baseURL: "http://127.0.0.1:" + port,
      colorScheme: "dark",
      viewport: phone,
      hasTouch: true,
      serviceWorkers: "block",
      ...options,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      await run(page);
      assert.deepEqual(errors, [], name);
    } finally {
      await page.close();
    }
  }

  async function interrupt(page, path, requestPattern, checkFallback) {
    let fail = true;
    let attempts = 0;
    // The database request originates in a dedicated worker.
    await page.context().route(requestPattern, (route) => {
      attempts++;
      return fail ? route.abort() : route.continue();
    });
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const retry = page.getByRole("button", { name: "Retry", exact: true });
    await retry.waitFor();
    assert(attempts > 0, "Failure must come from an intercepted request");
    await checkFallback(page);
    const before = attempts;
    await retry.click();
    await retry.waitFor();
    assert(attempts > before, "Retry must issue a new request");
    fail = false;
    await retry.focus();
    await page.keyboard.press("Enter");
    await retry.waitFor({ state: "detached" });
  }

  async function staticItems(page) {
    await page.locator('a[href="/items/page/2"]').first().waitFor();
    await page
      .locator('a[href^="/items/"]:not([href^="/items/page/"])')
      .first()
      .waitFor();
    assert.equal(await page.locator('[aria-busy="true"]').count(), 0);
  }

  await check("Items search after repeated failures", async (page) => {
    await interrupt(
      page,
      "/items?items.search=iron%20ore",
      "**/items/list.json",
      staticItems,
    );
    await page.locator('a[href="/items/iron_ore"]').first().waitFor();
    assert.equal(
      await page.getByPlaceholder("Search items...").inputValue(),
      "iron ore",
    );
  });
  for (const [type, id, result] of [
    ["monster", "urzak_the_untamed", "Savage Blood"],
    ["item", "iron_ore", "Rurik Ironbeard"],
    ["quest", "29_urzak", "Kill Urzak"],
  ]) {
    await check(id, async (page) => {
      await interrupt(
        page,
        "/map?entity=" + id + "&etype=" + type,
        /\/compendium\.db\.[^/]+\.gz$/,
        async (page) => {
          assert.equal(new URL(page.url()).searchParams.get("entity"), id);
          if (type === "monster")
            assert.match(await page.locator("body").innerText(), /Respawn/);
        },
      );
      const sheet = page.locator('[data-slot="drawer-content"]');
      await sheet.getByText(result, { exact: true }).first().waitFor();
      await sheet.getByRole("button", { name: "Expand details" }).click();
      await sheet.getByRole("button", { name: "Show more map" }).click();
      await page.waitForFunction(() => {
        const rect = document
          .querySelector('[data-slot="drawer-content"]')
          ?.getBoundingClientRect();
        return (
          rect &&
          rect.height < innerHeight * 0.4 &&
          rect.bottom <= innerHeight + 1
        );
      });
      await sheet.getByRole("button", { name: "Focus on map" }).first().click();
      await page.getByRole("button", { name: "Show details" }).waitFor();
    });
  }

  await check("zone details", async (page) => {
    await interrupt(
      page,
      "/map?szone=the_lone-lands",
      /\/compendium\.db\.[^/]+\.gz$/,
      async (page) => {
        await page
          .locator(
            '[data-slot="drawer-content"] a[href="/zones/the_lone-lands"]',
          )
          .first()
          .waitFor();
      },
    );
    await page
      .getByText("Urzak the Untamed", { exact: true })
      .first()
      .waitFor();
  });

  await check("independent layer controls", async (page) => {
    await page.goto("/map", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Open Map Controls" }).tap();
    const group = page.getByRole("checkbox", { name: "Toggle all monsters" });
    const disclosure = page.getByRole("button", {
      name: "Monsters",
      exact: true,
    });
    const state = () => group.evaluate((el) => [el.checked, el.indeterminate]);
    const before = await state();
    const open = await disclosure.getAttribute("aria-expanded");
    await group.focus();
    await page.keyboard.press("Space");
    const changed = await state();
    assert.notDeepEqual(changed, before);
    assert.equal(await disclosure.getAttribute("aria-expanded"), open);
    await page.keyboard.press("Tab");
    assert(await disclosure.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("Enter");
    assert.notEqual(await disclosure.getAttribute("aria-expanded"), open);
    assert.deepEqual(await state(), changed);
  });

  await check(
    "dark map within a light page",
    async (page) => {
      await page.goto("/map", { waitUntil: "domcontentloaded" });
      const sidebar = page.getByRole("complementary", { name: "Map controls" });
      const [pageColor, mapColor, sidebarColor] = await sidebar.evaluate((el) =>
        [document.body, el.closest(".dark"), el].map(
          (node) => getComputedStyle(node).backgroundColor,
        ),
      );
      assert.notEqual(pageColor, mapColor);
      assert.equal(sidebarColor, mapColor);
    },
    { colorScheme: "light", viewport: { width: 1440, height: 900 } },
  );

  await check("explicit camera and selection history", async (page) => {
    const camera = { x: "1300", y: "650", z: "1" };
    const query = new URLSearchParams({
      entity: "urzak_the_untamed",
      etype: "monster",
      ...camera,
    });
    await page.goto("/map?" + query, { waitUntil: "domcontentloaded" });
    const sheet = page.locator('[data-slot="drawer-content"]');
    const boss = sheet.getByText("Savage Blood", { exact: true }).first();
    const zone = sheet.getByText("Bosses", { exact: true }).first();
    function checkCamera() {
      const current = new URL(page.url()).searchParams;
      for (const [key, value] of Object.entries(camera))
        assert.equal(current.get(key), value, key);
    }
    await boss.waitFor();
    checkCamera();
    await sheet.getByText("The Lone-lands", { exact: true }).first().click();
    await zone.waitFor();
    await page.goBack();
    await boss.waitFor();
    checkCamera();
    await page.goForward();
    await zone.waitFor();
    assert.equal(
      new URL(page.url()).searchParams.get("szone"),
      "the_lone-lands",
    );
  });

  const backgrounds = new Set();
  for (const colorScheme of ["dark", "light"]) {
    await check(
      colorScheme + " static Items",
      async (page) => {
        await page.goto("/items");
        await staticItems(page);
        const colors = await page.evaluate(() =>
          [document.documentElement, document.body].map(
            (e) => getComputedStyle(e).backgroundColor,
          ),
        );
        assert.equal(colors[0], colors[1]);
        backgrounds.add(colors[1]);
      },
      { colorScheme, javaScriptEnabled: false },
    );
    for (const viewport of [phone, { width: 1440, height: 900 }]) {
      await check(
        colorScheme + " Experience at " + viewport.width,
        async (page) => {
          await page.goto("/mechanics/experience");
          const charts = page.locator("svg.level-chart");
          assert.equal(await charts.count(), 3);
          const sizes = await charts.evaluateAll(async (elements) => {
            await document.fonts.ready;
            return elements.map((svg) =>
              Math.min(
                ...Array.from(
                  svg.querySelectorAll("text"),
                  (text) =>
                    parseFloat(getComputedStyle(text).fontSize) *
                    text.getScreenCTM().d,
                ),
              ),
            );
          });
          assert(
            sizes.every((size) => Number.isFinite(size) && size >= 14),
            "Rendered label sizes " + sizes,
          );
        },
        { colorScheme, viewport },
      );
    }
  }
  assert.equal(
    backgrounds.size,
    2,
    "Static content should follow the system theme",
  );
  console.log("Preview checks passed");
} finally {
  try {
    await browser?.close();
  } finally {
    await server.close();
  }
}
