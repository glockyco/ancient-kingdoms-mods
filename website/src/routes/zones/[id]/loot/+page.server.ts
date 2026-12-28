import { loadZoneDetail } from "#lib/server/zones/zone-detail.server.ts";
import { zoneLoot, zonesWithView } from "#lib/zones/views.server.ts";
import type { EntryGenerator, PageServerLoad } from "./$types";

export const entries: EntryGenerator = () => zonesWithView("loot");

export const load: PageServerLoad = async ({ params }) => {
  const { fatecharm } = await loadZoneDetail(params.id);
  return { fatecharm, loot: await zoneLoot(params.id) };
};
