import { loadZoneDetail } from "#lib/server/zones/zone-detail.server.ts";
import { viewsOf } from "#lib/zones/views.server.ts";
import type { LayoutServerLoad } from "./$types";

export const prerender = true;

export const load: LayoutServerLoad = async ({ params }) => {
  const { zone, picture } = await loadZoneDetail(params.id);
  return {
    zone: {
      id: zone.id,
      name: zone.name,
      is_dungeon: Boolean(zone.is_dungeon),
      level_min: zone.level_min,
      level_max: zone.level_max,
      has_map_bounds: Boolean(zone.has_map_bounds),
    },
    picture,
    views: await viewsOf(params.id),
  };
};
