import type { GatheringOdds } from "#lib/acquisition/gathering.ts";
import type { AltarThresholds } from "#lib/calculation/altar.ts";
import type { FatecharmItem } from "#lib/utils/fatecharm.ts";
import type { Season } from "#lib/data/seasonal-events.ts";
import type { ValueRange } from "#lib/types/respawn.ts";
import type {
  MarketDrawAssumptions,
  MarketLot,
} from "#lib/acquisition/types.ts";

/** Page-facing source and usage rows assembled from the canonical acquisition model. */

// ============================================================================
// SOURCE TYPE UNIONS
// ============================================================================

/** Source categories used by the item tables. */
export type ItemSourceType =
  | "monster"
  | "vendor"
  | "market"
  | "quest"
  | "altar"
  | "recipe"
  | "gather"
  | "chest"
  | "pack"
  | "random"
  | "merge"
  | "augment_upgrade"
  | "treasure_map";

/**
 * Source types that have zone associations
 */
export type ZoneSourceType = Extract<
  ItemSourceType,
  | "monster"
  | "vendor"
  | "market"
  | "altar"
  | "gather"
  | "chest"
  | "treasure_map"
  | "recipe"
>;

/** Usage categories used by the item tables. */
export type ItemUsageType =
  | "recipe"
  | "quest"
  | "currency"
  | "altar"
  | "portal"
  | "chest"
  | "augment_upgrade";

/**
 * Usage types that have zone associations
 */
export type ZoneUsageType = Exclude<ItemUsageType, "augment_upgrade">;

// ============================================================================
// ITEM SOURCE RECORD INTERFACES
// ============================================================================

/**
 * Item dropped by monster
 */
export interface MonsterSource {
  repeatableChance?: number;
  item_id: string;
  monster_id: string;
  monster_name: string;
  spawnIds?: string[];
  /** The respawn timers in seconds and spawn chances of the placed creatures. */
  schedule?: {
    seconds: ValueRange;
    chance: ValueRange;
    start: number;
    end: number;
  };
  monster_level_min: number;
  monster_level_max: number;
  hunt?: { placement: string | null; boosted: boolean };
  is_boss: boolean;
  is_fabled: boolean;
  is_elite: boolean;
  drop_rate: number;
  seasons: readonly Season[];
  /** Zones of the placements or altars that carry this drop, by name. Empty when no placement carries it. */
  zones: readonly { zone_id: string; zone_name: string }[];
  per_kill_chance?: number;
  per_kill_chance_with_fatecharm?: number;
  /** The Fatecharm consumed for the boosted chance. */
  fatecharm?: FatecharmItem;
  is_distribution_roll?: boolean;
  /** Set when only a player whose quest needs the item can get it. */
  quest_only?: true;
  /** The altar whose final monster drops the item from its own pool. */
  altar_id?: string;
}

/**
 * Item sold by NPC vendor
 */
export interface VendorSource {
  item_id: string;
  npc_id: string;
  npc_name: string;
  /** Zones the NPC spawns in, sorted by name. */
  zones: readonly { zone_id: string; zone_name: string }[];
  /** Whether the NPC roams the open world instead of standing at a spawn. */
  roams: boolean;
  npc_faction: string | null;
  is_faction_vendor: boolean;
  price: number;
  currency_item_id: string | null;
  currency_item_name: string | null;
  required_faction: string | null;
  required_reputation_tier: number | null;
  amount?: number;
  required_reputation_name?: string | null;
}

export interface MarketSource extends MarketLot {
  stallIds: readonly string[];
  zones: readonly { zone_id: string; zone_name: string }[];
  stockChance: number;
  assumptions: MarketDrawAssumptions;
}

/**
 * Item that repair merchants sell only during a seasonal event
 */
export interface SeasonalShopSource {
  season: Season;
  price: number;
  currency_item_id: string | null;
  currency_item_name: string | null;
  /** Items one purchase delivers, when a pack opens on purchase. */
  amount: number;
  merchants: Pick<
    VendorSource,
    "npc_id" | "npc_name" | "required_faction" | "required_reputation_tier"
  >[];
}

