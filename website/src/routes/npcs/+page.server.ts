import type { Stored } from "#lib/types/stored.ts";
import { withLocations } from "#lib/server/list-locations.ts";
import { getDb } from "#lib/db.server.ts";
import { createListPagination } from "#lib/server/list-pagination.ts";
import type { PageServerLoad } from "./$types";
import type {
  NpcsPageData,
  NpcListView,
  NpcZoneInfo,
  NpcRoles,
} from "#lib/types/npcs.ts";

export const prerender = true;

const loadData = (): NpcsPageData => {
  const db = getDb();

  const npcsRaw = db
    .prepare(
      `
    SELECT
      n.id,
      n.name,
      n.faction,
      n.race,
      n.is_notable,
      n.season,
      n.roles,
      va.public_path as visual_public_path
    FROM npcs n
    LEFT JOIN visual_assets va
      ON va.domain = 'npc'
     AND va.entity_id = n.id
     AND va.kind = 'primary'
    ORDER BY n.name
  `,
    )
    .all() as Array<{
    id: string;
    name: string;
    faction: string | null;
    race: string | null;
    is_notable: number;
    roles: string;
    season: NpcListView["season"];
    visual_public_path: string | null;
  }>;

  const npcs: NpcListView[] = npcsRaw.map((npc) => ({
    id: npc.id,
    name: npc.name,
    faction: npc.faction,
    race: npc.race,
    is_notable: Boolean(npc.is_notable),
    season: npc.season,
    roles: JSON.parse(npc.roles) as NpcRoles,
    visual_public_path: npc.visual_public_path,
  }));

  const npcZones = (
    db
      .prepare(
        `
    SELECT DISTINCT
      ns.npc_id,
      z.id as zone_id,
      z.name as zone_name,
      z.is_dungeon
    FROM npc_spawns ns
    JOIN zones z ON z.id = ns.zone_id
    ORDER BY z.name
  `,
      )
      .all() as Stored<NpcZoneInfo>[]
  ).map((row) => ({ ...row, is_dungeon: Boolean(row.is_dungeon) }));

  return {
    npcs: withLocations(db, "npc", npcs),
    npcZones,
  };
};

export const _pagination = createListPagination(
  "/npcs",
  20,
  loadData,
  (data) => data.npcs.length,
);
export const load = _pagination.load satisfies PageServerLoad;
