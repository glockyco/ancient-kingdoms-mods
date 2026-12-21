import { withLocations } from "#lib/server/list-locations.ts";
import { getDb } from "#lib/db.server.ts";
import { createListPagination } from "#lib/server/list-pagination.ts";
import { getEntityImagePaths } from "#lib/server/entity-image-paths.ts";
import type { PageServerLoad } from "./$types";
import { readAltars } from "#lib/queries/altars.ts";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
export const prerender = true;
async function loadData() {
  const db = getDb();
  const altars = await readAltars(acquisitionQuery(db));
  return {
    altars: withLocations(db, "altar", altars),
    monsterImagePaths: getEntityImagePaths(
      db,
      "monster",
      altars.flatMap(({ bossIds }) => (bossIds.length === 1 ? bossIds : [])),
    ),
  };
}

export const _pagination = createListPagination(
  "/altars",
  20,
  loadData,
  (data) => data.altars.length,
);
export const load = _pagination.load satisfies PageServerLoad;
