import type { KillReputationEffect } from "#lib/utils/killReputation.ts";
import type { EntityVisualAsset } from "#lib/types/visual-assets.ts";
import type { Season } from "#lib/data/seasonal-events.ts";
export interface NpcRoles {
  is_merchant: boolean;
  is_barber: boolean;
  is_quest_giver: boolean;
  can_repair_equipment: boolean;
  is_bank: boolean;
  is_skill_master: boolean;
  is_veteran_master: boolean;
  is_reset_attributes: boolean;
  is_soul_binder: boolean;
  is_inkeeper: boolean;
  is_taskgiver_adventurer: boolean;
  is_merchant_adventurer: boolean;
  is_recruiter_mercenaries: boolean;
  is_guard: boolean;
  is_faction_vendor: boolean;
  is_essence_trader: boolean;
  is_priestess: boolean;
  is_augmenter: boolean;
  is_guild_management: boolean;
  is_renewal_sage: boolean;
  is_teleporter: boolean;
  is_chambers_of_chaos_keeper: boolean;
  is_villager: boolean;
}

/** What an NPC says, and the zones where it says it if that differs between zones. */
export interface NpcMessages {
  zones: string[] | null;
  welcome_messages: string[];
  shout_messages: string[];
}

/** The Health values of an NPC and the zones where it has them. */
export interface NpcPlacement {
  /** Empty for an NPC without a spawn. */
  zone_names: string[];
  health_base: number;
  health_per_level: number;
}

export interface NpcInfo {
  id: string;
  name: string;
  faction: string | null;
  race: string | null;
  roles: NpcRoles;

  // Base stats
  level: number;
  mana: number;

  // Combat stats (calculated at base level)
  damage: number;
  magic_damage: number;
  defense: number;
  magic_resist: number;
  poison_resist: number;
  fire_resist: number;
  cold_resist: number;
  disease_resist: number;
  block_chance: number;
  critical_chance: number;
  accuracy: number;

  // Stat scaling (LinearInt: actual = base + bonus_per_level * (level - 1))
  mana_base: number;
  mana_per_level: number;
  damage_base: number;
  damage_per_level: number;
  magic_damage_base: number;
  magic_damage_per_level: number;
  defense_base: number;
  defense_per_level: number;
  magic_resist_base: number;
  magic_resist_per_level: number;
  poison_resist_base: number;
  poison_resist_per_level: number;
  fire_resist_base: number;
  fire_resist_per_level: number;
  cold_resist_base: number;
  cold_resist_per_level: number;
  disease_resist_base: number;
  disease_resist_per_level: number;
  block_chance_base: number;
  block_chance_per_level: number;
  critical_chance_base: number;
  critical_chance_per_level: number;
  accuracy_base: number;
  accuracy_per_level: number;

  // Combat flags
  invincible: boolean;
  see_invisibility: boolean;
  is_summonable: boolean;
  flee_on_low_hp: boolean;
  /** The season the NPC appears in, or null when it is present all year. */
  season: Season | null;
  is_notable: boolean;

  // Respawn and behavior
  respawn_time: number;
  respawn_probability: number;
  gold_required_respawn_dungeon: number;

  // Loot
  gold_min: number;
  gold_max: number;
  probability_drop_gold: number;

  // Messages
  aggro_messages: string[];
  aggro_message_probability: number;
}

export interface NpcQuestFactionRequirement {
  faction: string;
  faction_value: number;
  tier_name: string;
}

export interface NpcQuestOffered {
  id: string;
  name: string;
  seasons?: readonly Season[];
  level_required: number;
  level_recommended: number;
  veteran_level_recommended: number;
  is_adventurer_quest: boolean;
  is_main_quest: boolean;
  is_epic_quest: boolean;
  is_repeatable: boolean;
  display_type: string;
  race_requirements?: string[];
  class_requirements?: string[];
  faction_requirements?: NpcQuestFactionRequirement[];
  /** A placeholder row for this many redacted quests, which it does not name. */
  redacted?: number;
}

export interface NpcItemSold {
  item_id: string;
  item_name: string;
  visual_public_path: string | null;
  quality: number;
  price: number;
  currency_item_id: string | null;
  currency_item_name: string | null;
  tooltip_html: string | null;
  faction_required: number;
  faction_tier_name: string | null;
}

export interface NpcSpawnLocation {
  zone_id: string;
  zone_name: string;
  sub_zone_id: string | null;
  sub_zone_name: string | null;
}

export interface TeleportRoute {
  fromZoneId: string;
  fromZoneName: string;
  toZoneId: string;
  toZoneName: string;
  price: number;
}

export interface NpcDetailPageData {
  /** At least one. Several if Health differs between zones. */
  placements: NpcPlacement[];
  /** What a kill does to the player's standing with each faction. */
  reputation: KillReputationEffect[];
  messages: NpcMessages[];
  /** The zones where the NPC has quests, or null if it has them everywhere. */
  questZones: string[] | null;
  npc: NpcInfo;
  /** Faction display name to route id, for linking out to `/factions/[id]`. */
  factionIds: Record<string, string>;
  description: string;
  questsOffered: NpcQuestOffered[];
  questsCompletedHere: NpcQuestOffered[];
  /** Redacted quests the NPC offers and completes, which the page counts without naming. */
  redactedQuests: { offer: number; complete: number };
  itemsSold: NpcItemSold[];
  seasonalStock: { season: Season; items: NpcItemSold[] }[];
  spawns: NpcSpawnLocation[];
  summonTriggers: Array<{
    trigger_id: string;
    zone_id: string;
    zone_name: string;
    monster_id: string;
    monster_name: string;
    count: number;
  }>;
  respawnDungeonName: string | null;
  respawnDungeonZoneId: string | null;
  teleportRoutes: TeleportRoute[];
  visualAsset: EntityVisualAsset | null;
  /** How the game rolls each copy of an ambient NPC, or null for an NPC with its own level, name and look. */
  rolled: NpcRollRules | null;
}

export interface NpcRollRules {
  levelMin: number;
  levelMax: number;
  /** How many levels a copy can differ from the player it appears for, or null when its level ignores the player. */
  playerLevelOffset: number | null;
  generatedName: boolean;
  /** The NPCs whose look a copy takes, one of them at random. */
  looks: NpcLook[];
}

export interface NpcLook {
  id: string;
  name: string;
  race: string | null;
  image: EntityVisualAsset | null;
}

// List page types
export interface NpcListView {
  id: string;
  name: string;
  visual_public_path: string | null;
  season: Season | null;
  faction: string | null;
  race: string | null;
  is_notable: boolean;
  roles: NpcRoles;
}

export interface NpcZoneInfo {
  npc_id: string;
  zone_id: string;
  zone_name: string;
  is_dungeon: boolean;
}

export interface NpcsPageData {
  npcs: (NpcListView & { hasMap: boolean })[];
  npcZones: NpcZoneInfo[];
}
