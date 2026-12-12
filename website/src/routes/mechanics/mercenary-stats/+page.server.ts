import type { PageServerLoad } from "./$types";
import {
  getMercenaryCurves,
  getMercenaryLinks,
  getTaverns,
  type Tavern,
} from "#lib/queries/mercenaries.server.ts";
import type { MercenaryLink } from "#lib/types/pets.ts";
import type { Curves } from "#lib/utils/merc-stats.ts";

export const prerender = true;

export interface MercStatsData {
  curves: Curves;
  taverns: Tavern[];
  links: MercenaryLink[];
}

export const load: PageServerLoad = (): MercStatsData => ({
  curves: getMercenaryCurves(),
  taverns: getTaverns(),
  links: getMercenaryLinks(),
});
