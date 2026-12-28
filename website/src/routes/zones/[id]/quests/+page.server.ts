import { loadZoneDetail } from "#lib/server/zones/zone-detail.server.ts";
import { zonesWithView } from "#lib/zones/views.server.ts";
import type { EntryGenerator, PageServerLoad } from "./$types";

export const entries: EntryGenerator = () => zonesWithView("quests");

export const load: PageServerLoad = async ({ params }) => {
  const { offers, npcs, playerClasses } = await loadZoneDetail(params.id);
  const givers = new Map(npcs.map((npc) => [npc.id, npc]));
  return {
    playerClasses,
    offers: offers.flatMap((offer) => {
      const npc = givers.get(offer.npc_id);
      return npc
        ? [
            {
              ...offer,
              npc_name: npc.name,
              npc_image: npc.visual_public_path,
              season: npc.season,
            },
          ]
        : [];
    }),
  };
};
