import type { PageServerLoad } from "./$types";
import { getDb } from "#lib/db.server.ts";
import { loadMilldennMarket } from "#lib/server/milldenn-market.ts";

export const prerender = true;

export const load: PageServerLoad = () => loadMilldennMarket(getDb());
