import { statName } from "#lib/stats.ts";

/**
 * Player class configuration for display throughout the site.
 */

export interface ClassConfig {
  /** Short abbreviation (3 chars) */
  abbrev: string;
  /** Background color for pills */
  color: string;
  /** Foreground paired with the pill background in both themes. */
  pillText: "black" | "white";
  /** Full display name */
  name: string;
}

/**
 * Canonical class name type (lowercase, as stored in database)
 */
export type ClassName =
  | "warrior"
  | "cleric"
  | "ranger"
  | "rogue"
  | "wizard"
  | "druid"
  | "bard"
  | "necromancer"
  | "paladin";

/**
 * Configuration for each player class.
 * Uses exhaustive Record type to ensure compile-time type safety.
 * TypeScript will error if any class is missing from the config.
 */
export const CLASS_CONFIG: Record<ClassName, ClassConfig> = {
  warrior: {
    abbrev: "WAR",
    color: "#702a21",
    pillText: "white",
    name: "Warrior",
  },
  ranger: {
    abbrev: "RNG",
    color: "#7a3a16",
    pillText: "white",
    name: "Ranger",
  },
  cleric: {
    abbrev: "CLR",
    color: "#b8993a",
    pillText: "black",
    name: "Cleric",
  },
  rogue: { abbrev: "ROG", color: "#74498c", pillText: "white", name: "Rogue" },
  wizard: {
    abbrev: "WIZ",
    color: "#2a5073",
    pillText: "white",
    name: "Wizard",
  },
  druid: { abbrev: "DRU", color: "#4a8f58", pillText: "black", name: "Druid" },
  bard: { abbrev: "BRD", color: "#8f4a6f", pillText: "white", name: "Bard" },
  // Site-chosen teal keeps the Necromancer pill distinct with readable white text.
  necromancer: {
    abbrev: "NEC",
    color: "#2f6b6b",
    pillText: "white",
    name: "Necromancer",
  },
  // The game's Paladin color is too close to the Cleric's gold, so the site uses a pale steel.
  paladin: {
    abbrev: "PAL",
    color: "#b4c3d6",
    pillText: "black",
    name: "Paladin",
  },
};

/** Default config for unknown classes */
export const DEFAULT_CLASS_CONFIG: ClassConfig = {
  abbrev: "???",
  color: "#6b6b6b",
  pillText: "white",
  name: "Unknown",
};

/**
 * Get class configuration by ID.
 */
export function getClassConfig(classId: string): ClassConfig {
  return (
    CLASS_CONFIG[classId.toLowerCase() as ClassName] ?? DEFAULT_CLASS_CONFIG
  );
}

/**
 * All class IDs in display order.
 */
export const ALL_CLASS_IDS = [
  "warrior",
  "ranger",
  "cleric",
  "rogue",
  "wizard",
  "druid",
  "bard",
  "necromancer",
  "paladin",
] as const;

/** Marks a class requirement on a class the character creator does not offer yet. */
export const UNOFFERED_CLASS_PREFIX = "unoffered:";

/**
 * Format class name for display (capitalizes first letter).
 */
export function formatClassName(classId: string): string {
  if (classId.startsWith(UNOFFERED_CLASS_PREFIX))
    return `${classId.slice(UNOFFERED_CLASS_PREFIX.length)} (not playable yet)`;
  const config = CLASS_CONFIG[classId.toLowerCase() as ClassName];
  return config?.name ?? classId.charAt(0).toUpperCase() + classId.slice(1);
}

/**
 * Resource type mapping (database ID -> display name)
 * Source: server-scripts/EquipmentItem.cs:ToolTip, UICharacterInfo.cs:Update — energy is displayed as "Rage".
 * Source: server-scripts/Player.cs:OnStartLocalPlayer — Bard uses an "Active Songs" counter.
 */
const RESOURCE_DISPLAY_NAMES: Record<string, string> = {
  energy: statName("rage"),
  mana: statName("mana"),
  songs: "Active Songs",
};

/**
 * Get display name for a resource type.
 * Energy is displayed as "Rage" per the game's UI.
 */
export function getResourceDisplayName(resourceType: string): string {
  return RESOURCE_DISPLAY_NAMES[resourceType.toLowerCase()] ?? resourceType;
}

/**
 * Race name mapping (database ID -> display name)
 * IDs come from the curated build-pipeline/curated/classes.json, which the build loads.
 * Source: server-scripts/Database.cs:CharacterCreate — the race-name switch defines the canonical race names.
 */
const RACE_DISPLAY_NAMES: Record<string, string> = {
  human: "Human",
  elf: "Elf",
  dark_elf: "Dark Elf",
  dwarf: "Dwarf",
  fire_goblin: "Fire Goblin",
  felarii: "Felarii",
  drassar: "Drassar",
};

/**
 * Get display name for a race ID.
 */
export function getRaceDisplayName(raceId: string): string {
  return (
    RACE_DISPLAY_NAMES[raceId.toLowerCase()] ??
    raceId.charAt(0).toUpperCase() + raceId.slice(1)
  );
}
