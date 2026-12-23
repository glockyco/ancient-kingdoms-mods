import assert from "node:assert/strict";

export async function checkCraftedLinks(page) {
  for (const [item, profession, recipes] of [
    ["cold_resistance_potion", "alchemy", ["cold_resistance_potion"]],
    ["fire_nova_scroll", "scroll_mastery", ["fire_nova_scroll"]],
    ["arcane_dartfish_soup", "cooking", ["arcane_dartfish_soup"]],
    [
      "iron_venom_arrow",
      null,
      [
        "iron_venom_arrow_with_lantana_flower",
        "iron_venom_arrow_with_stonefin_ray",
      ],
    ],
    ["advisor_robe", null, ["advisor_robe"]],
    ["scepter_of_the_last_oracle", null, ["scepter_of_the_last_oracle"]],
    ["pack_100_arrows", null, ["pack_100_arrows"]],
  ]) {
    await page.goto("/items/" + item);
    const header = page
      .locator("main header")
      .filter({ has: page.locator("h1") });
    const links = header.locator('a[href^="/professions/"]');
    assert.deepEqual(
      await links.evaluateAll((nodes) => nodes.map((link) => link.pathname)),
      profession ? ["/professions/" + profession] : [],
      item,
    );
    assert.ok(
      await header.evaluate((node) => node.scrollWidth <= node.clientWidth),
      item,
    );
    if (item === "scepter_of_the_last_oracle") {
      const tooltip = await page
        .locator("main .tooltip-content")
        .first()
        .boundingBox();
      const recipe = await page
        .getByRole("heading", { name: "Crafted from Recipe" })
        .boundingBox();
      assert.ok(tooltip && recipe);
      const material = page
        .locator('main a[href$="/items/unpowered_scepter_of_the_last_oracle"]')
        .first();
      assert.ok(
        await material.evaluate((link) => {
          const row = link.closest("li");
          const amount = row.lastElementChild.getBoundingClientRect();
          const name = link.getBoundingClientRect();
          return (
            row.scrollWidth <= row.clientWidth &&
            amount.left >= name.right &&
            amount.top < name.bottom &&
            amount.bottom > name.top
          );
        }),
      );
      if (page.viewportSize().width >= 1024) {
        assert.ok(recipe.x >= tooltip.x + tooltip.width);
        assert.ok(recipe.y < tooltip.y + tooltip.height);
      } else {
        assert.ok(recipe.y >= tooltip.y + tooltip.height);
      }
    }
    for (const id of recipes)
      assert.ok(
        await page.locator('a[href$="/recipes/' + id + '"]').count(),
        id,
      );
    if (profession) {
      await links.click();
      await page.waitForURL("**/professions/" + profession);
      assert.ok(await page.locator("h1").isVisible());
    }
  }
}

export async function checkMapRoundTrips(page) {
  const touch = page.viewportSize().width < 600;
  for (const [list, kind] of [
    ["monsters", "monster"],
    ["npcs", "npc"],
    ["quests", "quest"],
  ]) {
    const params = new URLSearchParams({
      [list + ".search"]: "a",
      [list + ".sort"]: "name:desc",
      [list + ".page"]: "2",
    });
    await page.goto("/" + list + "?" + params + "#top");
    await page.waitForFunction(() => window.__sitebooted);
    await page
      .locator('th[aria-sort="descending"]')
      .filter({ hasText: "Name" })
      .first()
      .waitFor();
    const link = page.locator('tbody a[href*="map?entity="]').first();
    await link.waitFor();
    const before = page.url();
    const current = new URL(before);
    assert.equal(current.searchParams.get(list + ".page"), "2");
    assert.equal(current.hash, "#top");
    const href = await link.evaluate((a) => a.href);
    const expected = new URL(href);
    assert.equal(expected.pathname, "/map");
    assert.equal(expected.searchParams.get("etype"), kind);
    const id = expected.searchParams.get("entity");
    assert.ok(id);
    assert.ok(
      await link
        .locator("xpath=ancestor::tr")
        .locator('a[href$="/' + list + "/" + id + '"]')
        .count(),
    );
    await link.focus();
    await page.waitForFunction(
      (anchor) => {
        const r = anchor.getBoundingClientRect();
        return [r.left + 2, r.right - 2].every((x) =>
          anchor.contains(document.elementFromPoint(x, r.top + r.height / 2)),
        );
      },
      await link.elementHandle(),
    );
    if (touch) await link.tap();
    else await link.press("Enter");
    await page.waitForURL(
      (url) => url.pathname === "/map" && url.searchParams.get("entity") === id,
    );
    await page.getByRole("button", { name: "Focus on map" }).first().waitFor();
    await page.goBack();
    await page.waitForURL(before);
    await page
      .locator('th[aria-sort="descending"]')
      .filter({ hasText: "Name" })
      .first()
      .waitFor();
    assert.equal(await link.evaluate((a) => a.href), href);
  }
  for (const [id, title, mapped] of [
    [
      "34_the_scroll_of_divine_restoration",
      "The Scroll of Divine Restoration",
      true,
    ],
    ["relics_of_the_ancient_faith", "Relics of the Ancient Faith", false],
  ]) {
    await page.goto("/quests?quests.search=" + encodeURIComponent(title));
    await page.waitForFunction(() => window.__sitebooted);
    const row = page
      .locator("tbody tr")
      .filter({ has: page.locator('a[href$="/quests/' + id + '"]') });
    await row.first().waitFor();
    const link = row.locator('a[href*="map?entity="]');
    assert.equal(await link.count(), Number(mapped));
    if (mapped) {
      await link.click();
      await page.waitForURL(
        (url) =>
          url.pathname === "/map" && url.searchParams.get("entity") === id,
      );
      await page
        .getByRole("button", { name: "Focus on map" })
        .first()
        .waitFor();
    } else assert.ok(await row.getByText("No mapped location").count());
  }
}
