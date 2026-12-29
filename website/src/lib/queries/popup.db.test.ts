import { load as monsterPage } from "../../routes/monsters/[id]/+page.server";
import type { MonsterDetailData } from "#lib/types/monsters.ts";
import { dropChance } from "#lib/components/drop-relations.ts";
import { projectItemUsages } from "#lib/acquisition/projections.ts";
import * as acquisition from "#lib/map/acquisition.ts";
import Database from "better-sqlite3";
import { afterAll, describe, expect, test, vi } from "vitest";
import {
  loadAltarPopupDetails,
  loadMonsterPopupDetails,
  loadChestPopupDetails,
  loadGatheringPopupDetails,
  loadItemPopupDetails,
  loadNpcPopupDetails,
  loadQuestPopupDetails,
  loadQuestPopupDetailsBatch,
} from "./popup";
import {
  loadBrowserAcquisition,
  itemMapLocations,
} from "#lib/map/acquisition.ts";
import { getItemMapBounds } from "./map-search";
import { resolveVirtualSelection } from "#lib/map/resolve-selection.ts";
import {
  BASELINE_ASSUMPTIONS,
  calculateMethodProbabilities,
} from "#lib/acquisition/rules.ts";
import { getMonsterSources, getItemSources } from "#lib/server/item-sources.ts";

vi.mock("#lib/db.ts", () => ({
  query: async (sql: string, params: unknown[] = []) =>
    db.prepare(sql).all(...params),
}));
const db = new Database("data/compendium.db", { readonly: true });
afterAll(() => db.close());

