import { getDb } from "#lib/db.server.ts";
import { loadZoneDetail } from "#lib/server/zones/zone-detail.server.ts";
import type { EntryGenerator, PageServerLoad } from "./$types";

export const entries: EntryGenerator = () =>
  getDb().prepare("SELECT id FROM zones").all() as { id: string }[];

export const load: PageServerLoad = async ({ params }) => {
  const detail = await loadZoneDetail(params.id);
  return {
    description: detail.description,
    lore: detail.zone.description,
    bosses: detail.monsters.filter((monster) => monster.is_boss),
    elites: detail.monsters.filter(
      (monster) => monster.is_elite && !monster.is_boss,
    ),
    traps: detail.traps,
    altars: detail.altars,
    trial: detail.trial,
    hazards: detail.hazards,
    gates: detail.gates,
    renewalSage: detail.renewalSage,
    hasRegionalEvents: detail.eventRegion !== null,
    market: detail.market,
    chambers: detail.chambers,
  };
};
