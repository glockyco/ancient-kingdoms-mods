import { expect, test } from "vitest";
import { load as loadZones } from "./+page.server";
import { loadZoneDetail } from "#lib/server/zones/zone-detail.server.ts";
import type { ZonesPageData } from "#lib/types/zones.ts";

test("zone totals count the bosses and elites each zone page lists, including altar and placeholder spawns", async () => {
  const { zones } = (await loadZones({} as never)) as ZonesPageData;
  for (const zone of zones) {
    const { monsters } = await loadZoneDetail(zone.id);
    expect(
      { id: zone.id, bosses: zone.boss_count, elites: zone.elite_count },
      zone.name,
    ).toEqual({
      id: zone.id,
      bosses: monsters.filter((monster) => monster.is_boss).length,
      elites: monsters.filter((monster) => monster.is_elite && !monster.is_boss)
        .length,
    });
  }
});
