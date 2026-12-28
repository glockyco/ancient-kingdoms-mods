import { loadZoneDetail } from "#lib/server/zones/zone-detail.server.ts";
import { zonesWithView } from "#lib/zones/views.server.ts";
import type { EntryGenerator, PageServerLoad } from "./$types";

export const entries: EntryGenerator = () => zonesWithView("npcs");

export const load: PageServerLoad = async ({ params }) => {
  const { npcs, stations } = await loadZoneDetail(params.id);
  return { npcs, stations };
};
