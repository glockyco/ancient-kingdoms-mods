import { checkDropRelations } from "./check-drop-relations.mjs";
import { checkItemContrast } from "./check-item-contrast.mjs";
import { checkServerFailure } from "./check-error-response.mjs";
import { checkCraftedLinks, checkMapRoundTrips } from "./check-list-links.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import {
  checkMapArrivals,
  checkMarkerIdentity,
  checkDirectMarkers,
} from "./check-map-arrivals.mjs";

// Always create our own loopback server. These tests deliberately break
// requests, so they must never take a configured deployment URL.
const server = await preview({
  preview: { host: "127.0.0.1", port: 0, open: false },
});
const phone = { width: 390, height: 844 };
let browser;
try {
  const { port } = server.httpServer.address();
  // Headless Chromium draws WebGL on the processor, which took 5 seconds for each
  // map page. On a Mac it can use the GPU, which takes 0.3 seconds.
  browser = await chromium.launch({
    args:
      process.platform === "darwin"
        ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
        : [],
  });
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
    page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
    // deck.gl reports layer initialization failures through the console.
    page.on("console", (message) => {
      if (message.type() === "error" && message.text().startsWith("deck:"))
        errors.push(message.text());
    });
    // Keep local rehearsals out of production analytics.
    await page
      .context()
      .route("https://static.cloudflareinsights.com/**", (route) =>
        route.abort(),
      );
    try {
      await run(page);
      assert.deepEqual(errors, [], name);
    } finally {
      await page.close();
    }
  }

  for (const javaScriptEnabled of [false, true]) {
    await check(
      "Paired drop links, scripts " + javaScriptEnabled,
      (page) => checkDropRelations(page, javaScriptEnabled),
      { javaScriptEnabled },
    );
  }

  for (const [width, javaScriptEnabled] of [
    [1440, true],
    [390, true],
    [320, false],
  ]) {
    await check(
      "Bellflower sources and uses at " + width,
      async (page) => {
        await page.goto("/items/bellflower");
        if (javaScriptEnabled)
          await page.waitForFunction(() => window.__sitebooted);
        const tooltip = page.locator("main .tooltip-content").first();
        await tooltip.waitFor();
        assert.match(await tooltip.innerText(), /Bellflower/);
        const sources = page
          .locator("section")
          .filter({
            has: page.getByRole("heading", {
              name: "Where to get it",
              exact: true,
            }),
          })
          .last();
        for (const kind of ["resource", "npc", "market_stall"]) {
          await sources.locator('a[href*="etype=' + kind + '"]').waitFor();
        }
        assert.match(await sources.innerText(), /first stall's opening stock/);
        await sources.locator("summary").click();
        await sources.getByText(/Traders add one offer/).waitFor();
        assert(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth &&
              [
                ...document.querySelectorAll("main .data-table-container"),
              ].every((el) => el.scrollWidth <= el.clientWidth),
          ),
        );
        await page.locator('main a[href*="recipes/"]').first().waitFor();
        await page.locator('main a[href*="quests/"]').first().waitFor();
      },
      { viewport: { width, height: 900 }, javaScriptEnabled },
    );
  }

  await check(
    "Narrow vendor rows keep currency and location together",
    async (page) => {
      await page.goto("/items/pack_10_rune_ward_emblems");
      await page.waitForFunction(() => window.__sitebooted);
      const vendor = page
        .locator("main tbody tr")
        .filter({ hasText: "Adventurer Quirin" });
      await vendor.getByRole("link", { name: "The Molten Summit" }).waitFor();
      await vendor.getByRole("link", { name: /on the map/i }).waitFor();
      const token = vendor.getByRole("link", { name: "Frozen Rune" });
      await token.scrollIntoViewIfNeeded();
      assert(
        await vendor.evaluate((row) => {
          const table = row.closest(".data-table-container");
          const name = row.querySelector("td:first-child");
          return (
            table.scrollWidth <= table.clientWidth &&
            getComputedStyle(name).position !== "sticky" &&
            getComputedStyle(name).backgroundImage === "none"
          );
        }),
      );
      await token.tap();
      await page.waitForURL("**/items/frozen_rune");
    },
    { viewport: { width: 320, height: 740 } },
  );

  async function checkChartLabels(charts) {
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
      sizes.length > 0 &&
        sizes.every((size) => Number.isFinite(size) && size >= 14),
      "Rendered label sizes " + sizes,
    );
  }

  async function checkTarget(control) {
    await control.waitFor();
    const rect = await control.boundingBox();
    assert(rect && rect.width >= 24 && rect.height >= 24, String(control));
  }

  await check(
    "Market search keeps only navigable shelf links",
    async (page) => {
      await page.goto("/mechanics/milldenn-market");
      await page.waitForFunction(() => window.__sitebooted);
      const search = page.getByPlaceholder("Item name");
      await search.fill("Ferryman");
      await page.getByText("1 item matches").waitFor();
      assert.equal(await page.locator("#shelves").count(), 0);
      await search.fill("Draconium Ore");
      const link = page.locator('#shelves a[href="#stock-ores"]');
      await link.click();
      assert.equal(new URL(page.url()).hash, "#stock-ores");
      await page
        .locator('#stock-ores a[href="/items/draconium_ore"]')
        .first()
        .waitFor();
      await search.fill("no matches here");
      await page.getByText("0 items match").waitFor();
      assert.equal(await page.locator("#shelves, #rare-finds").count(), 0);
      await search.clear();
      await page.locator("#rare-finds").waitFor();
    },
  );

  await check(
    "Slayer uses one mastery value for counts and damage",
    async (page) => {
      await page.goto("/professions/slayer");
      await page.waitForFunction(() => window.__sitebooted);
      const calculator = page.locator("#mastery");
      const result = calculator.locator("#payoff");
      const capped = calculator.getByRole("spinbutton", {
        name: "Targets with 50+ kills",
      });
      const other = calculator.getByRole("spinbutton", {
        name: "Kills on other targets",
      });
      await capped.fill("9");
      await other.fill("49");
      assert.match(await result.innerText(), /9\.98%/);
      assert.match(await result.innerText(), /1 more credited kill\./);
      await other.fill("50");
      assert.match(await result.innerText(), /1% less/);
      await calculator.getByText("Mastery %", { exact: true }).tap();
      const slider = calculator.getByRole("slider");
      assert.equal(await slider.inputValue(), "10");
      await slider.press("End");
      assert.match(await result.innerText(), /10% less/);
      await calculator.getByRole("button", { name: "Reset" }).tap();
      assert.match(await result.innerText(), /3\.24%/);
    },
  );

  let lateTarget;
  await check(
    "Slayer exposes all target rows before hydration",
    async (page) => {
      await page.goto("/professions/slayer");
      const targets = page.locator("#targets");
      const count = Number(await targets.getAttribute("data-target-count"));
      const rows = targets.locator("tbody tr");
      assert(count > 20);
      assert.equal(await rows.count(), count);
      lateTarget = (
        await rows.last().locator('a[href^="/monsters/"]').first().innerText()
      ).trim();
      assert(lateTarget);
      await page.getByText(/minimum of 100 targets/).waitFor();
    },
    { javaScriptEnabled: false },
  );
  await check("Slayer search reaches the last static target", async (page) => {
    await page.goto("/professions/slayer");
    await page.waitForFunction(() => window.__sitebooted);
    const targets = page.locator("#targets");
    const rows = targets.locator("tbody tr");
    assert.equal(await rows.count(), 20);
    const search = targets.getByPlaceholder("Search targets...");
    await search.fill(lateTarget);
    await rows.getByText(lateTarget, { exact: true }).first().waitFor();
    await search.clear();
    await rows.nth(19).waitFor();
  });

  await check(
    "Fishing defaults and inventories without scripts",
    async (page) => {
      await page.goto("/professions/fishing");
      const calculator = page.locator("#calculator");
      assert.match(await calculator.innerText(), /Spot success\s+80\.0%/);
      assert.match(await calculator.innerText(), /Skill gain chance\s+52\.0%/);
      for (const id of [
        "fishing-rods",
        "fishing-spots",
        "fishing-fallback-pools",
        "fishing-trash",
        "fish-foods",
        "fish-potions",
      ]) {
        const disclosure = page.locator("#" + id);
        await disclosure.locator("summary").click();
        await disclosure.locator("a").first().waitFor();
      }
    },
    { javaScriptEnabled: false },
  );

  for (const [guide, unit] of [
    ["hunter", "kill"],
    ["herbalism", "attempt"],
  ]) {
    await check(
      `Skill gain odds and aligned results on ${guide}`,
      async (page) => {
        await page.goto("/professions/" + guide);
        await page.waitForFunction(() => window.__sitebooted);
        const results = page
          .locator("#calculator dl")
          .filter({ hasText: "Chance to gain skill per " + unit });
        const values = results.locator("dd");
        await results.waitFor();
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await values.count(), 2);
        const [bonus, gain] = await values.evaluateAll((nodes) =>
          nodes.map((n) => n.getBoundingClientRect().top),
        );
        assert.equal(bonus, gain);
        const initialChance = guide === "hunter" ? "70%" : "95%";
        assert.equal(await values.last().innerText(), initialChance);
        const slider = page.locator("#skill-slider");
        await slider.press("End");
        await values.last().filter({ hasText: /^0%$/ }).waitFor();
        await page
          .locator("#calculator")
          .getByRole("button", { name: "Reset" })
          .click();
        assert.equal(await slider.inputValue(), "0");
        assert.equal(await values.last().innerText(), initialChance);
      },
    );
  }

  for (const javaScriptEnabled of [false, true]) {
    await check(
      "Hunting per-kill drops, scripts " + javaScriptEnabled,
      async (page) => {
        await page.goto("/professions/hunter");
        const targets = page.locator("#targets");
        const chances = (name) =>
          targets
            .locator("dl > div")
            .filter({ hasText: name })
            .locator("dd strong")
            .allInnerTexts();
        assert.deepEqual(await chances("Panther Hide"), ["7.84%"]);
        assert.deepEqual(await chances("Goat Shank"), ["10%", "20%"]);
        assert.deepEqual(await chances("Valaark Fatecharm Fragment"), ["5%"]);
        if (!javaScriptEnabled) return;
        await page.waitForFunction(() => window.__sitebooted);
        const filter = page.getByRole("combobox", { name: "Hunt target" });
        await filter.selectOption("goat");
        const pins = targets.getByRole("link", { name: /Show Goat/ });
        assert.equal(await pins.count(), 2);
        assert.notEqual(
          await pins.first().getAttribute("href"),
          await pins.last().getAttribute("href"),
        );
        await page.locator("#skill-slider").press("End");
        assert.deepEqual(await chances("Goat Shank"), ["60%", "70%"]);
        assert.deepEqual(await chances("Goat Meat"), ["20%", "30%"]);
        await filter.selectOption("panther");
        assert.deepEqual(await chances("Panther Hide"), ["7.84%"]);
        await page
          .locator("#calculator")
          .getByRole("button", { name: "Reset" })
          .click();
        assert.deepEqual(await chances("Panther Loin"), ["10%"]);
      },
      { javaScriptEnabled },
    );
  }

  await check(
    "Hunting locations agree across items, monsters and the map",
    async (page) => {
      await page.goto("/items/goat_shank");
      await page.waitForFunction(() => window.__sitebooted);
      const compare = page.getByRole("link", {
        name: "Compare drops at your skill level",
      });
      await compare.waitFor();
      const pins = page.locator(
        'main a[href*="map?entity=goat_"][href*="etype=monster"]',
      );
      assert.equal(await pins.count(), 2);
      const links = await pins.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("href")).sort(),
      );
      await compare.click();
      await page.waitForURL(/hunter\?animal=goat#targets$/);
      await page.waitForFunction(
        () =>
          document.querySelector('[aria-label="Hunt target"]')?.value ===
          "goat",
      );
      const guidePins = page.locator('#targets a[href*="map?entity=goat_"]');
      assert.deepEqual(
        await guidePins.evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute("href")).sort(),
        ),
        links,
      );
      await guidePins.last().tap();
      await page.waitForURL(/map\?/);
      await page.getByText("Drops at 0% Hunting", { exact: true }).waitFor();
      await page.getByText("Goat Shank", { exact: true }).first().waitFor();
      await page.goto("/monsters/goat");
      await compare.waitFor();
      for (const level of ["Lv. 15", "Lv. 6 - 19"])
        await page
          .getByText("The Lone-lands · " + level, { exact: true })
          .first()
          .waitFor();
    },
  );

  await check(
    "Bloodfin Trout across fishing spots and loadouts",
    async (page) => {
      await page.goto("/items/bloodfin_trout");
      await page
        .getByText("Compare spots for Bloodfin Trout", { exact: true })
        .click();
      const finder = page.locator("#find-fish");
      await finder
        .getByText("Bloodfin Trout", { exact: true })
        .last()
        .waitFor();
      assert.equal(
        await finder.getByRole("combobox").inputValue(),
        "bloodfin_trout",
      );
      assert.equal(await finder.locator("li").count(), 5);
      assert.equal(
        await finder.getByText("Unmapped", { exact: true }).count(),
        2,
      );
      assert.equal(
        await finder.getByText("Needs 29%", { exact: true }).count(),
        2,
      );
      await page.locator("#fishing-skill").press("End");
      await page
        .getByRole("combobox", { name: "Fishing rod", exact: true })
        .selectOption({ index: 8 });
      assert.equal(await finder.getByText("20%", { exact: true }).count(), 2);
      const pieces = page.locator("#calculator input[type=checkbox]");
      assert.equal(await pieces.count(), 3);
      for (const piece of await pieces.all()) await piece.check();
      assert.equal(await finder.getByText("22%", { exact: true }).count(), 2);
      await page
        .locator("#calculator")
        .getByRole("button", { name: "Reset" })
        .click();
      assert.equal(
        await finder.getByText("Needs 29%", { exact: true }).count(),
        2,
      );
    },
  );

  await check("Saved pickaxe and harvest quantities", async (page) => {
    await page.goto("/items/sapphire");
    await page.getByText("Compare pickaxes and Mining chances").first().click();
    await page
      .locator("#gems")
      .getByText("Rusty Pickaxe · 0% Mining", { exact: false })
      .waitFor();
    const calc = page.locator("#calculator");
    await calc.locator("#pickaxe").selectOption({ index: 4 });
    await calc.locator("#skill").press("End");
    await calc.getByText("Save on this device", { exact: true }).click();
    await page.reload();
    await calc.getByText("Saved on this device").waitFor();
    assert.equal(await calc.locator("#skill").inputValue(), "100");
    await calc.getByText("Forget", { exact: true }).click();
    await page.goto("/items/bellflower");
    await page.getByText("Plan a harvest").first().click();
    const plan = page.locator("#harvest-plan");
    await plan.locator("input").fill("21");
    await plan.getByText("630g", { exact: true }).waitFor();
    assert.match(await plan.innerText(), /11 - 21/);
    const seller = plan.getByRole("link", { name: "Elaris Moonwhisper" });
    await seller.locator("img").evaluate((image) => image.decode());
    assert.match(
      await plan.innerText(),
      /Elaris Moonwhisper\s+630g for 21 \(30g each\)/,
    );
    await page.goto("/mechanics/inventory");
    assert.match(
      await page.locator("#house-chests").textContent(),
      /Elven Kingdom:\s+Honored/,
    );
  });
  await check(
    "Quest chain opens by choice and by direct link",
    async (page) => {
      await page.goto("/quests/the_alchemist_apprentice_i");
      await page.waitForFunction(() => window.__sitebooted);
      const graph = page.locator("#chain > div");
      assert.equal(await graph.isVisible(), false);
      await page.locator("#chain summary").first().press("Enter");
      await graph.waitFor();
      await page.goto("/quests/the_alchemist_apprentice_i#chain");
      await page.reload();
      await page.waitForFunction(() => window.__sitebooted);
      await graph.waitFor();
    },
  );
  for (const viewport of [phone, { width: 1440, height: 900 }]) {
    await check(
      "Single quest reward and recipe " + viewport.width,
      async (page) => {
        await page.goto("/items/unpowered_imperial_executioner");
        await page.waitForFunction(() => window.__sitebooted);
        const main = page.locator("main");
        await main.locator(".tooltip-body").first().waitFor();
        const text = await main.innerText();
        assert.match(text, /Choose instead of Unpowered Requiem of Valorath/);
        assert.match(text, /Warrior/);
        assert.match(text, /50 \(VT 175\)/);
        assert.equal(await main.locator("table").count(), 0);
        await main.locator('a[href="/quests/14_an_empires_legacy"]').waitFor();
        await main.getByRole("link", { name: "View recipe" }).click();
        await page.waitForURL(/\/recipes\//);
      },
      { viewport, hasTouch: viewport === phone },
    );
  }
  await check(
    "A short spawn location uses the full zone column",
    async (page) => {
      await page.goto("/monsters/valaark");
      await page.waitForFunction(() => window.__sitebooted);
      await page.evaluate(() => document.fonts.ready);
      const zone = page.locator("#spawns tbody td").first();
      assert.match(await zone.innerText(), /Northern Halls of Valaark/);
      assert(
        await zone.evaluate((cell) => {
          const range = document.createRange();
          range.selectNodeContents(cell);
          return (
            range.getBoundingClientRect().height <=
            parseFloat(getComputedStyle(cell).lineHeight) + 1
          );
        }),
      );
    },
    { viewport: { width: 1440, height: 900 }, hasTouch: false },
  );
  await check("Readable combat and reputation details", async (page) => {
    await page.goto("/monsters/valaark");
    await page.waitForFunction(() => window.__sitebooted);
    assert.equal(await page.locator("#combat").getAttribute("open"), null);
    await page.locator('a[href="#combat"]').first().click();
    await page.locator("#combat[open]").waitFor();
    await page.reload();
    await page.locator("#combat[open]").waitFor();
    const skill = page.locator('#abilities a[href^="/skills/"]').first();
    await skill.waitFor();
    assert(
      await skill.evaluate((el) =>
        [...el.querySelectorAll("span")].every(
          (s) => s.scrollWidth <= s.clientWidth + 1,
        ),
      ),
    );
    await page.goto("/factions/elven_kingdom");
    await page.waitForFunction(() => window.__sitebooted);
    const vendor = page.locator("main table").first();
    assert.match(await vendor.innerText(), /Elaris Moonwhisper/);
    assert(
      await vendor.evaluate(
        (table) =>
          table.getBoundingClientRect().right <= innerWidth &&
          [...table.querySelectorAll("td")].every(
            (cell) => cell.scrollWidth <= cell.clientWidth + 1,
          ),
      ),
    );
  });
  await check("Alchemy to station and harvest", async (page) => {
    await page.goto("/professions/alchemy");
    await page.locator("input[type=range]").first().fill("30");
    await page
      .getByPlaceholder("Search recipes, effects or ingredients")
      .fill("Greater Potion of Healing");
    await page.getByText("Plan this recipe", { exact: true }).click();
    const plan = page.locator("#materials");
    await plan.getByLabel("Quantity to make").fill("19");
    await plan.getByLabel("Rose Essence owned").fill("7");
    await plan.getByText("2 500g before discounts").waitFor();
    await plan.locator('a[href*="item=rose_essence"]').click();
    await page.waitForURL(/herbalism/);
    await page.waitForFunction(
      () => document.querySelector("#harvest-plan input")?.value === "31",
    );
    await page.goBack();
    await plan.getByText("38 total · Need 31 more").waitFor();
    await page.getByText("Alchemy tables (7)").click();
    await page.locator('a[href*="etype=alchemy_table"]').first().waitFor();
  });
  await check("Recipe planning at fixed skill", async (page) => {
    const plan = page.locator("#materials");
    const goal = plan.getByLabel("Quantity to make");
    const skill = plan.locator("#recipe-skill");
    await page.goto("/recipes/potion_of_healing");
    await plan.locator("summary").first().click();
    await goal.fill("19");
    await plan.getByText("19 batches · 100% success").waitFor();
    await plan.getByText("Need 38").waitFor();
    await page.goto("/recipes/greater_potion_of_healing");
    await plan.locator("summary").first().click();
    await goal.fill("19");
    await plan.getByText("Ingredients for 48 tries").waitFor();
    await plan.getByText("57.8%").waitFor();
    await plan.getByLabel("Rose Essence owned").fill("7");
    await plan.getByText("90% or better").click();
    await plan.getByText("Ingredients for 59 tries").waitFor();
    await plan.getByText("118 total · Need 111 more").waitFor();
    await plan.locator('a[href="/items/rose_essence"]').first().click();
    await page.waitForURL("**/items/rose_essence");
    await page.goBack();
    await plan.getByText("118 total · Need 111 more").waitFor();
    assert.equal(await goal.inputValue(), "19");
    await skill.fill("30");
    await plan.getByText("38 total · Need 31 more").waitFor();
    await plan.getByText("Reset").click();
    assert.equal(await goal.inputValue(), "1");
    assert.equal(await skill.inputValue(), "0");
    assert.equal(await plan.getByLabel("Rose Essence owned").inputValue(), "0");
    await page.goto("/recipes/dragonbait_stew");
    await plan.locator("summary").first().click();
    await plan.getByText("Raise Cooking to 10% to try this recipe.").waitFor();
    await skill.fill("10");
    await plan.getByText("1 batch · 100% success").waitFor();
  });
  await check(
    "Theme and calculator with storage disabled",
    async (page) => {
      await page.addInitScript(() =>
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("Blocked", "SecurityError");
          },
        }),
      );
      await page.goto("/professions/mining");
      await page
        .getByText(/Storage unavailable/)
        .first()
        .waitFor();
      await page.locator("#skill").press("End");
      assert.equal(await page.locator("#skill").inputValue(), "100");
      await page.getByRole("button", { name: "Toggle theme" }).first().click();
      await page.locator("html.light").waitFor();
    },
    { viewport: { width: 1440, height: 900 } },
  );
  await check("Zone offers retain eligibility on return", async (page) => {
    await page.goto("/zones/twilight_forest");
    await page.waitForFunction(() => window.__sitebooted);
    const offers = page.locator("#quests");
    await offers.locator("summary").tap();
    await offers.locator("select").selectOption("Rogue");
    await offers.getByLabel("Your level").fill("5");
    await offers.getByLabel("No prior quest").check();
    await offers.getByText("The Alchemist Apprentice I", { exact: true }).tap();
    await page.waitForURL("**/quests/the_alchemist_apprentice_i");
    await page.goBack();
    await offers.getByRole("button", { name: "Reset filters" }).waitFor();
    assert.equal(await offers.locator("select").inputValue(), "Rogue");
    assert.equal(await offers.getByLabel("Your level").inputValue(), "5");
    assert(await offers.getByLabel("No prior quest").isChecked());
    await offers.getByRole("button", { name: "Reset filters" }).tap();
    assert.equal(await offers.locator("select").inputValue(), "");
  });
  await check("Bag limits and XP remaining", async (page) => {
    await page.goto("/mechanics/inventory#bag-plan");
    await page.waitForFunction(() => window.__sitebooted);
    const bag = page.locator("#bag-plan select");
    await bag.selectOption("ashwing_backpack");
    assert(await bag.locator('[value="ashwing_backpack"]').isDisabled());
    await bag.selectOption("cave_bag");
    await bag.selectOption("cave_bag");
    assert.match(
      await page.locator("#bag-plan output").innerText(),
      /50 inventory slots/,
    );
    await page.goto("/mechanics/experience#levels");
    await page.waitForFunction(() => window.__sitebooted);
    const xp = page.locator("#levels input[type=number]");
    await xp.fill("100");
    assert.match(
      (await page.locator("#levels dl[aria-live]").innerText()).replace(
        /\s/g,
        "",
      ),
      /6010/,
    );
    await xp.fill("-1");
    await page.locator("#levels [role=alert]").waitFor();
  });
  await check("Sapphire sources by zone and eligible kills", async (page) => {
    await page.goto("/items/sapphire");
    const zone = page.getByLabel("Drop zone");
    await zone.selectOption({ label: "Abandoned Mines" });
    await page.getByLabel("Kills", { exact: true }).fill("25");
    await page.getByText("63.96% in 25 kills", { exact: true }).waitFor();
    await page.waitForFunction(() =>
      location.search.includes("abandoned_mines"),
    );
    await page.reload();
    await page.getByText("2 of 279 results", { exact: true }).waitFor();
    assert.equal(await zone.inputValue(), "abandoned_mines");
  });
  await check("Rogue skill costs and rank changes", async (page) => {
    await page.goto("/classes/rogue");
    await page.waitForFunction(() => window.__sitebooted);
    const card = page.locator("#progression");
    await card.locator("select").last().selectOption({ index: 5 });
    await card.getByText("500%", { exact: true }).waitFor();
    await card.getByText("350", { exact: true }).waitFor();
    await card.locator("select").first().selectOption("stab");
    assert.equal(await card.locator("select").last().inputValue(), "1");
  });
  await check(
    "Profession objectives, variants and rewards fit the guide",
    async (page) => {
      for (const [route, section] of [
        ["mining", "#uses"],
        ["fishing", "#fishing-spots"],
        ["alchemy", "#quests"],
        ["adventuring", "#adventurer-quests"],
        ["scroll_mastery", "#craftable-scrolls"],
      ]) {
        await page.goto("/professions/" + route);
        await page.waitForFunction(() => window.__sitebooted);
        const list = page.locator(section);
        const summary = list.locator(":scope > summary");
        if (await summary.count()) await summary.press("Enter");
        await page.evaluate(() => document.fonts.ready);
        const rows = list.locator("tbody tr");
        await rows.first().waitFor();
        if (route === "mining") {
          const variants = rows.filter({
            hasText: "Journey into the Frozen Abyss",
          });
          assert.equal(await variants.count(), 4);
          assert.equal(
            new Set(await variants.locator("td:first-child").allInnerTexts())
              .size,
            4,
          );
        }
        if (route === "alchemy")
          await rows
            .first()
            .locator('a[href^="/npcs/"] img')
            .evaluate((image) => image.decode());
        assert(
          await rows.evaluateAll((elements) =>
            elements.every((row) =>
              [...row.cells].every((cell) => {
                const rect = cell.getBoundingClientRect();
                return (
                  rect.left >= 0 &&
                  rect.right <= innerWidth &&
                  cell.scrollWidth <= cell.clientWidth + 1
                );
              }),
            ),
          ),
          route + " has a clipped table cell",
        );
      }
    },
    { viewport: { width: 320, height: 700 } },
  );
  await check("Fishing links reveal the selected inventory", async (page) => {
    await page.goto("/professions/fishing#fishing-spots");
    await page.waitForFunction(() => window.__sitebooted);
    await page.locator("#fishing-spots[open]").waitFor();
    const rods = page
      .getByRole("navigation", { name: "Page sections" })
      .getByRole("link", { name: "Rods" });
    await rods.tap();
    const list = page.locator("#fishing-rods[open]");
    await list.waitFor();
    await list.locator("summary").first().press("Enter");
    await list.waitFor({ state: "detached" });
    await rods.press("Enter");
    await list.waitFor();
  });
  await check("Fishing spot and rod navigation", async (page) => {
    await page.goto("/professions/fishing", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__sitebooted);
    for (const label of ["Fishing spot", "Fishing rod"]) {
      const field = page.getByRole("combobox", { name: label, exact: true });
      const previous = page.getByRole("button", {
        name: "Previous " + label.toLowerCase(),
        exact: true,
      });
      const next = page.getByRole("button", {
        name: "Next " + label.toLowerCase(),
        exact: true,
      });
      await field.selectOption({ index: 0 });
      const first = await field.inputValue();
      assert(await previous.isDisabled());
      await next.focus();
      await page.keyboard.press("Enter");
      assert.notEqual(await field.inputValue(), first);
      await previous.tap();
      assert.equal(await field.inputValue(), first);
    }
  });

  await check(
    "Gathering tools and skill caps update the results and reset",
    async (page) => {
      for (const [route, selector] of [
        ["mining", "#calculator"],
        ["radiant_seeker", "#chance"],
      ]) {
        await page.goto("/professions/" + route);
        await page.waitForFunction(() => window.__sitebooted);
        const section = page.locator(selector);
        const slider = section.getByRole("slider");
        const results = section.locator("dl");
        const initial = await results.innerText();
        if (route === "mining") {
          const tool = section.getByRole("combobox");
          await tool.selectOption({
            index: (await tool.locator("option").count()) - 1,
          });
          assert.notEqual(await results.innerText(), initial);
        } else {
          assert.match(initial, /87\.5%/);
        }
        await slider.press("End");
        assert.equal(
          await results.locator("dd").last().innerText(),
          route === "mining" ? "0" : "0%",
        );
        await section.getByRole("button", { name: "Reset" }).tap();
        assert.equal(await results.innerText(), initial);
      }
    },
  );

  await check(
    "Herbalism recipe previews work with keyboard and pointer",
    async (page) => {
      await page.goto("/professions/herbalism");
      await page.waitForFunction(() => window.__sitebooted);
      const plant = page
        .locator("#uses details")
        .filter({ hasText: "Bellflower" })
        .first();
      const summary = plant.locator("summary");
      await summary.click();
      const link = plant.locator('a[href^="/items/"]').first();
      const preview = page.locator('[data-slot="hover-card-content"]');
      await summary.focus();
      await page.keyboard.press("Tab");
      assert(await link.evaluate((node) => node === document.activeElement));
      await preview.waitFor();
      await page.keyboard.press("Escape");
      await preview.waitFor({ state: "hidden" });
      await link.hover();
      await preview.waitFor();
      assert(
        (await preview.innerText()).includes((await link.innerText()).trim()),
      );
    },
    { viewport: { width: 1440, height: 900 }, hasTouch: false },
  );

  async function interrupt(page, path, requestPattern, checkFallback) {
    let fail = true;
    let attempts = 0;
    // The database request originates in a dedicated worker.
    await page.context().route(requestPattern, (route) => {
      attempts++;
      return fail ? route.abort("internetdisconnected") : route.continue();
    });
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const retry = page.getByRole("button", { name: "Retry", exact: true });
    await retry.waitFor();
    assert(attempts > 0, "Failure must come from an intercepted request");
    await page.getByRole("alert").first().waitFor();
    await checkFallback(page);
    // Chromium can still serve dedicated worker requests while its page
    // is offline. Keep intercepting until the connection is restored.
    await page.context().setOffline(true);
    const before = attempts;
    await retry.click();
    await retry.waitFor();
    assert(attempts > before, "Retry must issue a new request");
    await page.context().setOffline(false);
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

  await check("Combat effect picker and narrow tables", async (page) => {
    await page.goto("/mechanics/combat");
    await page.waitForFunction(() => window.__sitebooted);
    const nav = page.getByRole("navigation", { name: "Damage reference" });
    await nav.getByText("AC bypass").tap();
    const example = page.getByRole("region", {
      name: "Armor penetration example",
    });
    await example.locator("select").selectOption("6");
    for (const value of ["350", "500%", "30%"])
      await example.getByText(value, { exact: true }).waitFor();
    await nav.getByText("Hit sequence").tap();
    await page.waitForURL("**/combat#damage-pipeline");
    assert.equal(await page.locator("#damage-pipeline ol li").count(), 16);
    await nav.getByText("Starting damage").press("Enter");
    await page.waitForURL("**/combat#damage-formulas");
    assert.equal(
      await page.locator("#damage-formulas .formulas dt").count(),
      18,
    );
    const picker = page.getByRole("combobox", { name: "Effect", exact: true });
    const longest = await picker.evaluate(
      (el) =>
        Array.from(el.options).reduce((a, b) =>
          a.text.length > b.text.length ? a : b,
        ).value,
    );
    await picker.focus();
    await picker.selectOption(longest);
    assert.equal(await picker.inputValue(), longest);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    // ResizeObserver updates tabindex after layout. Resizing can change
    // which table is first in the tab order between focus and the assertion.
    const region = (
      await page.waitForFunction(() =>
        Array.from(document.querySelectorAll('.ref-table [role="group"]')).find(
          (node) => node.scrollWidth > node.clientWidth && node.tabIndex === 0,
        ),
      )
    ).asElement();
    assert(region);
    await region.focus();
    assert(await region.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction((el) => el.scrollLeft > 0, region);
    await page.keyboard.press("Tab");
    assert.ok(await region.evaluate((el) => el !== document.activeElement));
  });

  const desktop = { width: 1440, height: 900 };
  for (const [profession, term, effect] of [
    ["alchemy", "Cold Resistance Potion", "Increases Cold Resistance"],
    ["cooking", "Dragonbait Stew", "Valaark"],
  ]) {
    await check(profession + " recipe navigation and sources", async (page) => {
      await page.goto("/professions/" + profession);
      await page.waitForFunction(() => window.__sitebooted);
      const list = page.locator("#recipes");
      const tier = list.locator(":scope > details").first();
      const summary = tier.locator(":scope > summary");
      await summary.focus();
      await page.keyboard.press("Space");
      assert(await tier.evaluate((el) => el.open));
      await page.keyboard.press("Tab");
      assert(await tier.locator("a:focus").count());
      await summary.focus();
      await page.keyboard.press("Enter");
      assert(!(await tier.evaluate((el) => el.open)));
      await list.getByRole("searchbox").fill(term);
      const recipe = list.locator("article").filter({ hasText: term }).first();
      assert((await recipe.innerText()).includes(effect));
      const sources = recipe.locator("summary").first();
      await sources.tap();
      await recipe.locator('a[href*="map"]').first().waitFor();
      await sources.tap();
      await list.getByRole("button", { name: "Clear", exact: true }).click();
      assert.equal(await list.getByRole("searchbox").inputValue(), "");
    });
  }
  await check(
    "Exploring retains checked discoveries through searches",
    async (page) => {
      await page.goto("/professions/exploring");
      await page.waitForFunction(() => window.__sitebooted);
      const list = page.locator("#areas");
      const search = list.getByRole("searchbox");
      const areas = list.locator("li");
      assert.equal(await areas.count(), 47);
      const destinations = await areas
        .locator('a[href*="subZones"]')
        .evaluateAll((links) => links.map((a) => a.href));
      assert.equal(destinations.length, 45);
      assert.equal(new Set(destinations).size, destinations.length);
      const cities = list.getByRole("button", { name: /Filter by Cities/ });
      await cities.click();
      assert.equal(await areas.count(), 5);
      for (const name of ["Bonebreach", "Felarii Village"]) {
        await search.fill(name);
        const area = list.locator("li").filter({ hasText: name }).first();
        const url = new URL(
          await area
            .getByRole("link", { name: /boundaries on map/ })
            .evaluate((a) => a.href),
        );
        assert.deepEqual(url.searchParams.get("layers")?.split(",").sort(), [
          "subZones",
          "tiles",
        ]);
        assert(
          ["x", "y", "z"].every(
            (k) =>
              url.searchParams.has(k) &&
              Number.isFinite(Number(url.searchParams.get(k))),
          ),
        );
        await area.getByRole("checkbox").check();
      }
      await search.fill("");
      assert.equal(await list.locator("li input:checked").count(), 2);
      assert.match(await list.locator("output").innerText(), /4\.26%/);
      await list.getByLabel("Undiscovered only").check();
      assert.equal(await areas.count(), 3);
      assert.equal(await list.locator("li input:checked").count(), 0);
      await list.getByRole("button", { name: "Clear filters" }).click();
      assert.equal(await areas.count(), 47);
      await page.reload();
      await page.waitForFunction(() => window.__sitebooted);
      assert.equal(await list.locator("li input:checked").count(), 2);
    },
  );
  await check("Treasure clues and relic filter", async (page) => {
    await page.goto("/professions/treasure_hunter");
    await page.waitForFunction(() => window.__sitebooted);
    const quest = page
      .locator("#treasure-maps article")
      .filter({ hasText: "Red Scabbard" });
    assert(await quest.locator('a[href^="/quests/"]').count());
    assert(await quest.locator('a[href*="etype=treasure"]').count());
    assert.equal(await quest.locator('a[href="#sources"]').count(), 0);
    const rewards = page.locator("#calculator");
    const slider = rewards.getByRole("slider");
    const result = rewards.locator("dd").first();
    const base = await result.innerText();
    await slider.press("End");
    assert.notEqual(await result.innerText(), base);
    await rewards.getByRole("button", { name: "Reset" }).click();
    assert.equal(await result.innerText(), base);
    await rewards.locator("#rewards summary").tap();
    const rows = rewards.locator("tbody tr");
    const all = await rows.count();
    const filter = rewards.getByRole("checkbox");
    await filter.check();
    const relics = await rows.count();
    assert(relics > 0 && relics < all);
    await filter.uncheck();
    assert.equal(await rows.count(), all);
  });
  await check(
    "Lore book comparisons keep bonus columns aligned",
    async (page) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/professions/lore_keeping");
      await page.waitForFunction(() => window.__sitebooted);
      await page.evaluate(() => document.fonts.ready);
      const books = page.locator("#books");
      const rows = books.locator(":scope > ul > li");
      assert.equal(await rows.count(), 17);
      const elder = books
        .locator('a[href="/monsters/teleri_elder"] img')
        .first();
      await elder.scrollIntoViewIfNeeded();
      await elder.evaluate((img) => img.decode());
      const bonuses = await rows
        .locator(".gains")
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getBoundingClientRect().left),
        );
      assert.equal(bonuses.length, 17);
      assert.equal(new Set(bonuses).size, 1);
      await books.getByRole("combobox").selectOption("wisdom");
      assert.equal(await rows.count(), 5);
      for (const row of await rows.all())
        assert.match(await row.innerText(), /WIS/);
      await books.getByRole("combobox").selectOption("");
      assert.equal(await rows.count(), 17);
    },
  );
  await check(
    "Lore sources and map links without JavaScript",
    async (page) => {
      await page.goto("/professions/lore_keeping");
      const books = page.locator("#books");
      const record = books
        .locator(":scope > ul > li")
        .filter({ hasText: "A Record of the Scaled Tribe" });
      await record.locator("summary").first().click();
      await record.locator('a[href$="/monsters/lizardman_zealot"]').waitFor();
      assert(
        await record.locator('a[href*="entity=beneath_the_roots"]').count(),
      );
      assert(
        await books
          .locator('a[href*="/quests/the_rise_of_the_skarrs"]')
          .count(),
      );
    },
    { javaScriptEnabled: false },
  );
  for (const profession of ["lore_keeping", "scroll_mastery"]) {
    await check(
      profession + " independent links and row disclosure",
      async (page) => {
        await page.goto("/professions/" + profession);
        await page.waitForFunction(() => window.__sitebooted);
        const toggle = page.locator("button[data-disclosure]").first();
        await toggle.focus();
        await page.keyboard.press("Space");
        assert.equal(await toggle.getAttribute("aria-expanded"), "true");
        await page.keyboard.press("Enter");
        assert.equal(await toggle.getAttribute("aria-expanded"), "false");
        await page.keyboard.press("Tab");
        assert.ok(await page.locator("a:focus").count());
        const cell = toggle.locator("..");
        if (profession === "lore_keeping") {
          await cell.getByText("+2 DEX", { exact: true }).click();
        } else {
          await cell.locator("..").click({ position: { x: 6, y: 6 } });
        }
        assert.equal(await toggle.getAttribute("aria-expanded"), "true");
      },
    );
  }

  await check(
    "desktop reference tables fit",
    async (page) => {
      for (const path of [
        "/classes/bard",
        "/monsters/fire_templar",
        "/items",
        "/quests",
        "/monsters",
        "/npcs",
        "/gather-items",
        "/altars",
        "/summons",
        "/chests",
        "/professions/slayer",
      ]) {
        await page.goto(path, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => window.__sitebooted);
        await page.evaluate(() => document.fonts.ready);
        const tables = page.locator(".data-table-container:visible");
        assert.ok(await tables.count(), path);
        for (const table of await tables.all()) {
          assert.ok(
            await table.evaluate(
              (node) => node.scrollWidth <= node.clientWidth + 1,
            ),
            path,
          );
        }
      }
    },
    { viewport: desktop, hasTouch: false },
  );

  for (const width of [360, 430]) {
    for (const colorScheme of ["dark", "light"]) {
      await check(
        "phone item comparisons " + width + " " + colorScheme,
        async (page) => {
          const table = page.locator(".data-table-container").first();
          for (const [query, label] of [
            ["", "Req. Level"],
            [
              "?items.stats=health_bonus%2Cmana_bonus%3Bany&items.sort=name%3Aasc&items.page=2",
              "Hit Points",
            ],
          ]) {
            await page.goto("/items" + query);
            await page
              .getByText("Item filters ready.", { exact: true })
              .waitFor({ state: "attached" });
            await page.evaluate(() => document.fonts.ready);
            assert.deepEqual(
              (await table.getByRole("columnheader").allTextContents())
                .slice(0, 3)
                .map((s) => s.trim()),
              ["Name", "Quality", label],
            );
            const names = table.locator("tbody .identifier-cell a");
            assert.ok(
              (await names.allTextContents()).some(
                (name) => name.trim().length >= 25,
              ),
            );
            assert.ok(
              await table.evaluate((region) => {
                const limit = region.getBoundingClientRect().right - 40;
                return [...region.querySelectorAll("tr")].every((row) => {
                  const [name, quality, value] = row.cells;
                  const a = name.getBoundingClientRect(),
                    b = quality.getBoundingClientRect(),
                    c = value.getBoundingClientRect();
                  return (
                    a.left === b.left &&
                    a.bottom <= b.top &&
                    a.right === c.left &&
                    c.right <= limit &&
                    [name, quality, value].every(
                      (el) => el.scrollWidth <= el.clientWidth + 1,
                    ) &&
                    name.querySelectorAll("button,a").length === 1
                  );
                });
              }),
              label,
            );
          }
          const name = table.getByRole("button", { name: /^Sort by Name,/ });
          const start = await name.boundingBox();
          await table.evaluate((el) => {
            el.scrollLeft = el.scrollWidth;
          });
          assert.equal((await name.boundingBox()).x, start.x);
          await name.focus();
          for (const heading of ["Quality", "Hit Points", "Mana"]) {
            await page.keyboard.press("Tab");
            const button = table.getByRole("button", {
              name: "Sort by " + heading + ",",
            });
            assert.ok(
              await button.evaluate((el) => {
                const box = el.getBoundingClientRect();
                const region = el.closest(".data-table-container");
                const pinned = region
                  .querySelector("th.identifier-cell")
                  .getBoundingClientRect();
                return (
                  el.matches(":focus-visible") &&
                  box.left - 4 >=
                    (el.closest("th").cellIndex === 1
                      ? pinned.left
                      : pinned.right) &&
                  box.right + 4 <= region.getBoundingClientRect().right
                );
              }),
              heading,
            );
          }
        },
        { viewport: { width, height: 844 }, colorScheme },
      );
    }
  }

  for (const colorScheme of ["dark", "light"]) {
    await check(
      "sticky name clears keyboard focus " + colorScheme,
      async (page) => {
        await page.goto("/items");
        await page.waitForFunction(() => window.__sitebooted);
        const table = page.locator(".data-table-container").first();
        await table.getByRole("button", { name: /^Sort by Name,/ }).focus();
        await page.keyboard.press("Tab");
        assert.ok(
          await table
            .getByRole("button", { name: /^Sort by Quality,/ })
            .evaluate((el) => el.matches(":focus-visible")),
        );
        await page.keyboard.press("Tab");
        const next = table.getByRole("button", {
          name: /^Sort by Req. Level,/,
        });
        assert.ok(
          await next.evaluate((button) => {
            const region = button.closest(".data-table-container");
            const name = region.querySelector("th.identifier-cell");
            const bounds = region.getBoundingClientRect();
            const left =
              getComputedStyle(name).position === "sticky"
                ? name.getBoundingClientRect().right
                : bounds.left;
            const rect = button.getBoundingClientRect();
            const outline = parseFloat(getComputedStyle(button).outlineWidth);
            return (
              button.matches(":focus-visible") &&
              outline > 0 &&
              rect.left - outline >= left &&
              rect.right + outline <= bounds.right
            );
          }),
        );
        const focusColor = await next.evaluate(
          (el) => getComputedStyle(el).outlineColor,
        );
        const pager = page
          .getByLabel("Go to next page", { exact: true })
          .first();
        const initial = await pager.evaluate((el) => {
          el.focus();
          const style = getComputedStyle(el);
          return [
            el.matches(":focus-visible"),
            style.outlineColor,
            style.outlineWidth,
          ];
        });
        assert.deepEqual(initial, [true, focusColor, "2px"]);
      },
      { colorScheme },
    );
  }

  for (const [viewport, colorScheme] of [
    [phone, "dark"],
    [desktop, "dark"],
    [phone, "light"],
  ]) {
    await check(
      "reference links and navigation " + colorScheme + " " + viewport.width,
      async (page) => {
        await page.goto("/items?items.item_type=equipment", {
          waitUntil: "domcontentloaded",
        });
        await page
          .getByText("Item filters ready.", { exact: true })
          .waitFor({ state: "attached" });
        const items = page.locator('tbody a[href^="/items/"]:visible');
        await items.first().waitFor();
        await checkItemContrast(page);
        // LinkPreview mounts asynchronously once item tooltips arrive.
        if (page.viewportSize().width > 640) {
          await page
            .locator("tbody a[data-link-preview-trigger]")
            .first()
            .waitFor();
        }
        for (const name of [
          "Fabled Cave Keeper Pants",
          "Valaark's Worldheart",
        ]) {
          await page.getByRole("link", { name, exact: true }).first().waitFor();
        }
        const styles = await items.evaluateAll((links) =>
          links.map((link) => {
            const style = getComputedStyle(link);
            return {
              tier: link.closest("tr").cells[1].innerText.trim(),
              neutral: style.color === getComputedStyle(document.body).color,
              underline: style.textDecorationLine.includes("underline"),
            };
          }),
        );
        assert(new Set(styles.map((row) => row.tier)).size > 1);
        assert(
          styles.every((row) => row.neutral && row.underline),
          "Equipment navigation must remain recognizable independently of rarity",
        );
        await page
          .getByRole("button", { name: "Search the compendium" })
          .first()
          .click();
        await page
          .getByPlaceholder("Search items, monsters, mechanics...")
          .fill("Iron Ore");
        await page
          .getByRole("option")
          .filter({ hasText: "Gathering Resource" })
          .filter({ hasText: "Iron Ore" })
          .first()
          .click();
        await page.waitForURL("**/gather-items/iron_ore");
        await page
          .getByRole("link", { name: "Mining", exact: true })
          .first()
          .click();
        await page.waitForURL("**/professions/mining");
        await page
          .locator('a[href$="/gather-items/iron_ore"]')
          .first()
          .waitFor({ state: "attached" });
        await page.goto("/items/pack_100_arrows");
        assert.match(
          await page
            .locator('meta[name="description"]')
            .getAttribute("content"),
          /100 × Arrow/,
        );
        await page.locator('a[href$="/items/arrow"]').first().waitFor();
        await page.goto("/quests/29_urzak");
        await page
          .locator('a[href$="/monsters/urzak_the_untamed"]')
          .first()
          .click();
        await page.waitForURL("**/monsters/urzak_the_untamed");
        await page
          .locator('a[href*="map?entity=urzak_the_untamed"]')
          .first()
          .click();
        await page.waitForURL((url) => url.pathname === "/map");
        await page.getByText("Savage Blood", { exact: true }).first().waitFor();
        const lootLink = page
          .getByRole("link", { name: "Savage Blood", exact: true })
          .first();
        await checkTarget(lootLink);
        assert.equal(
          await lootLink.evaluate((link) =>
            document
              .getElementById(link.getAttribute("aria-describedby"))
              ?.textContent.trim(),
          ),
          "Epic",
        );
        const loot = await lootLink.evaluate((link) => {
          const sample = document.createElement("span");
          sample.style.color = "var(--quality-text-epic)";
          link.parentElement.append(sample);
          const expected = getComputedStyle(sample).color;
          sample.remove();
          return {
            color: getComputedStyle(link).color,
            expected,
            text: link.parentElement.innerText.trim(),
            underline: getComputedStyle(link).textDecorationLine,
          };
        });
        assert.equal(loot.color, loot.expected);
        assert.equal(loot.text, "Savage Blood");
        assert.equal(loot.underline, "underline");
        assert.equal(
          new URL(page.url()).searchParams.get("entity"),
          "urzak_the_untamed",
        );
      },
      { viewport, colorScheme },
    );
  }

  await checkServerFailure();
  for (const viewport of [phone, { width: 1440, height: 900 }]) {
    for (const colorScheme of ["dark", "light"]) {
      await check(
        "Recovery without scripts " + viewport.width + " " + colorScheme,
        async (page) => {
          for (const path of [
            "/never-published-test",
            "/tools/combat-simulator",
            "/items/missing%20test",
          ]) {
            const response = await page.goto(path);
            assert.equal(response.status(), 404);
            assert.match(response.headers()["content-type"], /text\/html/);
            assert.ok((await page.title()).startsWith("404"));
            assert.equal(
              await page.locator('meta[name="robots"]').getAttribute("content"),
              "noindex",
            );
            assert.equal(
              await page.locator("main h1").innerText(),
              "Page not found",
            );
            const links = page
              .getByRole("navigation", { name: "Recovery links" })
              .getByRole("link");
            assert.deepEqual(
              await links.evaluateAll((nodes) => nodes.map((a) => a.pathname)),
              ["/", "/items", "/monsters", "/zones", "/map"],
            );
            assert.ok(await page.locator("main button.js-only").isHidden());
            assert.ok(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
            );
          }
        },
        { viewport, colorScheme, javaScriptEnabled: false },
      );
    }
  }
  await check("Recovery search and missing resources", async (page) => {
    const response = await page.goto(
      "/items/iron%20ore_old?private=do-not-search#foo",
    );
    assert.equal(response.status(), 404);
    await page.waitForFunction(() => window.__sitebooted);
    assert.equal(
      await page
        .getByRole("link", { name: "Browse Items", exact: true })
        .getAttribute("href"),
      "/items",
    );
    const button = page.locator("main button.js-only");
    await button.focus();
    await button.press("Enter");
    const input = page.getByPlaceholder("Search items, monsters, mechanics...");
    await input.waitFor();
    assert.equal(await input.inputValue(), "iron ore old");
    assert.ok(await input.evaluate((el) => document.activeElement === el));
    await input.fill("Iron Ore");
    await page.keyboard.press("Escape");
    for (const [tag, extension] of [
      ["img", "webp"],
      ["script", "js"],
      ["link", "css"],
    ]) {
      const path = "/missing-asset-test." + extension;
      const pending = page.waitForResponse(
        (r) => new URL(r.url()).pathname === path,
      );
      await page.evaluate(
        ([tag, path]) => {
          const el = document.createElement(tag);
          if (tag === "link") {
            el.rel = "stylesheet";
            el.href = path;
          } else el.src = path;
          document.head.append(el);
        },
        [tag, path],
      );
      const asset = await pending;
      assert.equal(asset.status(), 404);
      assert.doesNotMatch(asset.headers()["content-type"] ?? "", /text\/html/);
    }
  });
  await check(
    "missing page and no-script links",
    async (page) => {
      const missing = await page.goto("/items/compendium-missing-fixture");
      assert.equal(missing.status(), 404);
      await page.goto("/gather-items/iron_ore");
      await page.locator('a[href$="/professions/mining"]').first().waitFor();
      await page.locator('a[href*="map?entity=iron_ore"]').first().waitFor();
    },
    { javaScriptEnabled: false },
  );

  await check(
    "retained filter, sort and page after retry and Back",
    async (page) => {
      await interrupt(
        page,
        "/items?items.sort=name%3Aasc&items.page=2&items.search=a",
        "**/items/list.json",
        staticItems,
      );
      async function restored() {
        await page
          .locator('th[aria-sort="ascending"]')
          .filter({ hasText: "Name" })
          .waitFor();
        await page
          .locator('[data-slot="pagination-link"][aria-current="page"]')
          .filter({ hasText: /^\s*2\s*$/ })
          .first()
          .waitFor();
        assert.equal(
          await page.getByPlaceholder("Search items...").inputValue(),
          "a",
        );
        const first = page.locator('tbody a[href*="/items/"]').first();
        await first.waitFor();
        return first.getAttribute("href");
      }
      const selected = await restored();
      await page.locator('tbody a[href*="/items/"]').first().click();
      await page.waitForURL(
        (url) => url.pathname === new URL(selected, page.url()).pathname,
      );
      await page.goBack();
      assert.equal(await restored(), selected);
    },
  );
  // Allow the initial failure to settle, then hold exactly one retry. Any
  // subsequent recovery goes through the real worker and local preview.
  const database = /\/compendium\.db.*\.gz$/;
  async function holdDatabaseRetry(page, path) {
    const waiting = Promise.withResolvers();
    await page.context().route(database, (route) => route.abort());
    await page.goto(path, {
      waitUntil: "domcontentloaded",
    });
    const retry = page.getByRole("button", { name: "Retry" });
    await retry.waitFor();
    await page.context().unroute(database);
    await page.context().route(
      database,
      (route) => {
        waiting.resolve(route);
      },
      { times: 1 },
    );
    const request = page.waitForRequest(database);
    await retry.click();
    await request;
    const pending = await waiting.promise;
    await page
      .getByRole("status")
      .filter({ hasText: "Loading locations…" })
      .waitFor();
    return pending;
  }

  async function failAndRecover(page, sheet, pending) {
    // The drawer can paint its loading status before its deferred query
    // starts. Keep the outage active whether it joins the held worker
    // request or starts a fresh one after that request fails.
    const unavailable = (route) => route.abort();
    await page.context().route(database, unavailable);
    await pending.abort();
    const retry = sheet.getByRole("button", { name: "Retry" });
    await retry.waitFor();
    await page.context().unroute(database, unavailable);
    await retry.click();
  }

  for (const outcome of ["success", "failure"]) {
    await check(
      "same item restored by Back during late " + outcome,
      async (page) => {
        const pending = await holdDatabaseRetry(
          page,
          "/map?entity=iron_ore&etype=item&x=1300&y=650&z=1",
        );
        const sheet = page.locator('[data-slot="drawer-content"]');
        await sheet.getByRole("button", { name: "Close", exact: true }).click();
        await sheet.waitFor({ state: "detached" });
        await page.waitForURL((url) => !url.searchParams.has("entity"));
        await page.goBack();
        await sheet
          .getByRole("status")
          .filter({ hasText: "Loading locations…" })
          .waitFor();
        const restored = new URL(page.url()).searchParams;
        assert.equal(restored.get("entity"), "iron_ore");
        if (outcome === "failure") {
          await failAndRecover(page, sheet, pending);
        } else {
          await pending.continue();
        }
        await sheet
          .getByText("Rurik Ironbeard", { exact: true })
          .first()
          .waitFor();
        const current = new URL(page.url()).searchParams;
        for (const key of ["entity", "etype", "x", "y", "z"])
          assert.equal(current.get(key), restored.get(key), key);
        await page.goForward();
        await sheet.waitFor({ state: "detached" });
        assert.equal(new URL(page.url()).searchParams.has("entity"), false);
      },
    );
    await check("superseded quest retry with late " + outcome, async (page) => {
      const pending = await holdDatabaseRetry(
        page,
        "/map?entity=29_urzak&etype=quest",
      );
      await page.getByRole("button", { name: "Close", exact: true }).click();
      const sheet = page.locator('[data-slot="drawer-content"]');
      await sheet.waitFor({ state: "detached" });
      await page
        .locator("summary")
        .filter({ hasText: "Markers in view" })
        .click();
      await page
        .getByRole("list", { name: "Markers in view" })
        .getByRole("button")
        .filter({ hasText: "Grimble Stonegear" })
        .click();
      await sheet
        .getByRole("status")
        .filter({ hasText: "Loading details for Grimble Stonegear" })
        .waitFor({ state: "attached" });
      const selected = new URL(page.url()).searchParams.get("entity");
      assert(selected && selected !== "29_urzak");
      if (outcome === "failure") {
        await failAndRecover(page, sheet, pending);
      } else {
        await pending.continue();
      }
      await sheet
        .getByRole("status")
        .filter({ hasText: "Details ready for Grimble Stonegear" })
        .waitFor({ state: "attached" });
      await sheet.getByRole("link", { name: "View Details" }).waitFor();
      assert.equal(new URL(page.url()).searchParams.get("entity"), selected);
      assert.equal(
        await sheet.getByText("Kill Urzak", { exact: true }).count(),
        0,
      );
    });
  }
  await check(
    "encoded filters retain unrelated keys and fragments after Back",
    async (page) => {
      await page.goto(
        "/items?items.search=iron%20ore&amp;items.hide=class&statsPanel=1&tag=keep#catalog",
      );
      async function verify() {
        const link = page.locator('tbody a[href$="/items/iron_ore"]').first();
        await link.waitFor();
        const url = new URL(page.url());
        assert.equal(url.hash, "#catalog");
        assert.equal(url.searchParams.get("items.search"), "iron ore");
        assert.equal(url.searchParams.get("items.hide"), "class");
        assert.equal(url.searchParams.get("tag"), "keep");
        assert.equal(url.searchParams.get("statsPanel"), "1");
        assert.equal(
          await page.getByPlaceholder("Search items...").inputValue(),
          "iron ore",
        );
        return link;
      }
      const link = await verify();
      await link.click();
      await page.waitForURL("**/items/iron_ore");
      await page.goBack();
      await verify();
      await page.goForward();
      await page.waitForURL("**/items/iron_ore");
    },
  );

  await check(
    "stale comparison stats in shared and saved item filters",
    async (page) => {
      const ready = async () => {
        await page
          .getByText("Item filters ready.", { exact: true })
          .waitFor({ state: "attached" });
        await page.locator("tbody a[href*='/items/']").first().waitFor();
      };
      await page.goto("/items?items.stats=health%2Cmana%3Bany");
      await ready();
      assert.equal(new URL(page.url()).searchParams.has("items.stats"), false);
      await page.goto(
        "/items?items.stats=health_bonus%2Cretired%2Chealth_bonus%3Bany",
      );
      await ready();
      const hp = page.getByRole("columnheader", { name: /Hit Points/ });
      await hp.waitFor();
      assert.equal(
        new URL(page.url()).searchParams.get("items.stats"),
        "health_bonus;any",
      );
      await page.evaluate(() =>
        localStorage.setItem(
          "table-state-items",
          JSON.stringify({
            filters: [
              {
                id: "stats",
                value: { stats: ["retired", "mana_bonus"], mode: "all" },
              },
            ],
            ts: Date.now(),
          }),
        ),
      );
      await page.goto("/items");
      await ready();
      await page.getByRole("columnheader", { name: /Mana/ }).waitFor();
      assert.equal(
        new URL(page.url()).searchParams.get("items.stats"),
        "mana_bonus;all",
      );
    },
  );

  await check(
    "typing, sorting and paging retain the shared URL across reload",
    async (page) => {
      const warnings = [];
      page.on("console", (msg) => {
        if (/history\.(replaceState|pushState)/.test(msg.text()))
          warnings.push(msg.text());
      });
      await page.goto("/items?tag=keep#catalog");
      const search = page.getByPlaceholder("Search items...");
      await page
        .getByText("Item filters ready.", { exact: true })
        .waitFor({ state: "attached" });
      await search.fill("a");
      await page.waitForURL(
        (url) => url.searchParams.get("items.search") === "a",
      );
      await page
        .locator("th")
        .filter({ hasText: /^\s*Name\s*$/ })
        .getByRole("button")
        .first()
        .click();
      await page.waitForURL((url) => url.searchParams.has("items.sort"));
      await page.getByLabel("Go to next page", { exact: true }).first().click();
      await page.waitForURL(
        (url) => url.searchParams.get("items.page") === "2",
      );
      const shared = new URL(page.url());
      assert.equal(shared.searchParams.get("tag"), "keep");
      assert.equal(shared.hash, "#catalog");
      const first = page.locator('tbody a[href*="/items/"]').first();
      const href = await first.getAttribute("href");
      await page.reload();
      await page
        .getByText("Item filters ready.", { exact: true })
        .waitFor({ state: "attached" });
      assert.equal(page.url(), shared.href);
      assert.equal(await first.getAttribute("href"), href);
      assert.equal(await search.inputValue(), "a");
      assert.deepEqual(warnings, []);
    },
  );

  await check(
    "filtered links keep static item navigation without scripts",
    async (page) => {
      await page.goto("/items?items.search=iron%20ore&tag=keep#catalog");
      await page.locator('tbody a[href*="/items/"]').first().waitFor();
      await page.locator('a[href="/items/page/2"]').first().click();
      await page.waitForURL("**/items/page/2");
      assert.equal(await page.locator("tbody tr").count(), 20);
    },
    { javaScriptEnabled: false },
  );

  for (const javaScriptEnabled of [false, true]) {
    await check(
      "Inventory return to contents, scripts " + javaScriptEnabled,
      async (page) => {
        await page.goto("/mechanics/inventory");
        if (javaScriptEnabled) {
          await page.waitForFunction(() => window.__sitebooted);
          await page
            .locator("#overview")
            .getByRole("link", { name: "Bank", exact: true })
            .tap();
          const owned = page.getByLabel("Tabs owned");
          const target = page.getByLabel("Target tabs");
          await target.selectOption("4");
          await owned.selectOption("2");
          assert.match(
            (await page.locator("#bank output").innerText()).replace(/\s/g, ""),
            /3000.*60added/,
          );
          await owned.selectOption("10");
          assert.equal(await target.inputValue(), "10");
        }
        await page.goto("/mechanics/inventory#consumables");
        if (javaScriptEnabled)
          await page.waitForFunction(() => window.__sitebooted);
        const contents = page.getByRole("navigation", {
          name: "Page sections",
        });
        await contents.locator("summary").press("Enter");
        const links = contents.getByRole("link");
        const targets = await links.evaluateAll((nodes) =>
          nodes.map((link) => link.hash),
        );
        assert.equal(targets.length, 11);
        for (const id of targets) {
          const back = page
            .locator(id)
            .getByRole("link", { name: "Back to contents" });
          assert.equal(await back.getAttribute("href"), "#contents");
        }
        const back = page
          .locator("#consumables")
          .getByRole("link", { name: "Back to contents" });
        await back.focus();
        await page.keyboard.press("Enter");
        await page.waitForURL("**/inventory#contents");
        await page.keyboard.press("Tab");
        assert.ok(
          await contents
            .locator("summary")
            .evaluate((el) => el.matches(":focus-visible")),
        );
        await page.keyboard.press("Tab");
        assert.ok(
          await links.first().evaluate((el) => el.matches(":focus-visible")),
        );
        await page.keyboard.press("Tab");
        await page.keyboard.press("Enter");
        await page.waitForURL("**/inventory#backpacks");
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      },
      {
        javaScriptEnabled,
        viewport: { width: 320, height: 480 },
        colorScheme: javaScriptEnabled ? "light" : "dark",
      },
    );
  }

  for (const javaScriptEnabled of [false, true]) {
    await check(
      "pack quantity evidence, scripts " + javaScriptEnabled,
      async (page) => {
        const evidence = page.getByRole("link", { name: "Test details" });
        for (const path of ["/items/arrow", "/recipes/pack_100_arrows"]) {
          await page.goto(path);
          await evidence.waitFor();
          assert.match(
            await evidence.locator("..").innerText(),
            /Pack 100 Arrows tooltip says 25/,
          );
          assert.equal(
            await evidence.getAttribute("href"),
            "/items/pack_100_arrows#arrow-yield",
          );
        }
        await evidence.click();
        await page.waitForURL("**/items/pack_100_arrows#arrow-yield");
        const section = page.locator("#arrow-yield");
        await section.waitFor();
        assert.match(
          await section.locator("summary").innerText(),
          /100 arrows in 0\.10\.7\.4.*25/,
        );
        const detail = section.locator("details");
        assert.equal(await detail.getAttribute("open"), null);
        await section.locator("summary").press("Enter");
        const facts = await section.innerText();
        assert.match(facts, /25 Wooden Arrows/);
        assert.match(facts, /added 100 arrows/);
        assert.match(facts, /Wandering Merchant's pack wasn't tested/);
        assert.match(facts, /Warrior couldn't open/);
        await section.locator("summary").click();
        assert.equal(await detail.getAttribute("open"), null);
        if (javaScriptEnabled) {
          for (const id of ["pack_100_arrows", "arrow"]) {
            await page.goto("/map?entity=" + id + "&etype=item");
            await page
              .locator('[data-slot="drawer-content"]')
              .getByRole("link", { name: "Test details" })
              .waitFor();
          }
        }
      },
      { javaScriptEnabled },
    );
  }

  await check(
    "desktop popup vendor and quest targets",
    async (page) => {
      await page.goto("/map?entity=arrow&etype=item");
      await page.getByRole("link", { name: "Test details" }).waitFor();
      const links = page.locator('[data-slot="map-entity-link"]');
      for (const kind of ["npc", "quest"]) {
        const targets = links.and(
          page.locator('a[href*="etype=' + kind + '"]'),
        );
        await targets.first().waitFor();
        assert.deepEqual(
          await targets.evaluateAll((nodes) =>
            nodes
              .filter((el) => {
                const { height, width } = el.getBoundingClientRect();
                return height < 24 || width < 24;
              })
              .map((el) => el.textContent),
          ),
          [],
        );
      }
    },
    { viewport: desktop, hasTouch: false },
  );

  for (const javaScriptEnabled of [false, true]) {
    await check(
      "Public source coverage and gathering odds, scripts " + javaScriptEnabled,
      async (page) => {
        async function visit(path) {
          assert.ok((await page.goto(path)).ok());
          if (javaScriptEnabled)
            await page.waitForFunction(() => window.__sitebooted);
        }
        await visit("/source-coverage");
        const gaps = page.locator('section li a[href^="/items/"]');
        assert.equal(await gaps.count(), 9);
        assert.equal(await gaps.filter({ hasText: "Gold" }).count(), 0);
        await gaps.filter({ hasText: "Gem of Abundance" }).click();
        await page.waitForURL("**/items/gem_of_abundance");
        const explanation = "The chests have no confirmed source.";
        assert.ok(
          (
            await page
              .locator('meta[name="description"]')
              .getAttribute("content")
          ).includes(explanation),
        );
        await page.getByText(explanation, { exact: false }).first().waitFor();
        assert.equal(
          await page.locator('a[href^="/items/chest_of_"]').count(),
          7,
        );
        await page
          .getByRole("link", { name: "Chest of Cleric", exact: true })
          .click();
        await page
          .getByText(/No confirmed source for this item/)
          .first()
          .waitFor();
        assert.equal(
          await page.locator('a[href="/source-coverage"]').count(),
          1,
        );
        await visit("/items/gold");
        await page
          .getByText(/Gold is currency/)
          .first()
          .waitFor();
        assert.equal(
          await page.locator('a[href="/source-coverage"]').count(),
          0,
        );
        await visit("/items/iron_ore");
        await page
          .getByText(
            "80.0% per attempt (0% Mining, Common pickaxe). 100.0% on success.",
            { exact: false },
          )
          .first()
          .waitFor();
        await visit("/gather-items/iron_ore");
        const primary = "80.0% per attempt · 100.0% on success";
        await page.getByText(primary).first().waitFor();
        if (javaScriptEnabled) {
          const slider = page.locator("#skill-slider");
          await slider.press("End");
          await page
            .getByText("100.0% per attempt · 100.0% on success")
            .first()
            .waitFor();
          await slider.press("Home");
          await page.getByText(primary).first().waitFor();
        }
      },
      { javaScriptEnabled },
    );
  }

  await check(
    "Game reports and local evidence without scripts",
    async (page) => {
      await page.goto("/known-bugs");
      const reports = page.locator("article[id]");
      assert.equal(await reports.count(), 9);
      assert.equal(await page.locator("article#shadowstrike").count(), 0);
      assert.equal(await reports.locator("details[open]").count(), 0);
      assert.equal(await reports.locator("ol:visible").count(), 0);
      await page.locator("#reports summary").click();
      await page.locator('nav a[href="#backpack"]').click();
      await page.waitForURL("**/known-bugs#backpack");
      const bagDetails = page.locator("article#backpack summary");
      await bagDetails.click();
      const backpack = await page.locator("article#backpack").innerText();
      await bagDetails.click();
      assert.match(backpack, /Reproduced on\s+0\.9\.34\.0 \(Steam 25548782\)/);
      assert.match(
        backpack,
        /Reproduced again\s+0\.10\.7\.4 \(Steam 27455029\)/,
      );
      assert.doesNotMatch(backpack, /unconfirmed|Needs another/);
      for (const entry of await reports.all()) {
        const id = await entry.getAttribute("id");
        assert.equal(await page.locator(`nav a[href="#${id}"]`).count(), 1);
        await entry.locator("summary").click();
        assert.ok(await entry.locator("ol li").count());
        assert.match(await entry.innerText(), /Steam [0-9]{8}/);
        assert.match(await entry.innerText(), /Reviewed on/);
        assert.match(await entry.innerText(), /Expected result/);
        assert.match(await entry.innerText(), /Cause/);
      }
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "Expanded reports fit the viewport",
      );
      const evidence = page.locator("article img");
      assert.equal(await evidence.count(), 20);
      for (const img of await evidence.all()) {
        const src = await img.getAttribute("src");
        assert.ok(src.startsWith("/game-bugs/"));
        assert.equal(await img.locator("..").getAttribute("href"), src);
        const response = await page.request.get(src);
        assert.equal(response.status(), 200);
        assert.match(response.headers()["content-type"], /image\/webp/);
      }
      const sitemap = await page.request.get("/sitemap.xml");
      for (const path of ["known-bugs", "source-coverage"])
        assert.ok((await sitemap.text()).includes("/" + path + "</loc>"));
    },
    { javaScriptEnabled: false },
  );

  for (const classic of [false, true]) {
    await check(
      "Game reports in the footer, classic " + classic,
      async (page) => {
        if (classic)
          await page.addInitScript(() =>
            localStorage.setItem("home-layout", "classic"),
          );
        await page.goto("/");
        await page.waitForFunction(() => window.__sitebooted);
        assert.equal(
          await page.locator("html.home-classic").count(),
          Number(classic),
        );
        const link = page.locator('footer a[href="/known-bugs"]');
        assert.equal(await link.count(), 1);
        await link.click();
        await page.waitForURL("**/known-bugs");
        assert.equal(await page.locator("article[id]").count(), 9);
        if (!classic) {
          await page.goto("/about");
          assert.equal(await link.count(), 1);
          await page.goto("/map");
          await page.waitForFunction(() => window.__sitebooted);
          assert.equal(await page.locator("footer").count(), 0);
        }
      },
    );
  }

  await check("Contextual notes resolve to the right report", async (page) => {
    for (const [path, ids] of [
      ["mechanics/death", ["resurrection"]],
      ["mechanics/experience", ["veteran-points"]],
      ["mechanics/character", ["veteran-points"]],
      ["items/token_of_redemption", ["veteran-points"]],
      ["mechanics/inventory", ["backpack", "dungeon-potions"]],
      ["mercenaries", ["mercenary-energy"]],
      ["skills/virtuosity", ["veteran-points"]],
      ["skills/verse_of_beguilement", ["veteran-points"]],
      ["skills/final_cadence", ["veteran-points"]],
      ["skills/shadowstrike", []],
      ["skills/light_of_the_heavens", ["cleric-healing"]],
      ["skills/resurrection", ["resurrection"]],
      ["skills/slam", ["guide-timing"]],
      ["items/elixir_of_the_wildstride", ["dungeon-potions"]],
      ["items/worn_backpack", ["backpack"]],
      ["items/fishermans_hat", ["fisherman-slots"]],
      ["items/fishermans_trousers", ["fisherman-slots"]],
      ["items/beryllium_pickaxe", ["pickaxe-spelling"]],
    ]) {
      await page.goto("/" + path);
      await page.waitForFunction(() => window.__sitebooted);
      const hrefs = await page
        .locator('[role="note"] a[href^="/known-bugs#"]')
        .evaluateAll((nodes) => nodes.map((a) => a.hash.slice(1)));
      assert.deepEqual(hrefs, ids, path);
      if (path.startsWith("skills/") && ids.includes("veteran-points")) {
        const warning = await page
          .locator('[role="note"]')
          .filter({ has: page.locator('a[href="/known-bugs#veteran-points"]') })
          .innerText();
        assert.match(warning, /lowers your Veteran Level by 1/);
        assert.match(warning, /get back only 1 of the 2 points/);
      }
    }
    await page.locator('a[href="/known-bugs#pickaxe-spelling"]').click();
    await page.waitForURL("**/known-bugs#pickaxe-spelling");
    // Client routing uses pushState, which can scroll to an anchor without
    // changing CSS :target. Check the actual heading in the viewport.
    await page.waitForFunction(() => {
      const heading = document
        .getElementById(location.hash.slice(1))
        ?.querySelector("h2");
      const bounds = heading?.getBoundingClientRect();
      return bounds && bounds.top >= 0 && bounds.bottom <= innerHeight;
    });
    await page.locator("#pickaxe-spelling summary").click();
    await page.locator("#pickaxe-spelling img").first().waitFor();
  });

  for (const viewport of [phone, { width: 1440, height: 900 }]) {
    await check(
      "Rendered identity " + viewport.width,
      async (page) => {
        const titles = new Set();
        for (const [path, name, qualifier] of [
          ["items/iron_ore", "Iron Ore", "Item"],
          ["gather-items/iron_ore", "Iron Ore", "Mineral"],
          ["items/drakespear", "Drakespear", "Light Weapon"],
          [
            "chests/chest_rf_interiors_10_everfrost_194_714",
            "Chest",
            "Everfrost",
          ],
          [
            "chests/chest_rf_interiors_11_everfrost_191_675",
            "Chest",
            "Everfrost",
          ],
          [
            "gather-items/calm_fishing_spot_19cb1a17",
            "Calm Fishing Spot",
            "Twilight Forest",
          ],
          [
            "skills/mercenary_bone_arrow",
            "Bone Arrow",
            "Mercenary's Skeleton Archer",
          ],
          [
            "quests/21_journey_into_the_frozen_abyss_advisor",
            "Journey into the Frozen Abyss",
            "Wizard/Necromancer",
          ],
        ]) {
          const response = await page.goto("/" + path, {
            waitUntil: "domcontentloaded",
          });
          assert.equal(response.status(), 200, path);
          await page.waitForFunction(() => window.__sitebooted);
          await page.evaluate(() => document.fonts.ready);
          const title = await page.title();
          assert.ok(title.includes(name) && title.includes(qualifier), title);
          assert.ok(!titles.has(title), title);
          titles.add(title);
          const heading = (await page.locator("h1").first().innerText())
            .replace(/\s+/gu, " ")
            .trim();
          assert.ok(heading.includes(name), heading);
          if (path.startsWith("skills/") || path.startsWith("quests/"))
            assert.equal(heading, name + " (" + qualifier + ")");
          for (const selector of [
            'meta[property="og:title"]',
            'meta[name="twitter:title"]',
          ])
            assert.equal(
              await page.locator(selector).getAttribute("content"),
              title,
            );
          assert.ok(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1,
            ),
            path,
          );
        }
      },
      { viewport },
    );
    await check("Static crafted links " + viewport.width, checkCraftedLinks, {
      viewport,
      javaScriptEnabled: false,
    });
    await check("Map list round trips " + viewport.width, checkMapRoundTrips, {
      viewport,
      hasTouch: viewport === phone,
    });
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
    ["npc", "rurik_ironbeard", "Greater Potion of Healing Recipe"],
    ["altar", "altar_altar_of_war_winterforge_221_1072", "Northfrost Sigil"],
    [
      "chest",
      "chest_rf_greendungeon1_reward3_1_vault_of_the_vanished_-246_895",
      "Large Bag of Gems",
    ],
    ["gathering_fish", "ancient_fishing_spot_5c78d4f9", "Tideclaw Crab"],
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
          if (type === "monster" || type === "chest")
            assert.match(await page.locator("body").innerText(), /Respawn/);
          if (type === "gathering_fish")
            await page.getByText("Any Fishing Rod", { exact: true }).waitFor();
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

  await check("SQLite engine download", async (page) => {
    await interrupt(
      page,
      "/map?entity=urzak_the_untamed&etype=monster",
      /\/sql-wasm[^/]*\.wasm$/,
      async (page) => {
        await page.getByText("Respawn", { exact: true }).first().waitFor();
      },
    );
    await page.getByText("Savage Blood", { exact: true }).first().waitFor();
  });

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

  await check(
    "keyboard access beyond the nearest marker page",
    async (page) => {
      await page.goto("/map?x=4.3&y=-325.7&z=-2.47", {
        waitUntil: "domcontentloaded",
      });
      const summary = page
        .locator("summary")
        .filter({ hasText: "Markers in view" });
      await summary.focus();
      await page.keyboard.press("Enter");
      const rows = page
        .getByRole("list", { name: "Markers in view" })
        .getByRole("button");
      const first = await rows.first().innerText();
      await page.getByRole("button", { name: "Next", exact: true }).focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction(() =>
        document.activeElement?.closest('ul[aria-label="Markers in view"]'),
      );
      const next = await rows.first().innerText();
      assert.notEqual(first, next);
      await page.keyboard.press("Enter");
      const sheet = page.locator('[data-slot="drawer-content"]');
      await sheet
        .getByText(next.split("\n")[0], { exact: true })
        .first()
        .waitFor();
      assert.equal(
        await summary.evaluate((el) => el.closest("details").open),
        false,
      );
    },
  );

  await check("independent layer controls", async (page) => {
    await page.goto("/map", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Open Map Controls" }).tap();
    const group = page.getByRole("checkbox", { name: "Toggle all monsters" });
    const disclosure = page.getByRole("button", {
      name: "Monsters",
      exact: true,
    });
    const state = () => group.evaluate((el) => [el.checked, el.indeterminate]);
    const bosses = page.getByRole("checkbox", { name: "Bosses", exact: true });
    await checkTarget(bosses.locator(".."));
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
    "light tablet drawer links follow the drawer theme",
    async (page) => {
      await page.goto("/map?entity=urzak_the_untamed&etype=monster", {
        waitUntil: "domcontentloaded",
      });
      const link = page
        .locator('[data-slot="drawer-content"]')
        .getByRole("link", { name: "The Lone-lands", exact: true });
      await link.waitFor();
      const colors = await link.evaluate((node) => {
        const sample = document.createElement("span");
        sample.style.color = "var(--reference-link)";
        node.parentElement.append(sample);
        const expected = getComputedStyle(sample).color;
        sample.remove();
        return [getComputedStyle(node).color, expected];
      });
      assert.equal(colors[0], colors[1]);
      await link.tap();
      await page.waitForURL(
        (url) => url.searchParams.get("szone") === "the_lone-lands",
      );
    },
    {
      colorScheme: "light",
      viewport: { width: 768, height: 1024 },
      hasTouch: true,
    },
  );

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

  for (const viewport of [phone, { width: 1440, height: 900 }]) {
    await check("Direct map input " + viewport.width, checkDirectMarkers, {
      viewport,
      hasTouch: viewport === phone,
    });
    await check("Marker identity " + viewport.width, checkMarkerIdentity, {
      viewport,
      hasTouch: viewport === phone,
    });
    await check(
      "Map camera controls " + viewport.width,
      async (page) => {
        const map = page.getByRole("region", { name: "Interactive world map" });
        const more = page.getByRole("button", { name: "Zoom in", exact: true });
        const less = page.getByRole("button", {
          name: "Zoom out",
          exact: true,
        });
        const camera = (x, y, z) =>
          page.waitForFunction(
            ([x, y, z]) => {
              const url = new URL(location.href).searchParams;
              return ["x", "y", "z"].every(
                (key, i) =>
                  url.has(key) && Number(url.get(key)) === [x, y, z][i],
              );
            },
            [x, y, z],
          );
        await page.goto("/map?x=10&y=-280&z=0");
        await map.waitFor();
        for (
          let i = 0;
          i < 5 && !(await map.evaluate((el) => document.activeElement === el));
          i++
        )
          await page.keyboard.press("Tab");
        assert.ok(
          await map.evaluate(
            (el) =>
              el.matches(":focus-visible") &&
              getComputedStyle(el).outlineStyle !== "none",
          ),
        );
        await page.keyboard.press("Shift+=");
        await camera(10, -280, 1);
        await page.keyboard.press("=");
        await camera(10, -280, 2);
        await page.keyboard.press("ArrowRight");
        await camera(26, -280, 2);
        await page.keyboard.press("ArrowUp");
        await camera(26, -296, 2);
        await page.keyboard.press("-");
        await camera(26, -296, 1);
        for (let i = 0; i < 6; i++) await page.keyboard.press("-");
        await camera(26, -296, -3);
        assert.ok(await less.isDisabled());
        for (let i = 0; i < 9; i++) await page.keyboard.press("=");
        await camera(26, -296, 4);
        assert.ok(await more.isDisabled());
        await page.goto(
          "/map?entity=urzak_the_untamed&etype=monster&x=10&y=-280&z=1",
        );
        await page
          .getByRole("button", { name: "Focus on map" })
          .first()
          .waitFor();
        for (const button of [less, more]) {
          assert.equal(await button.count(), 1);
          const box = await button.boundingBox();
          assert.ok(box.width >= 44 && box.height >= 44);
          if (viewport === phone) await button.tap();
          else await button.click();
          await camera(10, -280, button === less ? 0 : 1);
          assert.equal(
            new URL(page.url()).searchParams.get("entity"),
            "urzak_the_untamed",
          );
        }
      },
      { viewport, hasTouch: viewport === phone },
    );
  }
  await check("compact arrival geometry", checkMapArrivals);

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
          await checkChartLabels(charts);
        },
        { colorScheme, viewport },
      );
      await check(
        colorScheme + " hiring curve at " + viewport.width,
        async (page) => {
          await page.goto("/mechanics/mercenary-stats");
          await page.waitForFunction(() => window.__sitebooted);
          const plot = page.getByRole("group", { name: "Hiring cost chart" });
          await checkChartLabels(
            plot.getByRole("img", {
              name: "Expected gold versus demanded roll quality",
            }),
          );
          assert(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
          if (viewport.width === phone.width) {
            assert(await plot.evaluate((e) => e.scrollWidth > e.clientWidth));
            await plot.focus();
            await page.keyboard.press("ArrowRight");
            await page.waitForFunction(
              (e) => e.scrollLeft > 0,
              await plot.elementHandle(),
            );
            await page.keyboard.press("Tab");
            assert(await plot.evaluate((e) => e !== document.activeElement));
          } else {
            await page.waitForFunction(
              (e) => e.tabIndex === -1,
              await plot.elementHandle(),
            );
          }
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
  await check(
    "warm service worker database",
    async (page) => {
      await page.goto("/about");
      await page.waitForFunction(
        () => navigator.serviceWorker.controller !== null,
      );
      const database = /\/compendium\.db\.[^/]+\.gz$/;
      let downloads = 0;
      page.context().on("request", (request) => {
        if (database.test(request.url()) && request.serviceWorker())
          downloads++;
      });
      for (const [path, result] of [
        ["urzak_the_untamed&etype=monster", "Savage Blood"],
        ["iron_ore&etype=item", "Rurik Ironbeard"],
        ["29_urzak&etype=quest", "Kill Urzak"],
      ]) {
        await page.goto("/map?entity=" + path, {
          waitUntil: "domcontentloaded",
        });
        await page.getByText(result, { exact: true }).first().waitFor();
        await page.waitForFunction(async () =>
          (await (await caches.open("db-cache")).keys()).some((r) =>
            r.url.includes("/compendium.db."),
          ),
        );
        assert.equal(downloads, 1);
      }
      await page.context().setOffline(true);
      const bytes = await page.evaluate(async () => {
        const requests = await (await caches.open("db-cache")).keys();
        const request = requests.find((r) => r.url.includes("/compendium.db."));
        const response = await fetch(request);
        return (await response.arrayBuffer()).byteLength;
      });
      assert(bytes > 0);
      assert.equal(downloads, 1);
    },
    { serviceWorkers: "allow" },
  );
  console.log("Preview checks passed");
} finally {
  try {
    await browser?.close();
  } finally {
    await server.close();
  }
}
