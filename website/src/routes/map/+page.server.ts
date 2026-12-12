import {
  loadAllMapEntitiesServer,
  loadZoneListServer,
} from "#lib/queries/map.server.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export const load: PageServerLoad = async () => {
  const entityData = await loadAllMapEntitiesServer();
  const zoneList = loadZoneListServer();
  return { entityData, zoneList };
};
