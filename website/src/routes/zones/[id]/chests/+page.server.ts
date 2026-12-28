import { loadZoneDetail } from "#lib/server/zones/zone-detail.server.ts";
import { zonesWithView } from "#lib/zones/views.server.ts";
import type { EntryGenerator, PageServerLoad } from "./$types";

export const entries: EntryGenerator = () => zonesWithView("chests");

export const load: PageServerLoad = async ({ params }) => {
  const { chests, gatherResources } = await loadZoneDetail(params.id);
  return { chests, resources: gatherResources };
};
