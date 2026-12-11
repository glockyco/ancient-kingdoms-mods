import type { PageServerLoad } from "./$types";
import { getDb } from "$lib/db.server";
import { loadMilldennMarket } from "$lib/server/milldenn-market";

export const prerender = true;

export const load: PageServerLoad = () => loadMilldennMarket(getDb());
