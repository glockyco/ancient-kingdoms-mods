import { browserAcquisitionQuery } from "#lib/acquisition/browser.ts";
import { queryAcquisitionRows } from "#lib/acquisition/queries.ts";
import { assembleAcquisitionModel } from "#lib/acquisition/assemble.ts";
import {
  projectDirectGeometry,
  projectDefinitionInspection,
  projectItemUsages,
} from "#lib/acquisition/projections.ts";
import type {
  AcquisitionRequest,
  AcquisitionModel,
  DirectLocation,
} from "#lib/acquisition/types.ts";

export const MAP_PROVIDER_CATEGORY = {
  monster_spawns: "monster",
  npcs: "npc",
  altars: "altar",
  resource_spawns: "resource",
  chests: "chest",
  crafting_stations: "crafting",
  alchemy_tables: "crafting",
  scribing_tables: "crafting",
  items: "item",
  classes: null,
  chambers: null,
  treasure_locations: "treasure",
  market_stalls: "market_stall",
  portals: "portal",
} as const;

export async function loadBrowserAcquisition(
  request: AcquisitionRequest,
): Promise<AcquisitionModel> {
  return assembleAcquisitionModel(
    await queryAcquisitionRows(browserAcquisitionQuery, request),
  );
}

/** Award, offer and use locations stay distinct, but all can be selected on the map. */
export function itemMapLocations(
  model: AcquisitionModel,
  itemId: string,
): readonly DirectLocation[] {
  const locations = [
    ...projectDirectGeometry(model, itemId),
    ...projectDefinitionInspection(model, itemId).offerLocations,
    ...projectItemUsages(model, itemId).flatMap((use) => use.useLocations),
  ];
  const seen = new Set<string>();
  return locations.filter((location) => {
    if (location.geometryVisibility !== "visible" || !location.position)
      return false;
    const key = `${location.purpose}:${location.provider.kind}:${location.provider.id}:${location.position.x}:${location.position.y}:${location.position.z}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
