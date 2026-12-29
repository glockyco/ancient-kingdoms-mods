/**
 * Shared source type configuration for item source display across the site.
 *
 * Maps source type identifiers to their display properties (topic, label, link prefix).
 * Used by ObtainabilityTree, class detail page source cells, and any future source displays.
 */
import type { Topic } from "#lib/icons/topics.ts";
import { SEASONAL_EVENTS_HREF } from "#lib/data/seasonal-events.ts";

export interface SourceTypeConfig {
  topic: Topic;
  label: string;
  linkPrefix: string;
}

/**
 * All item source types with their display configuration.
 *
 * Includes both granular types (alchemy/crafting) for batch queries
 * and combined types (recipe/special) for ObtainabilityTree compatibility.
 */
export type ItemSourceType =
  | "drop"
  | "vendor"
  | "market"
  | "quest"
  | "altar"
  | "recipe"
  | "alchemy"
  | "crafting"
  | "scribing"
  | "gather"
  | "chest"
  | "pack"
  | "random"
  | "merge"
  | "augment_upgrade"
  | "treasure_map"
  | "fishing"
  | "starter"
  | "seasonal"
  | "special";

export const SOURCE_TYPE_CONFIG: Record<ItemSourceType, SourceTypeConfig> = {
  drop: {
    topic: "monster",
    label: "Drop",
    linkPrefix: "/monsters/",
  },
  vendor: {
    topic: "shop",
    label: "Vendor",
    linkPrefix: "/npcs/",
  },
  market: {
    topic: "shop",
    label: "Market",
    linkPrefix: "/mechanics/",
  },
  quest: {
    topic: "quest",
    label: "Quest",
    linkPrefix: "/quests/",
  },
  altar: {
    topic: "altar",
    label: "Altar",
    linkPrefix: "/altars/",
  },
  recipe: {
    topic: "craft",
    label: "Recipe",
    linkPrefix: "/recipes/",
  },
  alchemy: {
    topic: "alchemy",
    label: "Alchemy",
    linkPrefix: "/recipes/",
  },
  crafting: {
    topic: "craft",
    label: "Crafting",
    linkPrefix: "/recipes/",
  },
  scribing: {
    topic: "scribing",
    label: "Scribing",
    linkPrefix: "/recipes/",
  },
  gather: {
    topic: "gathering",
    label: "Gather",
    linkPrefix: "/gather-items/",
  },
  chest: {
    topic: "chest",
    label: "Chest",
    linkPrefix: "/chests/",
  },
  pack: {
    topic: "pack",
    label: "Pack",
    linkPrefix: "/items/",
  },
  random: {
    topic: "chance",
    label: "Random",
    linkPrefix: "/items/",
  },
  merge: {
    topic: "merge",
    label: "Merge",
    linkPrefix: "/items/",
  },
  augment_upgrade: {
    topic: "upgrade",
    label: "Augment Upgrade",
    linkPrefix: "/items/",
  },
  treasure_map: {
    topic: "treasure",
    label: "Treasure",
    linkPrefix: "/items/",
  },
  fishing: {
    topic: "fishing",
    label: "Fishing",
    linkPrefix: "/professions/",
  },
  starter: {
    topic: "inventory",
    label: "Starter",
    linkPrefix: "/items/",
  },
  special: {
    topic: "service",
    label: "Service",
    linkPrefix: "/npcs/",
  },
  // A seasonal source's id is its season's anchor on the Seasonal Events page.
  seasonal: {
    topic: "event",
    label: "Seasonal Shop",
    linkPrefix: `${SEASONAL_EVENTS_HREF}#`,
  },
};
