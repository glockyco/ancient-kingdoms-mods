import type { CalculatedChestReward } from "#lib/calculation/chest-rewards.ts";
import type { ChestRewardRow } from "#lib/queries/chest-rewards.ts";
import type { EntityVisualAsset } from "#lib/types/visual-assets.ts";
import type { Item } from "#lib/queries/items.ts";
import type { ItemSources, ItemUsages } from "#lib/types/item-sources.ts";

/**
 * Full item data from SQL query (includes JSON fields for parsing)
 */
export interface ItemListView {
  id: string;
  name: string;
  visual_public_path: string | null;
  item_type: string;
  quality: number;
  level_required: number;
  item_level: number;
  slot: string | null;
  backpack_slots: number;
  backpack_is_unique: boolean;
  class_required: string;
  stats: string | null;
  stat_count: number;
  stat_keys: string;
  alchemy_recipe_level_required: number | null;
  mount_speed: number;
  augment_is_defensive: boolean | null;
  augment_armor_set_name: string | null;
}

/**
 * Item data for client-side rendering (bulky JSON fields stripped)
 */
export type ItemListViewClient = Omit<
  ItemListView,
  "stats" | "stat_keys" | "class_required"
>;

/**
 * Zone info for item obtainability (overview page filtering)
 */
export interface ItemZoneInfo {
  item_id: string;
  zone_id: string;
  zone_name: string;
  is_dungeon: boolean;
}

/**
 * Data structure returned by the items page load function
 */
export interface ItemsPageData {
  items: ItemListView[];
  itemZones: ItemZoneInfo[];
}

/**
 * Data structure returned by the item detail page load function
 */
export interface ItemDetailPageData {
  item: Item;
  maxLevel: number;
  chestRewards: CalculatedChestReward<ChestRewardRow>[];
  title: string;
  description: string;
  sources: ItemSources;
  usages: ItemUsages;
  fishing_role: "fish" | "trash_fish" | "rod" | "costume" | null;
  fishing_effect: {
    title: string;
    description_paragraphs: string[];
    fishing_page_href: string;
  } | null;
  recipeMaterials: Record<
    string,
    Array<{ item_id: string; item_name: string; amount: number }>
  >;
  taughtRecipes: Array<{
    variant_id: string;
    tier: number;
    materials: Array<{ item_id: string; item_name: string; amount: number }>;
  }>;
  randomOutcomes: Array<{
    item_id: string;
    item_name: string;
    quality: number;
    probability: number;
  }>;
  packContents: Array<{
    item_id: string;
    item_name: string;
    quality: number;
    amount: number;
  }>;
  treasureLocation: {
    location_id: string;
    zone_id: string;
    zone_name: string;
    reward_id: string | null;
    reward_name: string | null;
    position_x: number;
    position_y: number;
  } | null;
  essenceTraders: Array<{ id: string; name: string }>;
  /** A placeable workstation: its recipe type and count, and the world stations of that type. */
  workstation: {
    type: "Crafting" | "Cooking" | "Alchemy" | "Scribing";
    recipeCount: number;
    worldStations: Array<{
      id: string;
      zone_id: string;
      zone_name: string;
      /** The town or area within the zone. */
      sub_zone_name: string | null;
      entityType: "crafting_station" | "alchemy_table" | "scribing_table";
    }>;
  } | null;
  veteranMasters: Array<{ id: string; name: string }>;
  augmenters: Array<{ id: string; name: string }>;
  priestesses: Array<{ id: string; name: string }>;
  /** Icon artwork for this item. */
  visualAsset: EntityVisualAsset | null;
  itemIconPaths: Record<string, string | null>;
  /** Sprite of the creature a pet whistle summons. */
  petVisualAsset: EntityVisualAsset | null;
}
