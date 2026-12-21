import Database from "better-sqlite3";
import { expect, test } from "vitest";
import { DB_SOURCE_PATH } from "#lib/constants/constants.ts";
import { getItemSources } from "#lib/server/item-sources.ts";
import { craftedProfessions } from "./craft-links";

test("only distinct professions of delivered outputs appear in stable order", () => {
  const cooking = {
    item_id: "meal",
    delivers_item: true,
    recipe_type: "crafting",
    station_type: "cooking",
  } as const;
  const recipes = [
    cooking,
    cooking,
    { ...cooking, recipe_type: "scribing" },
    { ...cooking, recipe_type: "alchemy" },
    { ...cooking, item_id: "pack", delivers_item: false },
  ] as const;
  expect(craftedProfessions("meal", recipes).map((p) => p.id)).toEqual([
    "alchemy",
    "scroll_mastery",
    "cooking",
  ]);
  expect(craftedProfessions("pack", recipes)).toEqual([]);
});

test("craft links follow actual grants, including multiple routes and pack contents", async () => {
  const db = new Database(DB_SOURCE_PATH, { readonly: true });
  try {
    for (const [id, destinations, count] of [
      ["cold_resistance_potion", ["alchemy"], 1],
      ["fire_nova_scroll", ["scroll_mastery"], 1],
      ["arcane_dartfish_soup", ["cooking"], 1],
      ["iron_venom_arrow", [], 2],
      ["advisor_robe", [], 1],
      ["arrow", [], 1],
      ["pack_100_arrows", [], 1],
    ] as const) {
      const { recipes } = await getItemSources(db, id);
      expect(recipes, id).toHaveLength(count);
      expect(
        recipes.every((recipe) => recipe.delivers_item),
        id,
      ).toBe(id !== "pack_100_arrows");
      expect(
        craftedProfessions(id, recipes).map((p) => p.id),
        id,
      ).toEqual(destinations);
    }
  } finally {
    db.close();
  }
});
