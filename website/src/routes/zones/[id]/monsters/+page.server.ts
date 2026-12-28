import { loadZoneDetail } from "#lib/server/zones/zone-detail.server.ts";
import { zonesWithView } from "#lib/zones/views.server.ts";
import { isOrdinary } from "#lib/zones/views.ts";
import type { EntryGenerator, PageServerLoad } from "./$types";

export const entries: EntryGenerator = () => zonesWithView("monsters");

export const load: PageServerLoad = async ({ params }) => {
  const { monsters } = await loadZoneDetail(params.id);
  return { monsters: monsters.filter(isOrdinary) };
};
