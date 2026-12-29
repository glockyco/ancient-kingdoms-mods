import type { Stored } from "#lib/types/stored.ts";
import { withLocations } from "#lib/server/list-locations.ts";
import { getDb } from "#lib/db.server.ts";
import { CREATURE_STATS } from "#lib/queries/monster-creatures.ts";
import { createListPagination } from "#lib/server/list-pagination.ts";
import type { PageServerLoad } from "./$types";
import type {
  MonstersPageData,
  MonsterListView,
  MonsterZoneInfo,
} from "#lib/types/monsters.ts";

export const prerender = true;

const loadData = (): MonstersPageData => {
  const db = getDb();

  const monsters = (
    db
      .prepare(
        `
    SELECT
      m.id,
      m.name,
      m.season,
      va.public_path as visual_public_path,
      m.level_min,
      m.level_max,
      ${CREATURE_STATS.map((stat) => `stats.${stat}_min, stats.${stat}_max`).join(", ")},
      m.is_boss,
      m.is_fabled,
      m.is_elite,
      m.is_hunt,
      respawn.time_min AS respawn_time_min,
      respawn.time_max AS respawn_time_max,
      respawn.probability_min AS respawn_probability_min,
      respawn.probability_max AS respawn_probability_max,
      m.spawn_time_start,
      m.spawn_time_end,
      CASE
        WHEN EXISTS (SELECT 1 FROM summon_triggers st JOIN monster_spawns target ON target.id = st.summoned_monster_spawn_id WHERE target.monster_id = m.id) THEN 'summon'
        WHEN EXISTS (SELECT 1 FROM acquisition_kill_details k WHERE k.monster_id = m.id AND k.altar_id IS NOT NULL) THEN 'altar'
        WHEN EXISTS (SELECT 1 FROM acquisition_kill_details k WHERE k.monster_id = m.id AND k.event_kind = 'placeholder') THEN 'placeholder'
        ELSE NULL
      END AS special_spawn_type
    FROM monsters m
    JOIN monster_ranges stats ON stats.monster_id = m.id
    LEFT JOIN (
      SELECT monster_id,
        MIN(respawn_time) AS time_min, MAX(respawn_time) AS time_max,
        MIN(respawn_probability) AS probability_min,
        MAX(respawn_probability) AS probability_max
      FROM monster_creatures WHERE source = 'spawn' GROUP BY monster_id
    ) respawn ON respawn.monster_id = m.id AND m.does_respawn = 1
    LEFT JOIN visual_assets va
      ON va.domain = 'monster'
     AND va.entity_id = m.id
     AND va.kind = 'primary'
    ORDER BY m.level_min DESC, m.name ASC
  `,
      )
      .all() as Stored<MonsterListView>[]
  ).map((row) => ({
    ...row,
    is_boss: Boolean(row.is_boss),
    is_fabled: Boolean(row.is_fabled),
    is_elite: Boolean(row.is_elite),
    is_hunt: Boolean(row.is_hunt),
  }));

  const monsterZones = (
    db
      .prepare(
        `
    SELECT DISTINCT k.monster_id, z.id AS zone_id, z.name AS zone_name, z.is_dungeon
    FROM acquisition_kill_details k
    LEFT JOIN acquisition_providers_monster_spawns p ON p.method_id = k.id
    LEFT JOIN monster_spawns ms ON ms.id = p.monster_spawn_id
    LEFT JOIN altars a ON a.id = k.altar_id
    JOIN zones z ON z.id = COALESCE(ms.zone_id, a.zone_id)
    ORDER BY z.name
  `,
      )
      .all() as Stored<MonsterZoneInfo>[]
  ).map((row) => ({ ...row, is_dungeon: Boolean(row.is_dungeon) }));

  return {
    monsters: withLocations(db, "monster", monsters),
    monsterZones,
  };
};

export const _pagination = createListPagination(
  "/monsters",
  20,
  loadData,
  (data) => data.monsters.length,
);
export const load = _pagination.load satisfies PageServerLoad;
