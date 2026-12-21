import assert from "node:assert/strict";
import Database from "better-sqlite3";

function arrivalTargets() {
  const db = new Database("data/compendium.db", {
    readonly: true,
    fileMustExist: true,
  });
  try {
    const boss = db
      .prepare(
        "SELECT position_x, -position_y FROM monster_spawns WHERE monster_id=? AND position_x IS NOT NULL",
      )
      .raw();
    const urzak = boss.all("urzak_the_untamed");
    const ore = db
      .prepare(
        "SELECT position_x, -position_y FROM gathering_resource_spawns WHERE resource_id='iron_ore' AND position_x IS NOT NULL",
      )
      .raw()
      .all();
    const givers = db
      .prepare(
        "SELECT position_x, -position_y FROM npc_spawns WHERE npc_id IN (SELECT npc_id FROM npc_quest_memberships WHERE quest_id='29_urzak') AND position_x IS NOT NULL",
      )
      .raw()
      .all();
    const guardian = boss.all("dracolyte_guardian");
    assert(
      urzak.length && ore.length > 1 && givers.length && !guardian.length,
      "Recheck map fixtures after game data changes",
    );
    return [
      ["urzak_the_untamed&etype=monster", "Urzak the Untamed", urzak],
      ["iron_ore&etype=resource", "Iron Ore", ore],
      ["29_urzak&etype=quest", "Kill Urzak", [...urzak, ...givers]],
      ["dracolyte_guardian&etype=monster", "Dracolyte Guardian", guardian],
    ];
  } finally {
    db.close();
  }
}

