import { getSummonIds } from "#lib/queries/pets.server.ts";
import { loadSummonPage } from "#lib/server/pet-page.ts";
import { getPetHealthPassives } from "#lib/queries/pet-passives.server.ts";
import type { PageServerLoad, EntryGenerator } from "./$types";

export const prerender = true;

export const entries: EntryGenerator = () => {
  return getSummonIds().map((id) => ({ id }));
};

export const load: PageServerLoad = ({ params }) => {
  const data = loadSummonPage(params.id);
  return {
    ...data,
    pet: { ...data.pet, healthPassives: getPetHealthPassives(params.id) },
  };
};
