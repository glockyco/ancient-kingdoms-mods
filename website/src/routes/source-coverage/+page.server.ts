import { getDb } from "#lib/db.server.ts";
import { publishedGaps } from "#lib/server/source-coverage.ts";
import type { PageServerLoad } from "./$types";
export const prerender = true;
export const load: PageServerLoad = async () => ({
  gaps: await publishedGaps(getDb()),
});
