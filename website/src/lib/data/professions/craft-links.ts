import type { RecipeSource } from "#lib/types/item-sources.ts";

type Producer = Pick<
  RecipeSource,
  "item_id" | "delivers_item" | "recipe_type" | "station_type"
>;

// A recipe can declare a pack while delivering its contents. Only the
// projected output establishes which item gets the profession link.
export function craftedProfessions(
  itemId: string,
  recipes: readonly Producer[],
) {
  const destinations = new Set<string>();
  for (const recipe of recipes) {
    if (recipe.item_id !== itemId || !recipe.delivers_item) continue;
    if (recipe.recipe_type === "alchemy") destinations.add("alchemy");
    else if (recipe.recipe_type === "scribing")
      destinations.add("scroll_mastery");
    else if (
      recipe.recipe_type === "crafting" &&
      recipe.station_type === "cooking"
    )
      destinations.add("cooking");
  }
  return (
    [
      { id: "alchemy", name: "Alchemy" },
      { id: "scroll_mastery", name: "Scroll Mastery" },
      { id: "cooking", name: "Cooking" },
    ] as const
  ).filter((destination) => destinations.has(destination.id));
}
