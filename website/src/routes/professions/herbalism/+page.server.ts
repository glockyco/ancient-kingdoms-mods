import { vendorAccess } from "#lib/utils/vendor-standing.ts";
import {
  getItemLinkData,
  getEntityImagePaths,
} from "#lib/server/entity-image-paths.ts";
import { readProfession } from "#lib/queries/professions.ts";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import { withLocations } from "#lib/server/list-locations.ts";
import { getDb } from "#lib/db.server.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export const load = (async () => {
  const db = getDb();
  const profession = await readProfession(acquisitionQuery(db), "herbalism");
  const plants = db
    .prepare(
      "SELECT id,name,level,gathering_exp FROM gathering_resources WHERE is_plant=1 ORDER BY level,name",
    )
    .all() as {
    id: string;
    name: string;
    level: number;
    gathering_exp: number;
  }[];
  const harvests = db
    .prepare(
      `
 SELECT d.resource_id, o.item_id,i.name, o.amount_min AS minimum,o.amount_max AS maximum,z.id AS zone_id,z.name AS zone,COUNT(DISTINCT p.resource_spawn_id) AS nodes
 FROM acquisition_resource_details d
 JOIN gathering_resources g ON g.id=d.resource_id AND g.is_plant=1
 JOIN acquisition_outputs o ON o.method_id=d.id AND o.withheld=0 AND o.yield_rule='extra_gather'
 JOIN items i ON i.id=o.item_id
 JOIN acquisition_providers_resource_spawns p ON p.method_id=d.id
 JOIN gathering_resource_spawns s ON s.id=p.resource_spawn_id
 JOIN zones z ON z.id=s.zone_id
 GROUP BY d.resource_id,o.item_id, o.amount_min,o.amount_max,z.id
 ORDER BY z.name,o.amount_max
 `,
    )
    .all() as {
    resource_id: string;
    item_id: string;
    name: string;
    minimum: number;
    maximum: number;
    zone_id: string;
    zone: string;
    nodes: number;
  }[];
  const ids = JSON.stringify([...new Set(harvests.map((h) => h.item_id))]);
  const recipes = db
    .prepare(
      `
 SELECT input.id AS input_id,input.item_id, result.id, result.name, recipe.display_kind AS kind,input.amount
 FROM acquisition_inputs input
 JOIN acquisition_cost_groups cost ON cost.id=input.cost_group_id
 JOIN acquisition_recipe_details recipe ON recipe.id=cost.method_id
 JOIN items result ON result.id=recipe.declared_result_item_id
 WHERE input.withheld=0 AND input.item_id IN (SELECT value FROM json_each(?))
 ORDER BY kind,result.name
 `,
    )
    .all(ids) as {
    item_id: string;
    id: string;
    name: string;
    input_id: string;
    kind: string;
    amount: number;
  }[];
  const quests = db
    .prepare(
      `
 SELECT objective.id AS objective_id,item.item_id,q.id,q.name,coalesce(q.display_type,q.quest_type) as quest_type,objective.amount,objective.role
 FROM quest_objectives objective JOIN quest_objective_items item ON item.id=objective.id
 JOIN quests q ON q.id=objective.quest_id
 WHERE objective.withheld=0 AND item.item_id IN (SELECT value FROM json_each(?))
 ORDER BY q.name
 `,
    )
    .all(ids) as {
    item_id: string;
    id: string;
    name: string;
    amount: number;
    objective_id: string;
    quest_type: string;
    role: string;
  }[];
  const vendors = db
    .prepare(
      `
 SELECT DISTINCT d.offered_item_id AS item_id,n.id,n.name,n.roles,n.faction,i2.faction_required_to_buy,
 (SELECT CASE WHEN COUNT(*)=1 AND i.resource_kind='gold' AND c.phase='purchase'
 AND c.quantity_rule='fixed' AND c.selection_rule='always' AND EXISTS (
 SELECT 1 FROM acquisition_outputs o WHERE o.method_id=d.id AND o.item_id=d.offered_item_id
 AND o.withheld=0 AND o.yield_rule='fixed' AND o.amount_min=1 AND o.amount_max=1)
 THEN i.amount END FROM acquisition_cost_groups c JOIN acquisition_inputs i ON i.cost_group_id=c.id
 WHERE c.method_id=d.id) AS gold
 FROM acquisition_vendor_details d JOIN acquisition_providers_npcs p ON p.method_id=d.id
 JOIN npcs n ON n.id=p.npc_id JOIN items i2 ON i2.id=d.offered_item_id
 WHERE d.offered_item_id IN (SELECT value FROM json_each(?)) ORDER BY n.name
 `,
    )
    .all(ids) as {
    item_id: string;
    id: string;
    name: string;
    gold: number | null;
    roles: string;
    faction: string | null;
    faction_required_to_buy: number;
  }[];
  return {
    profession,
    items: getItemLinkData(db, [
      ...harvests.map((h) => h.item_id),
      ...recipes.map((row) => row.id),
    ]),
    portraits: getEntityImagePaths(
      db,
      "npc",
      vendors.map((v) => v.id),
    ),
    resources: withLocations(db, "resource", plants).map((plant) => {
      const yields = harvests.filter((h) => h.resource_id === plant.id);
      const products = new Map(yields.map((h) => [h.item_id, h.name]));
      return {
        ...plant,
        products: Array.from(products, ([id, name]) => ({
          id,
          name,
          yields: yields.filter((h) => h.item_id === id),
          recipes: recipes.filter((row) => row.item_id === id),
          quests: quests.filter((row) => row.item_id === id),
          vendors: vendors
            .filter((row) => row.item_id === id)
            .map((row) => ({
              id: row.id,
              name: row.name,
              gold: row.gold,
              access: vendorAccess(row, row),
            })),
        })),
      };
    }),
  };
}) satisfies PageServerLoad;
