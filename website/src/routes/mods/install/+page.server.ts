import { melonLoaderZip } from "$lib/server/mod-manifest";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = () => ({
  melonLoaderZip: melonLoaderZip(),
});
