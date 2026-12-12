import { getMercenaryIds } from "#lib/queries/pets.server.ts";
import { loadMercenaryPage } from "#lib/server/pet-page.ts";
import type { PageServerLoad, EntryGenerator } from "./$types";

export const prerender = true;

export const entries: EntryGenerator = () => {
  return getMercenaryIds().map((id) => ({ id }));
};

export const load: PageServerLoad = ({ params }) =>
  loadMercenaryPage(params.id);
