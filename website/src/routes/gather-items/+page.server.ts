import { withLocations } from "#lib/server/list-locations.ts";
import { getDb } from "#lib/db.server.ts";
import { getItemLinkData } from "#lib/server/entity-image-paths.ts";
import { createListPagination } from "#lib/server/list-pagination.ts";
import {
  getGatherItems,
  getResourceZones,
  getAllResourceDrops,
} from "#lib/queries/gather-items.server.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

const loadData = async () => {
  const gatherItems = await getGatherItems();
  const resources = gatherItems.filter((item) => item.type !== "Chest");
  const resourceZones = getResourceZones();
  const resourceDrops = getAllResourceDrops();
  const itemLinks = getItemLinkData(
    getDb(),
    resources.flatMap((resource) =>
      resource.item_reward_id && resource.item_reward_name
        ? [resource.item_reward_id]
        : [],
    ),
  );
  return {
    resources: withLocations(getDb(), "resource", resources),
    resourceZones,
    resourceDrops,
    itemLinks,
  };
};

export const _pagination = createListPagination(
  "/gather-items",
  20,
  loadData,
  (data) => data.resources.length,
);
export const load = _pagination.load satisfies PageServerLoad;
