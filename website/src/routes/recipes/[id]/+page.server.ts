import { getDb } from "#lib/db.server.ts";
import { error } from "@sveltejs/kit";
import type { PageServerLoad, EntryGenerator } from "./$types";
import type { RecipeDetailPageData } from "#lib/types/recipes.ts";
import {
  getRecipeDefinitions,
  buildRecipeObtainabilityTree,
} from "#lib/server/obtainability.ts";
import { recipeTitle } from "#lib/seo/title.ts";
import { recipeDescription } from "#lib/server/meta-description.ts";

export const prerender = true;

export const entries: EntryGenerator = () => {
  const db = getDb();

  return db
    .prepare(
      "SELECT id FROM crafting_recipes UNION SELECT id FROM alchemy_recipes UNION SELECT id FROM scribing_recipes",
    )
    .all() as { id: string }[];
};

export const load: PageServerLoad = async ({
  params,
}): Promise<RecipeDetailPageData> => {
  const db = getDb();

  const definitions = await getRecipeDefinitions(db, [params.id]);
  if (!definitions.length) throw error(404, `Recipe not found: ${params.id}`);
  const definition = definitions[0];
  // Omit method internals and materials from the page payload.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { method, method_id, materials, providers, ...recipe } = definition;
  const obtainabilityTree = await buildRecipeObtainabilityTree(db, definition);
  const description = recipeDescription(
    {
      result_item_name: recipe.result_item_name,
      type: recipe.type,
      result_amount: recipe.result_amount,
      station_type: recipe.station_type,
      xp: recipe.xp,
      tier: recipe.type === "Scribing" ? null : recipe.tier,
      level_required:
        recipe.type === "Alchemy" || recipe.type === "Scribing"
          ? recipe.tier
          : null,
    },
    definitions[0].materials,
  );
  // Only repeated crafting outputs need a distinguishing public ingredient.
  const siblings = db
    .prepare(
      "SELECT id FROM crafting_recipes WHERE result_item_id = ? AND id <> ? ORDER BY id",
    )
    .all(recipe.result_item_id, recipe.id) as { id: string }[];
  const others = siblings.length
    ? (
        await getRecipeDefinitions(
          db,
          siblings.map((row) => row.id),
        )
      ).filter((row) => row.type === recipe.type)
    : [];
  const unique = others.length
    ? materials.find(
        (m) =>
          m.item_id &&
          others.every((other) =>
            other.materials.every((i) => i.item_id !== m.item_id),
          ),
      )
    : null;
  return {
    title: recipeTitle(recipe.result_item_name, recipe.type, unique?.item_name),
    recipe,
    // Source: server-scripts/CraftingItems.cs:CanCraft — both the quest and class must match.
    unlock: method.detail.required_quest_withheld
      ? { quest: null, classes: [] }
      : typeof method.detail.required_quest_id === "string"
        ? {
            quest: db
              .prepare("SELECT id,name FROM quests WHERE id=?")
              .get(method.detail.required_quest_id) as {
              id: string;
              name: string;
            },
            classes: (
              db
                .prepare(
                  "SELECT c.name FROM quest_class_requirements r JOIN classes c ON c.id=r.class_id WHERE r.quest_id=? ORDER BY r.ordinal",
                )
                .all(method.detail.required_quest_id) as { name: string }[]
            ).map((row) => row.name),
          }
        : null,
    canPlan:
      method.costGroups.length === 1 &&
      method.costGroups.every(
        (group) =>
          group.quantity_rule === "fixed" &&
          group.selection_rule === "always" &&
          group.inputs.every(
            (input) => !input.withheld && input.resource_kind === "item",
          ),
      ),
    obtainabilityTree,
    providers: providers.map(({ id, name }) => ({ id, name })),
    description,
  };
};