export async function checkMapArrivals(page) {
  const targets = arrivalTargets();
  for (const [route, title, points] of targets) {
    const open = () =>
      page.goto("/map?entity=" + route, { waitUntil: "domcontentloaded" });
    if (title === "Urzak the Untamed") {
      // A boss is available from the map registry before its drops and tiles arrive.
      const database = /\/compendium\.db\.[^/]+\.gz$/;
      const tiles = /\/tiles\/.*\.webp$/;
      const gate = Promise.withResolvers();
      // The dedicated worker fetches SQLite outside the page's network scope.
      // Keep interception installed until the held responses have completed.
      const context = page.context();
      const hold = async (route) => {
        await gate.promise;
        await route.continue();
      };
      await context.route(database, hold);
      await context.route(tiles, hold);
      try {
        await Promise.all([
          page.waitForRequest(tiles),
          context.waitForEvent("request", (r) => database.test(r.url())),
          open(),
        ]);
        await checkFit(page, points, page.viewportSize());
        await page
          .getByText("Loading details for Urzak the Untamed…", { exact: true })
          .waitFor({ state: "attached" });
      } finally {
        gate.resolve();
      }
      await page.getByText("Savage Blood", { exact: true }).first().waitFor();
      await context.unroute(database, hold);
      await context.unroute(tiles, hold);
    } else await open();
    const drawer = page.locator('[data-slot="drawer-content"]');
    await drawer.getByText(title, { exact: true }).first().waitFor();
    const focus = drawer.getByRole("button", { name: "Focus on map" });
    if (!points.length) {
      assert.equal(await focus.count(), 0);
      await drawer.getByRole("link", { name: "View Details" }).waitFor();
      continue;
    }
    await focus.waitFor();

    for (const size of [
      { width: 390, height: 844 },
      { width: 360, height: 800 },
      { width: 430, height: 855 },
    ]) {
      await page.setViewportSize(size);
      await checkFit(page, points, size);
      const hit = await focus.boundingBox();
      assert(
        hit && hit.width >= 24 && hit.height >= 24,
        title + " focus target",
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }
}

async function checkFit(page, points, size) {
  // Evaluate the map's public, rounded camera against independent world
  // coordinates. The view is orthographic with a downward-positive Y axis.

  await page.waitForFunction(
    ({ points, width, height }) => {
      const params = new URLSearchParams(location.search);
      if (
        !["x", "y", "z"].every((k) => params.has(k)) ||
        innerWidth !== width ||
        innerHeight !== height
      )
        return false;
      const sheet = document
        .querySelector('[data-slot="drawer-content"]')
        ?.getBoundingClientRect();
      if (
        !sheet ||
        Math.abs(sheet.bottom - height) > 1 ||
        sheet.top < height * 0.6
      )
        return false;
      const map = document
        .querySelector(".map-container")
        ?.getBoundingClientRect();
      if (
        map?.width !== width ||
        map.height !== height ||
        map.x !== 0 ||
        map.y !== 0
      )
        return false;
      const scale = 2 ** Number(params.get("z"));
      const xs = points.map(
        ([x]) => width / 2 + (x - Number(params.get("x"))) * scale,
      );
      const ys = points.map(
        ([, y]) => height / 2 + (y - Number(params.get("y"))) * scale,
      );
      return (
        Math.min(...xs) > 12 &&
        Math.max(...xs) < width - 12 &&
        Math.min(...ys) > 12 &&
        Math.max(...ys) < sheet.top - 12 &&
        Math.abs(Math.min(...ys) + Math.max(...ys) - sheet.top) < 4
      );
    },
    { points, ...size },
  );
}

// A placement link and a search for the template can render the same boss.
// Assert URL identity as well as visible details through both history entries.
export async function checkMarkerIdentity(page) {
  const db = new Database("data/compendium.db", { readonly: true });
  const template = "urzak_the_untamed";
  let placement;
  let npc;
  try {
    placement = db
      .prepare(
        "SELECT id FROM monster_spawns WHERE monster_id=? AND position_x IS NOT NULL AND position_y IS NOT NULL ORDER BY id LIMIT 1",
      )
      .pluck()
      .get(template);
    assert(placement && placement !== template);
    npc = db
      .prepare(
        `SELECT n.id, n.name FROM npcs n WHERE NOT EXISTS (
      SELECT 1 FROM npc_spawns s WHERE s.npc_id=n.id
      AND s.position_x IS NOT NULL AND s.position_y IS NOT NULL
    ) ORDER BY n.id LIMIT 1`,
      )
      .get();
    assert(npc, "Recheck the unpositioned NPC fixture after a game update");
  } finally {
    db.close();
  }

  const details = page.getByText("Savage Blood", { exact: true }).first();
  const zone = page.getByText("The Lone-lands", { exact: true }).first();
  const verify = async (id) => {
    await details.waitFor();
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get("entity"), id);
    assert.equal(params.get("etype"), "monster");
  };
  await page.goto(
    "/map?entity=" + encodeURIComponent(placement) + "&etype=monster",
    { waitUntil: "domcontentloaded" },
  );
  await verify(placement);
  await zone.hover();
  await verify(placement);
  await zone.click();
  await page.waitForURL(
    (url) => url.searchParams.get("szone") === "the_lone-lands",
  );
  await details.waitFor({ state: "hidden" });
  await page.goBack();
  await verify(placement);
  await page.goForward();
  await details.waitFor({ state: "hidden" });
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder("Search monsters, NPCs, zones...").fill("Urzak");
  await page
    .getByRole("option", { name: /Urzak the Untamed/ })
    .first()
    .click();
  await verify(template);
  await page.reload({ waitUntil: "domcontentloaded" });
  await verify(template);

  await page.goto("/map?etype=npc&entity=" + encodeURIComponent(npc.id), {
    waitUntil: "domcontentloaded",
  });
  const title = page.getByText(npc.name, { exact: true }).first();
  await title.waitFor();
  const card = page.locator('[data-slot="card"]').filter({ has: title });
  assert.equal(await card.count(), 1);
  assert.equal(await card.getByTitle("Focus on map").count(), 0);
  await card.getByRole("button", { name: "Close", exact: true }).click();
  await title.waitFor({ state: "hidden" });
  await page.waitForURL((url) => !url.searchParams.has("entity"));
}

// Exercise the canvas itself. Search and keyboard-only checks cannot detect a
// missed first press, a misplaced hit area or a different marker winning.
export async function checkDirectMarkers(page) {
  const { width } = page.viewportSize();
  const canvas = page.getByRole("region", { name: "Interactive world map" });
  const touch = width < 1000;
  async function press(dx = 0, dy = 0) {
    await canvas.waitFor();
    const box = await canvas.boundingBox();
    assert(box);
    const x = box.x + box.width / 2 + dx,
      y = box.y + box.height / 2 + dy;
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
  }
  const db = new Database("data/compendium.db", { readonly: true });
  const spawn = db.prepare(
    "SELECT position_x AS x,-position_y AS y FROM monster_spawns WHERE monster_id=? AND position_x IS NOT NULL ORDER BY id LIMIT 1",
  );
  const boss = spawn.get("urzak_the_untamed");
  const grukk = spawn.get("chieftain_grukk");
  const karnok = spawn.get("karnok_the_warden");
  db.close();
  assert(boss && grukk && karnok, "Recheck direct marker fixtures");
  // An off-center press must not refit the camera to the compact drawer.
  const x = Math.round(boss.x) - 48;
  const y = Math.round(boss.y) + 32;
  await page.goto(`/map?x=${x}&y=${y}&z=0`, {
    waitUntil: "domcontentloaded",
  });
  await press(48 + 18, -32);
  await page.getByText("Savage Blood", { exact: true }).first().waitFor();
  assert.equal(
    new URL(page.url()).searchParams.get("entity"),
    "urzak_the_untamed",
  );
  if (touch) {
    const drawer = page.locator('[data-slot="drawer-content"]');
    await drawer.waitFor();
    for (const action of ["Expand details", "Show more map", "Close"]) {
      await drawer.getByRole("button", { name: action, exact: true }).tap();
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      const params = new URL(page.url()).searchParams;
      assert.deepEqual(
        ["x", "y", "z"].map((key) => Number(params.get(key))),
        [x, y, 0],
        action,
      );
    }
    assert.equal(
      await page.getByRole("complementary", { name: "Map controls" }).count(),
      0,
    );
  }
  const list = page.getByRole("list", { name: "Markers in view" });
  // Urzak covers Grukk's center. A few pixels up and left the exposed
  // section of Grukk's crown is the topmost icon instead.
  for (const [dx, dy, id] of [
    [0, 0, "urzak_the_untamed"],
    [-6, -4, "chieftain_grukk"],
  ]) {
    await page.goto(`/map?x=${grukk.x}&y=${grukk.y}&z=-2.44`, {
      waitUntil: "domcontentloaded",
    });
    await press(dx, dy);
    await page.waitForURL((url) => url.searchParams.has("entity"));
    assert.equal(new URL(page.url()).searchParams.get("entity"), id);
    assert.equal(await list.isVisible(), false);
  }
  // Only 1.43 CSS pixels separate these centers at overview. At +3 the
  // second icon is exposed and must also open in one press.
  await page.goto(`/map?x=${karnok.x}&y=${karnok.y}&z=3`, {
    waitUntil: "domcontentloaded",
  });
  await press();
  await page.waitForURL(
    (url) => url.searchParams.get("entity") === "karnok_the_warden",
  );
  await list.waitFor({ state: "hidden" });
  await page.goBack();
  await page.waitForURL((url) => !url.searchParams.has("entity"));
  await page.goForward();
  await page.waitForURL(
    (url) => url.searchParams.get("entity") === "karnok_the_warden",
  );
}
