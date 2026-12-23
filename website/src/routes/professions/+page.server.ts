import { getDb } from "#lib/db.server.ts";
import { readProfessions } from "#lib/queries/professions.ts";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export const load: PageServerLoad = async () => ({
  professions: await readProfessions(acquisitionQuery(getDb())),
});