/**
 * Item obtained from quest (reward or provided on start)
 */
export interface QuestSource {
  amount: number | null;
  item_id: string;
  quest_id: string;
  quest_name: string;
  quest_level_required: number;
  quest_level_recommended: number;
  quest_veteran_level_recommended: number;
  source_type: "reward" | "provided";
  class_restriction: string | null; // JSON array of class names
  is_repeatable: boolean;
  seasons: readonly Season[];
  completion_requirements?: string[];
}

/**
 * Item rewarded by altar event
 */
export interface AltarSource extends AltarThresholds {
  item_id: string;
  altar_id: string;
  altar_name: string;
  altar_type: string;
  zone_id: string;
  zone_name: string;
  reward_tier: "common" | "magic" | "epic" | "legendary";
  drop_rate: number;
  min_level_plus_veteran: number;
  min_level: number;
  min_veteran_points: number;
  final_wave_boss_id: string | null;
  final_wave_boss_name: string | null;
}

/**
 * Item created from recipe (crafting, alchemy, or scribing)
 */
export interface RecipeSource {
  /** False for inspected pack definitions that grant only their contents. */
  delivers_item: boolean;
  item_id: string;
  recipe_id: string;
  recipe_type: "crafting" | "alchemy" | "scribing";
  result_amount: number;
  tier: number;
  station_type: "cooking" | null;
  variant_id?: string;
  materials: Array<{ item_id: string; item_name: string; amount: number }>;
  required_quest?: {
    id: string | null;
    name: string;
    withheld: boolean;
  } | null;
}

/**
 * Item gathered from resource or found in chest
 */
export interface GatherSource {
  item_id: string;
  resource_id: string;
  resource_name: string;
  drop_rate: number;
  odds: GatheringOdds;
  is_fishing_spot: boolean;
  virtual_location_count: number;
  fishing_source_role: "primary" | "fallback" | "trash" | null;
  spawn_id: string | null;
  zones: readonly { zone_id: string; zone_name: string }[];
  amount_min: number | null;
  amount_max: number | null;
}

/**
 * Item found in chest
 */
export interface ChestSource {
  item_id: string;
  chest_id: string;
  chest_name: string;
  drop_rate: number;
  actual_drop_chance: number;
  zone_id: string;
  zone_name: string;
  key_required_id: string | null;
  key_name: string | null;
  position_x: number | null;
  position_y: number | null;
}

/**
 * Item found in pack (container item)
 */
export interface PackSource {
  item_id: string;
  pack_item_id: string;
  pack_item_name: string;
  pack_quality: number;
  amount: number;
  seasons: readonly Season[];
}

/**
 * Item found in random item container
 */
export interface RandomSource {
  item_id: string;
  random_item_id: string;
  random_item_name: string;
  random_quality: number;
  probability: number;
}

/** Item found in an item that is opened, such as a Buried Treasure Chest. */
export interface ChestItemSource {
  item_id: string;
  chest_item_id: string;
  chest_name: string;
  /** The chance per opened chest at 0% Treasure Hunter. */
  open_chance: number;
  chest_scales_with_treasure_hunter: boolean;
}

/**
 * Item created from merge recipe
 */
export interface MergeSource {
  item_id: string;
  component_item_ids: string[]; // Array of all component IDs
  component_item_names: string[]; // Parallel array of names
}

/** Item combined from a number of one fragment. */
export interface FragmentSource {
  item_id: string;
  fragment_item_id: string | null;
  fragment_item_name: string;
  amount: number;
}

/**
 * Item obtained from treasure map location
 */
export interface TreasureMapSource {
  item_id: string;
  map_item_id: string;
  map_item_name: string;
  treasure_location_id: string;
  zone_id: string;
  zone_name: string;
  position_x: number | null;
  position_y: number | null;
}

// ============================================================================
// ITEM USAGE RECORD INTERFACES
// ============================================================================

