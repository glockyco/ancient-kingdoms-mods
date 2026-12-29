/**
 * House chest item ids and their account-chest slot ranges.
 *
 * The game does not expose this mapping as runtime data: the slot ranges
 * are inlined branches inside `PlayerChest.AnySlotFree()` (and mirrored in
 * `UIChest`), keyed off the interactable's display name. Both the website
 * and the inventory mechanics page need to know the same eight ids and
 * their slot windows, so the constants live here as a single source of
 * truth. When the game adds or renames a chest tier, update this file.
 *
 * Source: server-scripts/PlayerChest.cs:TryGetChestRangeByStructureName,TryGetChestIndexByStructureName,TryGetChestSlotIndex — chest name prefixes map to fixed 70-slot sections (initialIndex = chestIndex * 70).
 * Source: server-scripts/UIChest.cs:Update — UI renders the same eight sections.
 */
export const HOUSE_CHEST_SLOT_RANGES: ReadonlyMap<
  string,
  readonly [number, number]
> = new Map([
  ["wooden_chest", [0, 69]],
  ["red_chest", [70, 139]],
  ["blue_chest", [140, 209]],
  ["stone_chest", [210, 279]],
  ["granite_chest", [280, 349]],
  ["sturdy_chest", [350, 419]],
  ["rustic_chest", [420, 489]],
  ["guardian_box", [490, 559]],
] as const);
