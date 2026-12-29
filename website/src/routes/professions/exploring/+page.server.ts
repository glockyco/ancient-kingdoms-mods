import type { Stored } from "#lib/types/stored.ts";
import { readProfession, type Profession } from "#lib/queries/professions.ts";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import { getDb } from "#lib/db.server.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

interface ExploringArea {
  id: string;
  name: string;
  zone_id: string;
  zone_name: string;
  is_dungeon: boolean;
  level_min: number | null;
  level_max: number | null;
  discovery_exp: number;
  bounds_min_x: number | null;
  bounds_max_x: number | null;
  bounds_min_y: number | null;
  bounds_max_y: number | null;
}

interface ExploringPageData {
  profession: Profession;
  areas: ExploringArea[];
}

export const load: PageServerLoad = async (): Promise<ExploringPageData> => {
  const db = getDb();

  const profession = await readProfession(acquisitionQuery(db), "exploring");

  const areas = (
    db
      .prepare(
        `
    SELECT
      zt.id,
      zt.name,
      z.id as zone_id,
      z.name as zone_name,
      z.is_dungeon,
      COALESCE(
        (SELECT MIN(ms.level) FROM monster_spawns ms
         JOIN monsters m ON m.id = ms.monster_id
         WHERE ms.zone_id = z.id AND ms.level > 0
           AND m.type_name != 'Critter'),
        (SELECT MIN(ms.level) FROM monster_spawns ms
         JOIN monsters m ON m.id = ms.monster_id
         WHERE ms.zone_id = z.id AND ms.level > 0)
      ) as level_min,
      COALESCE(
        (SELECT MAX(ms.level) FROM monster_spawns ms
         JOIN monsters m ON m.id = ms.monster_id
         WHERE ms.zone_id = z.id
           AND m.type_name != 'Critter'),
        (SELECT MAX(ms.level) FROM monster_spawns ms
         JOIN monsters m ON m.id = ms.monster_id
         WHERE ms.zone_id = z.id)
      ) as level_max,
zt.bounds_min_x,zt.bounds_max_x,zt.bounds_min_y,zt.bounds_max_y,zt.discovery_exp
    FROM zone_triggers zt
    JOIN zones z ON zt.zone_id = z.zone_id
    ORDER BY z.name, zt.name
  `,
      )
      .all() as Stored<ExploringArea>[]
  ).map((row) => ({ ...row, is_dungeon: Boolean(row.is_dungeon) }));

  if (areas.length !== profession.tracking_denominator)
    throw new Error(
      "Exploring area count differs from the tracking denominator",
    );
  return { profession, areas };
};
