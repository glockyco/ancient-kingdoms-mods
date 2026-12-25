/**
 * Canonical item quality names.
 * Index corresponds to the numeric quality value (0-5).
 *
 * These names are derived from:
 * - Internal game code variable names (colorUncommonItem, colorMagicItem, etc.)
 * - Repair kit messages that reference "Magic quality", "Epic quality", etc.
 * - Altar reward item name prefixes (e.g., "Magic Gnome's Arcane Sphere")
 */
export const QUALITY_NAMES = [
  "Common",
  "Uncommon",
  "Magic",
  "Epic",
  "Legendary",
  "Mythic",
] as const;

export type QualityName = (typeof QUALITY_NAMES)[number];

/**
 * Lowercase quality identifiers for CSS classes.
 */
export const QUALITY_IDS = [
  "common",
  "uncommon",
  "magic",
  "epic",
  "legendary",
  "mythic",
] as const;

/**
 * Get quality name by index, with fallback to "Common".
 */
export function getQualityName(quality: number): QualityName {
  return QUALITY_NAMES[quality] ?? "Common";
}
