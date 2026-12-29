import Database from "better-sqlite3";
import { expect, test } from "vitest";
import { DB_SOURCE_PATH } from "#lib/constants/constants.ts";
import {
  BASELINE_ASSUMPTIONS,
  calculateMethodProbabilities,
} from "#lib/acquisition/rules.ts";
import { itemProbability } from "#lib/acquisition/item-sources.ts";
import { getItemSources, loadItemSourceModel } from "./item-sources";
import { getItemUsages } from "./item-usages";

test("seasonal sources carry drop, quest and containing-pack seasons", async () => {
  const db = new Database(DB_SOURCE_PATH, { readonly: true });
  try {
    const drops = (await getItemSources(db, "spook_token")).monsters;
    expect(drops.map((row) => row.monster_id).sort()).toEqual([
      "pumpkin_head",
      "witch",
    ]);
    expect(drops.every((row) => row.seasons.join(",") === "halloween")).toBe(
      true,
    );
    const quests = (await getItemSources(db, "pack_3_festival_token")).quests;
    expect(quests).toHaveLength(3);
    expect(quests.every((row) => row.seasons.join(",") === "christmas")).toBe(
      true,
    );
    expect(
      quests.some((row) => row.quest_id === "a_wish_for_the_winter_heart"),
    ).toBe(true);
    const packs = (await getItemSources(db, "winter_festival_coin")).packs;
    expect(packs).toMatchObject([
      {
        pack_item_id: "pack_3_winter_festival_coin",
        amount: 3,
        seasons: ["christmas"],
      },
    ]);
  } finally {
    db.close();
  }
});

test("drop rows name the zones whose placements carry the drop", async () => {
  const db = new Database(DB_SOURCE_PATH, { readonly: true });
  try {
    const templarRows = async (itemId: string) =>
      (await getItemSources(db, itemId)).monsters
        .filter((row) => row.monster_id === "fire_templar")
        .map((row) => ({
          zones: row.zones.map((zone) => zone.zone_name),
          rate: row.drop_rate,
        }));
    expect(await templarRows("black_pearl")).toEqual([
      { zones: ["Despair"], rate: expect.closeTo(0.1, 2) },
      { zones: ["Molten Sanctuary"], rate: expect.closeTo(0.01, 2) },
    ]);
    expect(await templarRows("ashen_key_shard")).toEqual([
      { zones: ["Molten Sanctuary"], rate: expect.closeTo(0.01, 2) },
    ]);
  } finally {
    db.close();
  }
});

test("gather rows name every zone that holds the resource", async () => {
  const db = new Database(DB_SOURCE_PATH, { readonly: true });
  try {
    const gathers = (await getItemSources(db, "black_pearl")).gathers;
    const zones = (resourceId: string) =>
      gathers
        .filter((row) => row.resource_id === resourceId)
        .map((row) => row.zones.map((zone) => zone.zone_name));
    expect(zones("beryllium_ore")).toEqual([
      [
        "Abandoned Mines",
        "Despair",
        "The Molten Summit",
        "Vault of the Vanished",
      ],
    ]);
    // A fishing row stands for one spot, so it names only that spot's zone.
    const fishing = (await getItemSources(db, "blue_dartfish")).gathers.filter(
      (row) => row.is_fishing_spot,
    );
    expect(fishing.length).toBeGreaterThan(1);
    expect(fishing.every((row) => row.zones.length === 1)).toBe(true);
  } finally {
    db.close();
  }
});

test("seasonal shop and currency uses share projected offer seasons", async () => {
  const db = new Database(DB_SOURCE_PATH, { readonly: true });
  try {
    const sources = await getItemSources(db, "pack_10_skyflares");
    expect(sources.vendors).toEqual([]);
    expect(sources.seasonal.map((row) => row.season)).toEqual([
      "halloween",
      "christmas",
    ]);
    const usages = await getItemUsages(db, "festival_token");
    const offers = usages.currency.filter(
      (row) => row.purchasable_item_id === "pack_10_skyflares",
    );
    expect([...new Set(offers.map((row) => row.season))].sort()).toEqual([
      "christmas",
      "halloween",
    ]);
  } finally {
    db.close();
  }
});

test("a successful harvest has its own odds even when a tool is missing or the skill floor blocks attempts", async () => {
  const db = new Database(DB_SOURCE_PATH, { readonly: true });
  try {
    const model = await loadItemSourceModel(db, [
      "iron_ore",
      "draconium_ore",
      "black_pearl",
    ]);
    function mining(id: string, toolQuality: number | null) {
      const method = [...model.methodViews.values()].find(
        (m) => m.kind === "gather" && m.detail.resource_id === id,
      )!;
      return calculateMethodProbabilities(
        model.rows,
        model.methods.get(method.methodId)!,
        method.detail,
        {
          assumptions: {
            ...BASELINE_ASSUMPTIONS,
            professionFraction: 0,
            toolQuality,
          },
        },
      );
    }
    const iron = mining("iron_ore", 0);
    expect(itemProbability(iron, "iron_ore", "attempt")).toBeCloseTo(0.8);
    expect(itemProbability(iron, "iron_ore", "successful_gather")).toBe(1);
    const missing = mining("iron_ore", null);
    expect(itemProbability(missing, "iron_ore", "attempt")).toBeNull();
    expect(itemProbability(missing, "iron_ore", "successful_gather")).toBe(1);
    const blocked = mining("draconium_ore", 0);
    expect(itemProbability(blocked, "draconium_ore", "attempt")).toBe(0);
    expect(itemProbability(blocked, "black_pearl", "attempt")).toBe(0);
    const conditional = itemProbability(
      blocked,
      "black_pearl",
      "successful_gather",
    )!;
    expect(conditional).toBeGreaterThan(0);
    expect(conditional).toBeLessThan(1);
    const qualified = mining("draconium_ore", 4);
    expect(itemProbability(qualified, "black_pearl", "attempt")).toBeCloseTo(
      conditional * 0.2,
      10,
    );
  } finally {
    db.close();
  }
});
