import { melonLoaderZip } from "#lib/server/mod-manifest.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = () => ({
  melonLoaderZip: melonLoaderZip(),
});
