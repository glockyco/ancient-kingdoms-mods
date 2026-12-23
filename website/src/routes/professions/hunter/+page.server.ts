import { readProfession, type Profession } from "#lib/queries/professions.ts";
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

interface HunterPageData {
  profession: Profession;
  monsters: (HunterMonster & { hasMap: boolean })[];
  monsterImagePaths: Record<string, string | null>;
}

export const load: PageServerLoad = async (): Promise<HunterPageData> => {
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

  const monsterImagePaths = getEntityImagePaths(
    db,
    "monster",
    monsters.map((monster) => monster.id),
  );
  return {
    profession,
    monsters: withLocations(db, "monster", monsters),
    monsterImagePaths,
  };
};
