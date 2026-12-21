import { chestTitle } from "#lib/server/placement-title.ts";
import { getDb, queryOne } from "#lib/db.server.ts";
import { error } from "@sveltejs/kit";
import {
  getChestById,
  getChestDrops,
  getChestSupplies,
} from "#lib/queries/gather-items.server.ts";
import { buildObtainabilityTree } from "#lib/server/obtainability.ts";
import type { PageServerLoad, EntryGenerator } from "./$types";
import type { ObtainabilityNode } from "#lib/types/recipes.ts";
import { chestDescription } from "#lib/server/meta-description.ts";
import { chestRewardChance } from "#lib/utils/chest-reward.ts";
import { getItemLinkData } from "#lib/server/entity-image-paths.ts";

export const prerender = true;

export const entries: EntryGenerator = () => {
  const db = getDb();
  const chests = db.prepare("SELECT id FROM chests").all() as { id: string }[];
  return chests.map((c) => ({ id: c.id }));
};

export const load: PageServerLoad = async ({ params }) => {
  const chest = await getChestById(params.id);

  if (!chest) {
    throw error(404, "Chest not found");
  }

  const db = getDb();

  // Get chest drops
  const drops = await getChestDrops(params.id);

  // Build obtainability tree for key if one is required
  let keyObtainabilityTree: ObtainabilityNode | null = null;
  if (chest.key_required_id) {
    const visited = new Set<string>();
    keyObtainabilityTree = await buildObtainabilityTree(
      db,
      chest.key_required_id,
      1,
      0,
      visited,
      true,
    );
  }

  const description = chestDescription({
    zone_name: chest.zone_name,
    key_required_name: chest.key_required_name,
    gold_min: chest.gold_min,
    gold_max: chest.gold_max,
    item_reward_name: chest.item_reward_name,
    respawn_time: chest.respawn_time,
    chest_reward_probability: chestRewardChance(chest),
    decrease_faction: queryOne<{ decrease_faction: string }>(
      "SELECT decrease_faction FROM chests WHERE id = ?",
      [params.id],
    )?.decrease_faction,
    reputation_loss: 200,
  });

  return {
    title: chestTitle(db, chest),
    chest,
    drops,
    itemLinks: getItemLinkData(db, [
      ...(chest.key_required_id ? [chest.key_required_id] : []),
      ...(chest.item_reward_id ? [chest.item_reward_id] : []),
      ...drops.map((drop) => drop.item_id),
    ]),
    supplies: getChestSupplies(params.id),
    keyObtainabilityTree,
    description,
  };
};
