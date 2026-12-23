import assert from "node:assert/strict";

export async function checkDropRelations(page, interactive) {
  await page.goto("/items/major_potion_of_rage");
  const section = page
    .locator("section")
    .filter({
      has: page.getByRole("heading", { name: "Dropped By (16)", exact: true }),
    })
    .last();
  const links = section.locator('tbody a[href*="monsters/"]');
  const container = section.locator(".data-table-container");
  assert(await container.evaluate((el) => el.scrollWidth <= el.clientWidth));
  const expected = interactive ? 10 : 16;
  await links.nth(expected - 1).waitFor({ state: "attached" });
  if (interactive) await links.nth(10).waitFor({ state: "detached" });
  assert.equal(await links.count(), expected);
  // One monster can have separate rows for different zones and levels.
  const placements = () =>
    links.evaluateAll((nodes) =>
      nodes.map((node) =>
        [
          node.pathname,
          node.closest("tr").querySelector('a[href*="zones/"]').pathname,
        ].join("|"),
      ),
    );
  const first = await placements();
  if (interactive) {
    await section.locator('[aria-label="Go to next page"]').click();
    await links.nth(6).waitFor({ state: "detached" });
    assert.equal(await links.count(), 6);
    first.push(...(await placements()));
  }
  assert.equal(new Set(first).size, 16);
  await page.goto("/items/valaarks_worldheart");
  const source = page
    .locator("section")
    .filter({
      has: page.getByRole("heading", { name: "Where to get it", exact: true }),
    })
    .last();
  const monster = source.locator('a[href$="/monsters/valaark"]');
  await source.locator('a[href="/items/dragonbait_stew"]').waitFor();
  assert.match(await source.innerText(), /6\.3%/);
  await page.locator("main .tooltip-content").first().waitFor();
  await monster.click();
  await page.waitForURL("**/monsters/valaark");
  await page.getByText("Exact location unavailable").waitFor();
  await page.locator('a[href="/zones/temple_of_valaark"]').first().waitFor();
  const item = page.locator('tr a[href$="/items/valaarks_worldheart"]').first();
  const loot = await item.locator("xpath=ancestor::tr").innerText();
  assert.match(loot, /6\.3%/);
  assert.match(loot, /14\.8%/);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await item.click();
  await page.waitForURL("**/items/valaarks_worldheart");
}
