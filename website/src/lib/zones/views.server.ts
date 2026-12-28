import { getDb } from "#lib/db.server.ts";
import { loadZoneDetail } from "#lib/server/zones/zone-detail.server.ts";
import { loadZoneLoot } from "#lib/server/zones/zone-loot.server.ts";
import type { ZoneBossLoot } from "#lib/types/zones.ts";
import { zoneViews, type ZoneViewId } from "./views.ts";

const loot = new Map<string, Promise<ZoneBossLoot[]>>();

/** The loot of a zone's bosses, then its elites. Kept, because every view asks whether there is any. */
export function zoneLoot(id: string): Promise<ZoneBossLoot[]> {
  let rows = loot.get(id);
  if (!rows) {
    rows = loadZoneDetail(id).then(({ monsters }) =>
      loadZoneLoot(getDb(), [
        ...monsters.filter((monster) => monster.is_boss),
        ...monsters.filter((monster) => monster.is_elite && !monster.is_boss),
      ]),
    );
    loot.set(id, rows);
  }
  return rows;
}

export async function viewsOf(id: string) {
  return zoneViews(await loadZoneDetail(id), (await zoneLoot(id)).length > 0);
}

/** The zones that have a view, for prerendering. */
export async function zonesWithView(view: ZoneViewId) {
  const zones = getDb().prepare("SELECT id FROM zones").all() as {
    id: string;
  }[];
  const found: { id: string }[] = [];
  for (const { id } of zones)
    if ((await viewsOf(id)).some((entry) => entry.id === view))
      found.push({ id });
  return found;
}