/**
 * Item used as material in recipe
 */
export interface RecipeUsage {
  item_id: string;
  recipe_id: string;
  recipe_type: "crafting" | "alchemy" | "scribing";
  amount: number;
  result_item_id: string;
  result_item_name: string;
  result_amount: number;
  tier: number;
}

/**
 * Item required for quest
 */
export interface QuestUsage {
  item_id: string;
  quest_id: string;
  quest_name: string;
  quest_level_required: number;
  quest_level_recommended: number;
  quest_veteran_level_recommended: number;
  purpose: string; // "gather", "required", "equip", "have"
  amount: number;
  is_repeatable: boolean;
  class_restrictions: string | null; // JSON array
}

/**
 * Item used as currency to purchase other items
 */
export interface CurrencyUsage {
  currency_item_id: string;
  purchasable_item_id: string;
  purchasable_item_name: string;
  purchasable_quality: number;
  npc_id: string;
  npc_name: string;
  price: number; // Amount of currency needed
  /** Season the offer is limited to, or null for a year-round offer. */
  season: Season | null;
}

/**
 * Item required to activate altar
 */
export interface AltarUsage {
  item_id: string;
  altar_id: string;
  altar_name: string;
  altar_type: string;
  zone_id: string;
  zone_name: string;
}

/**
 * Item required to access portal
 */
export interface PortalUsage {
  item_id: string;
  portal_id: string;
  from_zone_id: string;
  from_zone_name: string;
  to_zone_id: string;
  to_zone_name: string;
  position_x: number | null;
  position_y: number | null;
}

/**
 * Item used to open chest (key)
 */
export interface ChestUsage {
  item_id: string;
  chest_id: string;
  chest_name: string;
  zone_id: string;
  zone_name: string;
  gold_min: number;
  gold_max: number;
  item_reward_id: string | null;
  item_reward_name: string | null;
  item_reward_amount: number;
}

/**
 * Item used as component in merge recipe.
 * Includes all components needed for the merge (not just this item).
 */
export interface MergeUsage {
  item_id: string;
  result_item_id: string;
  result_item_name: string;
  result_quality: number;
  all_components: Array<{ item_id: string; item_name: string }>;
}

/** One canonical inventory transformation, shared by both inputs and its output. */
export interface AugmentUpgradeTransformation {
  method_id: string;
  result_item_id: string | null;
  result_item_name: string;
  result_amount: number;
  inputs: Array<{
    item_id: string | null;
    item_name: string;
    amount: number;
    role: string;
  }>;
}

// ============================================================================
// AGGREGATED INTERFACES
// ============================================================================

/**
 * All sources for a single item, grouped by type
 */
export interface ItemSources {
  monsters: MonsterSource[];
  vendors: VendorSource[];
  market: MarketSource[];
  quests: QuestSource[];
  altars: AltarSource[];
  recipes: RecipeSource[];
  gathers: GatherSource[];
  chests: ChestSource[];
  packs: PackSource[];
  randoms: RandomSource[];
  chestItems: ChestItemSource[];
  merges: MergeSource[];
  fragments: FragmentSource[];
  augmentUpgrades: AugmentUpgradeTransformation[];
  treasureMaps: TreasureMapSource[];
  seasonal: SeasonalShopSource[];
}

/**
 * All usages for a single item, grouped by type
 */
export interface ItemUsages {
  recipes: RecipeUsage[];
  quests: QuestUsage[];
  currency: CurrencyUsage[];
  altars: AltarUsage[];
  portals: PortalUsage[];
  chests: ChestUsage[];
  merges: MergeUsage[];
  augmentUpgrades: AugmentUpgradeTransformation[];
}

// ============================================================================
// HELPER TYPES
// ============================================================================

/**
 * Zone information for item filtering
 */
export interface ZoneInfo {
  zone_id: string;
  zone_name: string;
}

/**
 * Basic item info for zone-based queries
 */
export interface ItemInfo {
  item_id: string;
  item_name: string;
  quality: number;
  item_type: string;
}
