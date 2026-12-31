import { STAT_FIELDS } from "#lib/generated/stat-vocabulary.ts";

export const ITEM_STAT_FIELDS = STAT_FIELDS.filter(
  (field) => field.source === "item",
);

/** Weapon items that are tools and that nobody can equip. */
// Source: server-scripts/EquipmentItem.cs:CanEquip — no equipment slot accepts a pickaxe, shovel or fishing rod.
export const TOOL_CATEGORIES: readonly string[] = [
  "Pickaxe",
  "Shovel",
  "Fishing Rod",
];
