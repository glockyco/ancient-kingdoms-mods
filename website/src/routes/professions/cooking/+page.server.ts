import { readProfession } from "#lib/queries/professions.ts";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import { getDb } from "#lib/db.server.ts";
import type { PageServerLoad } from "./$types";
import { readRecipeBook } from "#lib/server/recipe-book.ts";

export const prerender = true;

export const load: PageServerLoad = async () => {
  const db = getDb();

  const profession = await readProfession(acquisitionQuery(db), "cooking");
  const book = await readRecipeBook(db, "cooking");
  const locations = db
    .prepare(
      `SELECT DISTINCT s.id, s.zone_id, s.zone_name, s.sub_zone_name
      FROM crafting_stations s JOIN acquisition_providers_crafting_stations p ON p.crafting_station_id=s.id
      JOIN acquisition_recipe_details d ON d.id=p.method_id WHERE d.display_kind='cooking'
      ORDER BY s.zone_name, s.sub_zone_name`,
    )
    .all() as {
    id: string;
    zone_id: string;
    zone_name: string;
    sub_zone_name: string | null;
  }[];
  return { profession, book, locations };
};
