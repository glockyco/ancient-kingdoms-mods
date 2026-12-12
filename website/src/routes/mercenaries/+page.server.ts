import { getMercenaryLinks } from "#lib/queries/mercenaries.server.ts";
import {
  getMercenaryRecruiters,
  getMercenarySummaries,
} from "#lib/queries/pets.server.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export const load: PageServerLoad = () => ({
  mercenaries: getMercenarySummaries(),
  links: getMercenaryLinks(),
  recruiters: getMercenaryRecruiters(),
});
