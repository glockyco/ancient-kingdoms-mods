import type Database from "better-sqlite3";
import {
  getRecipeDefinitions,
  buildRecipeObtainabilityTree,
} from "#lib/server/obtainability.ts";

// Preserve the method, including its own world providers and recipe token.
// A result item can have more than one way to make it.
export async function readRecipeBook(
  db: Database.Database,
  kind: "cooking" | "alchemy",
) {
  const routes = db
    .prepare(
      "SELECT DISTINCT coalesce(crafting_recipe_id,alchemy_recipe_id) AS id FROM acquisition_recipe_details WHERE display_kind=?",
    )
    .all(kind) as { id: string }[];
  const definitions = await getRecipeDefinitions(
    db,
    routes.map((row) => row.id),
  );
  const sourceRows = db
    .prepare(
      `SELECT DISTINCT o.item_id,'Herbalism' AS origin FROM acquisition_outputs o JOIN acquisition_resource_details d ON d.id=o.method_id JOIN gathering_resources g ON g.id=d.resource_id
 WHERE g.is_plant=1 AND o.withheld=0 AND o.yield_rule='extra_gather'
 UNION SELECT item_id,'Fishing' FROM fish`,
    )
    .all() as { item_id: string; origin: "Fishing" | "Herbalism" }[];
  const origins = Object.fromEntries(
    sourceRows.map((row) => [row.item_id, row.origin]),
  );
  const itemType = db.prepare("SELECT item_type FROM items WHERE id=?");
  const homes = db.prepare("SELECT name FROM items WHERE id=?");
  const recipes = [];
  for (const d of definitions) {
    if (d.type !== (kind === "alchemy" ? "Alchemy" : "Cooking")) continue;
    const result = itemType.get(d.result_item_id) as { item_type: string };
    const tree = await buildRecipeObtainabilityTree(db, d);
    recipes.push({
      id: d.method_id,
      name: d.result_item_name,
      itemId: d.result_item_id,
      tier: d.tier,
      xp: d.xp,
      amount: d.result_amount,
      food: result.item_type === "food",
      tooltip: d.result_tooltip_html,
      effect: useEffect(d.result_tooltip_html),
      tree,
      stations: d.providers,
      homes: [
        ...new Set(d.method.homeProviders.map((p) => p.structure_item_id)),
      ].map((id) => ({ id, name: (homes.get(id) as { name: string }).name })),
      teacher:
        d.taught_by_recipe_id && d.taught_by_recipe_name
          ? {
              id: d.taught_by_recipe_id,
              name: d.taught_by_recipe_name,
              quality: d.taught_by_recipe_quality,
              tooltip: d.taught_by_recipe_tooltip_html,
              path: d.taught_by_recipe_visual_public_path,
            }
          : null,
    });
  }
  recipes.sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
  return { recipes, origins };
}
export type RecipeBookData = Awaited<ReturnType<typeof readRecipeBook>>;

// Keep just the exported Use line. Rendering as plain text also keeps tooltip
// styling, price and level restrictions out of the short comparison.
export function useEffect(html: string | null) {
  const text = html?.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "");
  return text?.match(/^\s*Use:\s*(.+)$/im)?.[1]?.trim() ?? null;
}
