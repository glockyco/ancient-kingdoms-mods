import type { GatheringResource } from "#lib/types/gather-items.ts";

const destinations = [
  ["is_plant", "herbalism", "Herbalism"],
  ["is_mineral", "mining", "Mining"],
  ["is_radiant_spark", "radiant_seeker", "Radiant Seeker"],
  ["is_fishing_spot", "fishing", "Fishing"],
] as const;

export function resourceProfessions(
  resource: Pick<GatheringResource, (typeof destinations)[number][0]>,
) {
  return destinations
    .filter(([flag]) => resource[flag])
    .map(([, id, name]) => ({ id, name }));
}
