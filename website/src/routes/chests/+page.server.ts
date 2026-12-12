import { getDb } from "#lib/db.server.ts";
import { getItemLinkData } from "#lib/server/entity-image-paths.ts";
import { createListPagination } from "#lib/server/list-pagination.ts";
import {
  getChestsList,
  getAllChestDrops,
} from "#lib/queries/gather-items.server.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

const loadData = async () => {
  const chests = await getChestsList();
  const chestDrops = getAllChestDrops();
  const itemLinks = getItemLinkData(
    getDb(),
    chests.flatMap((chest) => [
      ...(chest.tool_or_key_id && chest.tool_or_key_name
        ? [chest.tool_or_key_id]
        : []),
      ...(chest.item_reward_id && chest.item_reward_name
        ? [chest.item_reward_id]
        : []),
    ]),
  );
  return { chests, chestDrops, itemLinks };
};

export const _pagination = createListPagination(
  "/chests",
  20,
  loadData,
  (data) => data.chests.length,
);
export const load = _pagination.load satisfies PageServerLoad;
