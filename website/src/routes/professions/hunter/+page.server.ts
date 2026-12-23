import { readProfession } from "#lib/queries/professions.ts";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import { withLocations } from "#lib/server/list-locations.ts";
import { getDb } from "#lib/db.server.ts";
import { getEntityImagePaths } from "#lib/server/entity-image-paths.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

interface HunterMonster {
  id: string;
  name: string;
  level_min: number;
  level_max: number;
}

export const load = (async () => {
  const db = getDb();

  const profession = await readProfession(acquisitionQuery(db), "hunter");

  const monsters = db
    .prepare(
      `
    SELECT DISTINCT
      m.id,
      m.name,
      m.level_min,
      m.level_max
    FROM monsters m
    JOIN acquisition_kill_details context ON context.monster_id = m.id
    WHERE context.is_hunt = 1 AND m.is_dummy = 0
    ORDER BY m.level_min, m.name
  `,
    )
    .all() as HunterMonster[];

  const zones = db
    .prepare(
      `SELECT k.monster_id,z.id,z.name,min(s.level) AS low,max(s.level) AS high
 FROM acquisition_kill_details k JOIN acquisition_providers_monster_spawns p ON p.method_id=k.id
 JOIN monster_spawns s ON s.id=p.monster_spawn_id JOIN zones z ON z.id=s.zone_id
 WHERE k.is_hunt=1 GROUP BY k.monster_id,z.id ORDER BY low,z.name`,
    )
    .all() as {
    monster_id: string;
    id: string;
    name: string;
    low: number | null;
    high: number | null;
  }[];
  const monsterImagePaths = getEntityImagePaths(
    db,
    "monster",
    monsters.map((monster) => monster.id),
  );
  return {
    profession,
    monsters: withLocations(db, "monster", monsters).map((m) => ({
      ...m,
      zones: zones.filter((z) => z.monster_id === m.id),
    })),
    monsterImagePaths,
  };
}) satisfies PageServerLoad;
