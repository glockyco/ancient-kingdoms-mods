import type { PageServerLoad } from "./$types";
import {
  getRegionalCookingDishes,
  getRegionalEventRegions,
  getRegionalEventSettings,
  getRegionalHuntTargets,
  getRegionalInvasions,
  getRegionalInvasionAttackers,
} from "#lib/queries/regional-events.server.ts";
import { getDb } from "#lib/db.server.ts";
import {
  getEntityImagePaths,
  getItemLinkData,
} from "#lib/server/entity-image-paths.ts";

export const prerender = true;

export const load = (() => {
  const db = getDb();
  const attackers = getRegionalInvasionAttackers();
  const regions = getRegionalEventRegions();
  const dishes = getRegionalCookingDishes();
  return {
    settings: getRegionalEventSettings(),
    invasions: getRegionalInvasions().map((invasion) => {
      const cookingRegion = regions.find(
        (region) => region.cooking_city === invasion.city,
      );
      return {
        ...invasion,
        attackers: attackers.filter(
          (attacker) => attacker.invasion_id === invasion.id,
        ),
        cookingDishes: cookingRegion
          ? dishes.filter(
              (dish) => dish.region_zone_id === cookingRegion.zone_id,
            )
          : [],
      };
    }),
    regions,
    huntTargets: getRegionalHuntTargets(),
    attackerImagePaths: getEntityImagePaths(
      db,
      "monster",
      attackers.map(({ monster_id }) => monster_id),
    ),
    dishLinks: getItemLinkData(
      db,
      dishes.map(({ item_id }) => item_id),
    ),
  };
}) satisfies PageServerLoad;
