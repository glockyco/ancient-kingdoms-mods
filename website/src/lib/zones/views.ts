import type { ZoneDetailData } from "#lib/types/zones.ts";

export type ZoneViewId = "loot" | "monsters" | "quests" | "npcs" | "chests";

export interface ZoneView {
  /** Null for the overview, which is the zone's own page. */
  readonly id: ZoneViewId | null;
  readonly label: string;
}

/** Whether a monster is ordinary, so the overview doesn't already show it. */
export const isOrdinary = (monster: {
  is_boss: boolean;
  is_elite: boolean;
}): boolean => !monster.is_boss && !monster.is_elite;

/** The views of a zone that have something to show, in the order of the links. */
export function zoneViews(
  zone: ZoneDetailData,
  hasLoot: boolean,
): readonly ZoneView[] {
  const views: (ZoneView & { shown: boolean })[] = [
    { id: null, label: "Overview", shown: true },
    { id: "loot", label: "Loot", shown: hasLoot },
    {
      id: "monsters",
      label: "Monsters",
      shown: zone.monsters.some(isOrdinary),
    },
    { id: "quests", label: "Quests", shown: zone.offers.length > 0 },
    {
      id: "npcs",
      label: zone.stations.length ? "NPCs and Crafting" : "NPCs",
      shown: zone.npcs.length > 0 || zone.stations.length > 0,
    },
    {
      id: "chests",
      label: zone.gatherResources.length ? "Chests and Resources" : "Chests",
      shown: zone.chests.length > 0 || zone.gatherResources.length > 0,
    },
  ];
  return views
    .filter((view) => view.shown)
    .map(({ id, label }) => ({ id, label }));
}