describe("compact map popups on canonical acquisition", () => {
  test.each([
    ["iron_ore", "resource"],
    ["pack_100_arrows", "crafting"],
    ["pack_25_arrows", "npc"],
    ["festive_cookie", "npc"],
    ["ferrymans_knot", "market_stall"],
    ["valaarks_worldheart", null],
    ["ashen_magus_armor_bonus_set", null],
  ] as const)(
    "selection and popup share one acquisition traversal for %s",
    async (id, category) => {
      const expected = await loadItemPopupDetails(id);
      expect(expected).not.toBeNull();
      const independent = await loadBrowserAcquisition({
        kind: "items",
        itemIds: [id],
      });
      const locations = itemMapLocations(independent, id);
      const uses = projectItemUsages(independent, id);
      const load = vi.spyOn(acquisition, "loadBrowserAcquisition");
      try {
        const selection = await resolveVirtualSelection("item", id);
        expect(selection.popup).toEqual({ type: "item", id });
        expect(selection.itemModel).toBeDefined();
        expect(itemMapLocations(selection.itemModel!, id)).toEqual(locations);
        expect(projectItemUsages(selection.itemModel!, id)).toEqual(uses);
        if (category) {
          expect(selection.highlight?.overrideGroups).toContainEqual(
            expect.objectContaining({ category }),
          );
          expect(expected?.canFocus).toBe(true);
        } else {
          expect(locations).toHaveLength(0);
          expect(selection.highlight).toBeNull();
          expect(expected?.canFocus).toBe(false);
        }
        expect(await loadItemPopupDetails(id, selection.itemModel)).toEqual(
          expected,
        );
        expect(load).toHaveBeenCalledTimes(1);
      } finally {
        load.mockRestore();
      }
    },
  );

  test("Pack 100 Arrows retains its travelling vendor without inventing a fixed marker", async () => {
    const selection = await resolveVirtualSelection("item", "pack_100_arrows");
    const popup = await loadItemPopupDetails(
      "pack_100_arrows",
      selection.itemModel,
    );
    expect(popup?.vendors).toContainEqual(
      expect.objectContaining({ npcId: "wandering_merchant" }),
    );
    expect(
      selection.highlight?.overrideGroups?.flatMap((group) => group.ids),
    ).not.toContain("wandering_merchant");
  });

  test("Ferryman's Knot names the market as a source and can focus on its stalls", async () => {
    const popup = await loadItemPopupDetails("ferrymans_knot");
    expect(popup).toMatchObject({ availableAtMarket: true, canFocus: true });
    const resolved = await resolveVirtualSelection("item", "ferrymans_knot");
    expect(resolved.highlight?.overrideGroups).toEqual([
      {
        category: "market_stall",
        ids: Array.from({ length: 8 }, (_, i) => `market_stall_${i}`),
        exactPlacement: false,
      },
    ]);
  });

  test("Festive Cookie keeps all seasonal merchants and eligible focus geometry", async () => {
    const popup = await loadItemPopupDetails("festive_cookie");
    expect(popup).not.toBeNull();
    expect(popup!.vendors).toEqual([]);
    expect(popup!.seasonalOffers).toHaveLength(1);
    const [offer] = popup!.seasonalOffers;
    expect(offer).toMatchObject({
      season: "christmas",
      currencyItemId: "winter_festival_coin",
    });
    expect(offer.price).toBeGreaterThan(0);
    expect(offer.merchants).toHaveLength(14);
    expect(popup!.canFocus).toBe(true);
    const model = await loadBrowserAcquisition({
      kind: "items",
      itemIds: ["festive_cookie"],
    });
    const merchants = itemMapLocations(model, "festive_cookie").filter(
      (location) => location.provider.kind === "npcs",
    );
    expect(
      new Set(merchants.map((location) => location.provider.id)).size,
    ).toBe(14);
    expect(await getItemMapBounds("festive_cookie")).not.toBeNull();
    const selection = await resolveVirtualSelection("item", "festive_cookie");
    expect(selection.highlight).not.toBeNull();
  });

  test("a quest highlights where to do its objectives as well as its NPCs", async () => {
    const groups = async (questId: string) =>
      (await resolveVirtualSelection("quest", questId)).highlight
        ?.overrideGroups ?? [];
    const kill = await groups("keeping_the_winter_peace");
    expect(kill).toContainEqual({ ids: ["santa_claus"], category: "npc" });
    expect(kill).toContainEqual({ ids: ["snow_giant"], category: "monster" });
    const deliver = await groups("the_spirit_of_winter");
    expect(
      deliver.some(
        (group) => group.category === "resource" && group.ids.length > 0,
      ),
    ).toBe(true);
  });

  test("repair merchants retain both seasons and item-currency prices", async () => {
    const popup = await loadNpcPopupDetails("adventurer_argosh", null);
    for (const season of ["halloween", "christmas"]) {
      expect(popup.itemsSold).toContainEqual(
        expect.objectContaining({
          itemId: "pack_10_skyflares",
          seasons: [season],
          currencyItemId: "festival_token",
          price: expect.any(Number),
        }),
      );
    }
    expect(popup.itemsSold).toContainEqual(
      expect.objectContaining({
        itemId: "festive_cookie",
        seasons: ["christmas"],
        currencyItemId: "winter_festival_coin",
        price: 1,
      }),
    );
    const pyra = await loadNpcPopupDetails("pyra_vex", null);
    expect(
      pyra.itemsSold.some(
        (offer) => offer.currencyItemId === "soul_ember" && offer.price > 0,
      ),
    ).toBe(true);
  });

  test("Winter Festival Coin lists its carried pack and delivered quantity", async () => {
    const popup = await loadItemPopupDetails("winter_festival_coin");
    expect(popup!.packSources).toEqual([
      {
        itemId: "pack_3_winter_festival_coin",
        itemName: "Pack 3 Winter Festival Coin",
        resultAmount: 3,
      },
    ]);
  });

  test("random loot names the item it is opened from, at its page's chance", async () => {
    const details = await loadItemPopupDetails("amulet_of_immortality");
    const page = await getItemSources(db, "amulet_of_immortality");
    expect(page.chestItems.length).toBeGreaterThan(0);
    expect(
      details?.containerSources.map(({ itemId, rate }) => [itemId, rate]),
    ).toEqual(
      page.chestItems.map((chest) => [
        chest.chest_item_id,
        expect.closeTo(chest.open_chance, 6),
      ]),
    );
  });

  test("a quest that hands an item over is no quest reward", async () => {
    const details = await loadItemPopupDetails("red_scabbard_map");
    expect(details?.questProvisions.map(({ questId }) => questId)).toEqual([
      "8_the_red_scabbard",
    ]);
    expect(details?.questRewards).toEqual([]);
  });

  test("a quest item keeps its droppers, marked as quest drops", async () => {
    const details = await loadItemPopupDetails("healing_herbs");
    expect(details?.droppers.length).toBeGreaterThan(0);
    expect(
      details?.droppers.every(
        ({ dropRate, requiresQuest }) => dropRate > 0 && requiresQuest,
      ),
    ).toBe(true);
    const [{ monsterId }] = details!.droppers;
    const spawn = db
      .prepare("SELECT id, level FROM monster_spawns WHERE monster_id = ?")
      .get(monsterId) as { id: string; level: number };
    const monster = await loadMonsterPopupDetails(monsterId, spawn.id, {
      min: spawn.level,
      max: spawn.level,
    });
    expect(
      monster.drops.find(({ itemId }) => itemId === "healing_herbs"),
    ).toMatchObject({
      dropRate: details!.droppers[0].dropRate,
      requiresQuest: true,
    });
  });

  test.each([
    ["bookshelf", /house panel for .+ gold/],
    ["worn_backpack", /^Every new character/],
    ["blessed_rune", /Priestess blesses a Cursed Rune/],
    ["primal_essence", /^Essence traders/],
  ])("%s states its source without a place", async (id, note) => {
    expect((await loadItemPopupDetails(id))?.notes).toEqual([
      expect.stringMatching(note),
    ]);
  });

  test("the reward for experience past the last veteran point is named as a source", async () => {
    expect(
      (await loadItemPopupDetails("scroll_of_knowledge_v"))?.notes,
    ).toEqual([
      "After you have earned all 200 veteran points, each filled experience bar gives you this item if your inventory has space.",
    ]);
    expect(
      (await loadItemPopupDetails("scroll_of_knowledge_iv"))?.notes,
    ).toEqual([]);
  });

  test("a dropper's level range covers its spawns in every loot zone", async () => {
    const rows = db
      .prepare(
        `SELECT o.item_id,k.monster_id,min(s.level) level_min,max(s.level) level_max
         FROM acquisition_kill_details k
         JOIN acquisition_outputs o ON o.method_id=k.id
         JOIN acquisition_providers_monster_spawns p ON p.method_id=k.id
         JOIN monster_spawns s ON s.id=p.monster_spawn_id
         WHERE k.monster_id='rat' AND o.item_id IS NOT NULL
         GROUP BY o.item_id HAVING count(DISTINCT k.id)>1`,
      )
      .all() as {
      item_id: string;
      monster_id: string;
      level_min: number;
      level_max: number;
    }[];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const popup = await loadItemPopupDetails(row.item_id);
      expect(
        popup!.droppers.find((dropper) => dropper.monsterId === row.monster_id),
      ).toMatchObject({ levelMin: row.level_min, levelMax: row.level_max });
    }
  });

  test("seasonal drop and quest reward rows retain their seasons", async () => {
    const token = await loadItemPopupDetails("spook_token");
    expect(token!.droppers.length).toBeGreaterThan(0);
    expect(
      token!.droppers.every((row) => row.seasons.join(",") === "halloween"),
    ).toBe(true);
    const pack = await loadItemPopupDetails("pack_3_winter_festival_coin");
    expect(pack!.questRewards).toHaveLength(3);
    expect(
      pack!.questRewards.every((row) => row.seasons.join(",") === "christmas"),
    ).toBe(true);
  });

  test("pack vendors deliver arrows while NPC and pack popups list the offered pack", async () => {
    const arrows = await loadItemPopupDetails("arrow");
    const pack = await loadItemPopupDetails("pack_25_arrows");
    expect(arrows).not.toBeNull();
    expect(pack).not.toBeNull();
    const offers = db
      .prepare(
        `SELECT d.npc_id FROM acquisition_vendor_details d JOIN acquisition_outputs o ON o.method_id=d.id WHERE d.offered_item_id='pack_25_arrows' AND d.season IS NULL AND o.item_id='arrow'`,
      )
      .all() as { npc_id: string }[];
    expect(offers.length).toBeGreaterThan(0);
    for (const offer of offers) {
      expect(arrows!.vendors).toContainEqual(
        expect.objectContaining({ npcId: offer.npc_id, resultAmount: 25 }),
      );
      expect(pack!.vendors).toContainEqual(
        expect.objectContaining({ npcId: offer.npc_id, resultAmount: null }),
      );
      const npc = await loadNpcPopupDetails(offer.npc_id, null);
      expect(npc.itemsSold).toContainEqual(
        expect.objectContaining({ itemId: "pack_25_arrows" }),
      );
      expect(npc.itemsSold).not.toContainEqual(
        expect.objectContaining({ itemId: "arrow" }),
      );
    }
  });

  test("an NPC's popup lists the quests of the selected spawn", async () => {
    const spawns = db
      .prepare(
        "SELECT id,zone_id FROM npc_spawns WHERE npc_id='talindra_norqirelle'",
      )
      .all() as { id: string; zone_id: string }[];
    const quests = Object.fromEntries(
      await Promise.all(
        spawns.map(async ({ id, zone_id }) => [
          zone_id,
          (await loadNpcPopupDetails("talindra_norqirelle", id)).quests.length,
        ]),
      ),
    );
    expect(quests.trial_of_the_ancients).toBe(0);
    expect(quests.twilight_forest).toBeGreaterThan(0);
  });

  test("the Northern Wastes mummy cannot advertise a dungeon fragment", async () => {
    const spawn = db
      .prepare("SELECT monster_id,level FROM monster_spawns WHERE id=?")
      .get("ancient_mummy_northern_wastes_569_1261") as {
      monster_id: string;
      level: number;
    };
    expect(spawn).toBeDefined();
    const popup = await loadMonsterPopupDetails(
      spawn.monster_id,
      "ancient_mummy_northern_wastes_569_1261",
      { min: spawn.level, max: spawn.level },
    );
    expect(
      popup.drops.some(
        (drop) => drop.itemId === "vanishing_fatecharm_fragment",
      ),
    ).toBe(false);
    const fragment = await loadItemPopupDetails("vanishing_fatecharm_fragment");
    expect(fragment!.canFocus).toBe(true);
    const selection = await resolveVirtualSelection(
      "item",
      "vanishing_fatecharm_fragment",
    );
    expect(
      selection.highlight?.overrideGroups?.flatMap((group) => group.ids),
    ).not.toContain("ancient_mummy_northern_wastes_569_1261");
  });

  test("Ancient Key retains its complete merge group", async () => {
    const popup = await loadItemPopupDetails("ancient_key");
    expect(popup!.mergeSources.map((source) => source.itemId).sort()).toEqual([
      "ashen_key_shard",
      "cinderbound_emblem",
      "scorched_sigil_fragment",
    ]);
  });

  test("chest and item rows agree on canonical key-opening probabilities", async () => {
    const row = db
      .prepare(
        "SELECT d.id,d.chest_id,o.item_id FROM acquisition_world_chest_details d JOIN acquisition_outputs o ON o.method_id=d.id WHERE o.item_id IS NOT NULL ORDER BY d.id,o.ordinal LIMIT 1",
      )
      .get() as { id: string; chest_id: string; item_id: string };
    expect(row).toBeDefined();
    const model = await loadBrowserAcquisition({
      kind: "providers",
      providers: [{ kind: "chests", id: row.chest_id }],
    });
    const method = model.methodViews.get(row.id)!;
    const probabilities = calculateMethodProbabilities(
      model.rows,
      model.methods.get(row.id)!,
      method.detail,
      {
        assumptions: {
          ...BASELINE_ASSUMPTIONS,
          chestAccess: "key",
          professionFraction: 1,
          toolQuality: 4,
        },
      },
    );
    const expected = probabilities.find(
      (result) =>
        result.target.kind === "item" && result.target.itemId === row.item_id,
    )?.probability;
    const chest = await loadChestPopupDetails(row.chest_id);
    const item = await loadItemPopupDetails(row.item_id);
    expect(
      chest.drops.find((drop) => drop.itemId === row.item_id)?.dropRate,
    ).toBe(expected);
    expect(
      item!.chestSources.find((source) => source.chestId === row.chest_id)
        ?.rate,
    ).toBe(expected);
  });

  test.each(["iron_ore", "black_pearl", "blue_dartfish"])(
    "item and map agree on gathering evidence for %s",
    async (id) => {
      const sources = (await getItemSources(db, id)).gathers;
      const popup = await loadItemPopupDetails(id);
      expect(popup?.gatheringSources.length).toBeGreaterThan(0);
      for (const source of popup!.gatheringSources) {
        const row = sources.find((s) => s.resource_id === source.resourceId);
        expect(source.odds).toEqual(row?.odds);
        if (
          source.odds.kind === "fishing" &&
          row?.fishing_source_role !== "primary"
        )
          continue;
        const detail = await loadGatheringPopupDetails(source.resourceId);
        if (source.odds.kind === "fishing") {
          const fish = detail.fishingOutcomes?.find((x) => x.itemId === id);
          expect(fish).toMatchObject({
            dropRateMin: source.odds.min,
            dropRateMax: source.odds.max,
          });
        } else {
          expect(detail.drops.find((x) => x.itemId === id)?.odds).toEqual(
            source.odds,
          );
        }
      }
    },
  );

  test("fishing popups retain bounded per-cast outcomes", async () => {
    const row = db
      .prepare(
        "SELECT gs.id FROM gathering_resource_spawns gs JOIN gathering_resources gr ON gr.id=gs.resource_id WHERE gr.is_fishing_spot=1 ORDER BY gs.id LIMIT 1",
      )
      .get() as { id: string };
    expect(row).toBeDefined();
    const popup = await loadGatheringPopupDetails(row.id);
    expect(popup.drops).toEqual([]);
    expect(
      popup.fishingOutcomes!.some((outcome) => outcome.kind === "primary_fish"),
    ).toBe(true);
    for (const outcome of popup.fishingOutcomes!) {
      if (outcome.dropRateMin === null || outcome.dropRateMax === null)
        throw new Error("Missing odds for " + outcome.label);
      expect(outcome.dropRateMin).toBeGreaterThanOrEqual(0);
      expect(outcome.dropRateMax).toBeGreaterThanOrEqual(outcome.dropRateMin);
      expect(outcome.dropRateMax).toBeLessThanOrEqual(1);
    }
  });

  test("altar reward rows come from eligible final-wave contexts", async () => {
    const row = db
      .prepare(
        "SELECT altar_id FROM acquisition_kill_details WHERE event_kind='altar_final' ORDER BY altar_id LIMIT 1",
      )
      .get() as { altar_id: string };
    expect(row).toBeDefined();
    const popup = await loadAltarPopupDetails(row.altar_id);
    expect(popup.finalMonsterIds.length).toBeGreaterThan(0);
    for (const reward of popup.rewards) {
      expect(reward.dropRate).toBeGreaterThan(0);
      const item = await loadItemPopupDetails(reward.itemId);
      expect(item!.altarSources).toContainEqual(
        expect.objectContaining({
          altarId: row.altar_id,
          tier: reward.tier,
          dropRate: reward.dropRate,
        }),
      );
    }
  });

  test("altar popups list the drops that the monster pages count as bestiary drops", async () => {
    const altars = db
      .prepare(
        "SELECT DISTINCT altar_id FROM acquisition_kill_details WHERE event_kind='altar_final' ORDER BY altar_id",
      )
      .pluck()
      .all() as string[];
    let compared = 0;
    for (const altarId of altars) {
      const { bossDrops } = await loadAltarPopupDetails(altarId);
      for (const boss of bossDrops) {
        const page = (await monsterPage({
          params: { id: boss.monsterId },
        } as Parameters<typeof monsterPage>[0])) as MonsterDetailData;
        const listed = new Set(
          page.drops
            .filter((drop) => drop.is_bestiary)
            .map((drop) => drop.item_id),
        );
        for (const drop of boss.drops) {
          expect(listed, `${altarId} ${boss.monsterId}`).toContain(drop.itemId);
          compared++;
        }
      }
    }
    expect(compared).toBeGreaterThan(0);
  });

  test("quest objectives retain normalized counter, equipment and location roles", async () => {
    const rows = db
      .prepare(
        "SELECT o.quest_id,o.kind,o.role,o.amount,q.remove_items_on_complete FROM quest_objectives o JOIN quests q ON q.id=o.quest_id WHERE o.withheld=0 AND o.role!='tracking_location' ORDER BY o.quest_id,o.ordinal",
      )
      .all() as {
      quest_id: string;
      kind: string;
      role: string;
      amount: number | null;
      remove_items_on_complete: number;
    }[];
    expect(rows.some((row) => row.kind === "brew")).toBe(true);
    expect(
      rows.some((row) => row.kind === "location" && row.amount === null),
    ).toBe(true);
    const popups = await loadQuestPopupDetailsBatch([
      ...new Set(rows.map((row) => row.quest_id)),
    ]);
    for (const row of rows) {
      const type =
        row.kind === "monster"
          ? "kill"
          : row.kind === "location"
            ? "discover"
            : row.kind === "brew"
              ? "brew"
              : row.role === "gather_counter"
                ? "gather"
                : row.role === "equipped"
                  ? "equip"
                  : row.remove_items_on_complete
                    ? "deliver"
                    : "have";
      expect(popups.get(row.quest_id)!.objectives).toContainEqual(
        expect.objectContaining({ type, amount: row.amount ?? 1 }),
      );
    }
  });

  test("quest tracking markers are not listed as steps", async () => {
    const rows = db
      .prepare(
        "SELECT o.quest_id,sum(o.role='location_visit' AND o.withheld=0) visits FROM quest_objectives o GROUP BY o.quest_id HAVING sum(o.role='tracking_location')>0",
      )
      .all() as { quest_id: string; visits: number }[];
    expect(rows.length).toBeGreaterThan(0);
    const popups = await loadQuestPopupDetailsBatch(
      rows.map((row) => row.quest_id),
    );
    for (const row of rows)
      expect(
        popups
          .get(row.quest_id)!
          .objectives.filter((objective) => objective.type === "discover"),
      ).toHaveLength(row.visits);
  });

  test("a circular discovery trigger becomes its outline in map coordinates", async () => {
    const row = db
      .prepare(
        "SELECT o.quest_id,l.position_x,l.position_y,l.area_radius FROM quest_objective_locations l JOIN quest_objectives o ON o.id=l.id WHERE o.withheld=0 AND o.role='location_visit' AND l.area_shape='circle' AND l.position_x IS NOT NULL ORDER BY l.id LIMIT 1",
      )
      .get() as {
      quest_id: string;
      position_x: number;
      position_y: number;
      area_radius: number;
    };
    expect(row).toBeDefined();
    const popup = await loadQuestPopupDetails(row.quest_id);
    const area = popup!.objectives.find(
      (objective) => objective.type === "discover",
    )?.area;
    expect(area!.length).toBeGreaterThanOrEqual(3);
    for (const [x, y] of area!)
      expect(Math.hypot(x - row.position_x, y + row.position_y)).toBeCloseTo(
        row.area_radius,
        6,
      );
  });

  test("quest NPCs retain every exact offer and completion membership", async () => {
    const rows = db
      .prepare(
        "SELECT DISTINCT quest_id,npc_id,role FROM npc_quest_memberships ORDER BY quest_id,npc_id,role",
      )
      .all() as { quest_id: string; npc_id: string; role: string }[];
    expect(rows.length).toBeGreaterThan(0);
    const popups = await loadQuestPopupDetailsBatch([
      ...new Set(rows.map((row) => row.quest_id)),
    ]);
    for (const row of rows)
      expect(popups.get(row.quest_id)!.npcs).toContainEqual(
        expect.objectContaining({
          npcId: row.npc_id,
          [row.role === "offer" ? "isGiver" : "isTurnIn"]: true,
        }),
      );
  });

  test.each([
    [
      "ancient_cyclops",
      "cyclopean_warbelt",
      "primal_fatecharm",
      "Primal Fatecharm",
    ],
    [
      "captain_aerendyl",
      "iron_buckler",
      "catacombs_fatecharm",
      "Catacombs Fatecharm",
    ],
  ])(
    "names the effective Fatecharm for %s on both loot surfaces",
    async (bossId, itemId, id, name) => {
      const spawn = db
        .prepare(
          "SELECT id,level FROM monster_spawns WHERE monster_id=? ORDER BY id LIMIT 1",
        )
        .get(bossId) as { id: string; level: number };
      const [sources, monster] = await Promise.all([
        getMonsterSources(db, itemId),
        loadMonsterPopupDetails(
          bossId,
          spawn.id,
          { min: spawn.level, max: spawn.level },
          true,
        ),
      ]);
      const source = sources.find((drop) => drop.monster_id === bossId)!;
      const popupDrop = monster.drops.find((drop) => drop.itemId === itemId)!;
      expect(source.fatecharm).toEqual({ id, name });
      expect(popupDrop.fatecharm).toEqual({ id, name });
      expect(popupDrop.fatecharmDropRate).toBeGreaterThan(popupDrop.dropRate);
      expect(source.per_kill_chance_with_fatecharm).toBe(
        popupDrop.fatecharmDropRate,
      );
    },
  );

  test("Worldheart shows the same target-specific chance on item and monster surfaces", async () => {
    const spawn = db
      .prepare(
        "SELECT id,level FROM monster_spawns WHERE monster_id='valaark' ORDER BY id LIMIT 1",
      )
      .get() as { id: string; level: number };
    expect(spawn).toBeDefined();
    const [sources, item, monster] = await Promise.all([
      getMonsterSources(db, "valaarks_worldheart"),
      loadItemPopupDetails("valaarks_worldheart"),
      loadMonsterPopupDetails(
        "valaark",
        spawn.id,
        { min: spawn.level, max: spawn.level },
        true,
      ),
    ]);
    const server = sources.find((source) => source.monster_id === "valaark")!;
    const itemDrop = item!.droppers.find(
      (source) => source.monsterId === "valaark",
    )!;
    const monsterDrop = monster.drops.find(
      (drop) => drop.itemId === "valaarks_worldheart",
    )!;
    expect(monsterDrop.dropRate).toBeCloseTo(0.063050078125, 12);
    expect(itemDrop.dropRate).toBe(monsterDrop.dropRate);
    const page = (await monsterPage({ params: { id: "valaark" } } as Parameters<
      typeof monsterPage
    >[0])) as MonsterDetailData;
    const loot = page.drops.find(
      (row) => row.item_id === "valaarks_worldheart",
    )!;
    expect(dropChance(server)).toBe(monsterDrop.dropRate);
    expect(dropChance(loot)).toBe(monsterDrop.dropRate);
    expect(loot.per_kill_chance_with_fatecharm).toBe(
      monsterDrop.fatecharmDropRate,
    );
    expect(itemDrop.fatecharmDropRate).toBe(monsterDrop.fatecharmDropRate);
    expect(server.per_kill_chance_with_fatecharm).toBe(
      monsterDrop.fatecharmDropRate,
    );
  });

  test("Worldheart remains selectable without revealing its suppressed placement", async () => {
    const popup = await loadItemPopupDetails("valaarks_worldheart");
    expect(
      popup!.droppers.some((dropper) => dropper.monsterId === "valaark"),
    ).toBe(true);
    expect(popup!.canFocus).toBe(false);
    expect(await getItemMapBounds("valaarks_worldheart")).toBeNull();
    const selection = await resolveVirtualSelection(
      "item",
      "valaarks_worldheart",
    );
    expect(selection.popup).toEqual({
      type: "item",
      id: "valaarks_worldheart",
    });
    expect(selection.highlight).toBeNull();
  });

  test("bounds use only visible eligible direct, offer and use locations", async () => {
    const ids = [
      "vanishing_fatecharm_fragment",
      "pack_25_arrows",
      "key_to_old_valorath",
    ];
    const model = await loadBrowserAcquisition({ kind: "items", itemIds: ids });
    for (const id of ids) {
      const locations = itemMapLocations(model, id);
      expect(
        locations.every(
          (location) =>
            location.geometryVisibility === "visible" &&
            location.position !== null,
        ),
      ).toBe(true);
      const bounds = await getItemMapBounds(id);
      if (!locations.length) expect(bounds).toBeNull();
      else
        expect(bounds).toEqual({
          minX: Math.min(...locations.map((location) => location.position!.x)),
          maxX: Math.max(...locations.map((location) => location.position!.x)),
          minY: Math.min(...locations.map((location) => location.position!.y)),
          maxY: Math.max(...locations.map((location) => location.position!.y)),
        });
    }
  });
});
