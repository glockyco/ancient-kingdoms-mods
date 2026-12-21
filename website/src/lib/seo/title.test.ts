import { test } from "vitest";
import assert from "node:assert/strict";
import { recipeTitle } from "./title.ts";
test("recipe variants retain the ingredient and complete output name within the budget where possible", () => {
  const name = "Beryllium Venom Arrow";
  const a = recipeTitle(name, "Crafting", "Stonefin Ray");
  assert.notEqual(a, recipeTitle(name, "Crafting", "Lantana Flower"));
  assert.ok(a.includes(name) && a.includes("Stonefin Ray") && a.length <= 70);
  assert.equal(
    recipeTitle("Runed Scroll of Lethargy", "Scribing"),
    "Runed Scroll of Lethargy (Scribing Recipe) - Ancient Kingdoms",
  );
  const long = "Long ".repeat(12) + "Name";
  assert.equal(
    recipeTitle(long, "Alchemy"),
    long + " (Recipe) - Ancient Kingdoms",
  );
});
