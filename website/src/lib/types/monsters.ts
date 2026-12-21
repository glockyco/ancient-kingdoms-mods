import type { AltarRewardTier } from "#lib/calculation/altar.ts";
import type { SkillListRow } from "#lib/skills/skillListRow.ts";
import type { Skill as SkillEffectInput } from "#lib/utils/formatSkillEffect.ts";
import type { Season } from "#lib/data/seasonal-events.ts";
import type { EntityVisualAsset } from "#lib/types/visual-assets.ts";
import type { RespawnInfo } from "./respawn";

/**
 * Item drop from a monster
 */
export interface MonsterDrop {
  item_id: string;
  item_name: string;
  /** Published item/icon artwork, when the optional visual asset exists. */
  visual_public_path: string | null;
  tooltip_html: string | null;
  quality: number;
  rate: number | null;
  per_kill_chance?: number;
  per_kill_chance_with_fatecharm?: number;
  is_bestiary: boolean;
  note: string | null;
  altar_id?: string;
  altar_reward_tier?: AltarRewardTier;
  /** The item is redacted. The row keeps its chance and shows a placeholder. */
  redacted?: true;
}

/**
 * Zone where a monster spawns (aggregated by zone and spawn type)
 */
export interface MonsterSpawnZone {
  zone_id: string;
  zone_name: string;
  level_min: number;
  level_max: number;
  spawn_count: number;
  spawn_type: "regular" | "placeholder" | "altar" | "summon";
  // Sub-zone info (only shown when zone has multiple sub-zones but monster spawns in single one)
  sub_zone_name?: string | null;
  // Placeholder spawn source
  source_monster_id?: string;
  source_monster_name?: string;
  source_spawn_probability?: number;
  // Altar spawn source
  source_altar_id?: string;
  source_altar_name?: string;
  source_altar_waves?: number[]; // Which waves this monster appears in
  source_altar_activation_item_id?: string;
  source_altar_activation_item_name?: string;
  // Summon spawn source
  source_summon_kill_monster_id?: string;
  source_summon_kill_monster_name?: string;
  source_summon_kill_count?: number;
}

/**
 * Combat stats for real spawned versions of a monster, grouped by level and stat tuple.
 */
export interface MonsterSpawnCombatStats {
  level: number;
  zone_names: string[];
  spawn_count: number;
  health: number;
  damage: number;
  magic_damage: number;
  defense: number;
  magic_resist: number;
  poison_resist: number;
  fire_resist: number;
  cold_resist: number;
  disease_resist: number;
}

/**
 * Grouped spawn data for monster detail page
 */
export interface MonsterSpawnData {
  regular: MonsterSpawnZone[];
  summon: SummonSpawnInfo[];
  altar: AltarSpawnInfo[];
  placeholder: PlaceholderSpawnInfo | null;
}

/**
 * Summon spawn info (kill X monsters to summon)
 */
export interface SummonSpawnInfo {
  zone_id: string;
  zone_name: string;
  sub_zone_id: string | null;
  sub_zone_name: string | null;
  kill_monster_id: string;
  kill_monster_name: string;
  kill_count: number;
}

/**
 * Altar spawn info (aggregated by altar)
 */
export interface AltarSpawnInfo {
  altar_id: string;
  altar_name: string;
  zone_id: string;
  zone_name: string;
  waves: number[];
  activation_item_id: string | null;
  activation_item_name: string | null;
}

/**
 * Placeholder spawn info (spawned on parent death)
 */
export interface PlaceholderSpawnInfo {
  zone_id: string;
  zone_name: string;
  source_monster_id: string;
  source_monster_name: string;
  spawn_probability: number;
}

/**
 * Quest related to this monster (kill quest or item quest requiring a drop)
 */
export interface MonsterQuest {
  id: string;
  name: string;
  level_required: number;
  level_recommended: number;
  veteran_level_recommended: number;
  /** Display type: Kill, Gather, Deliver, Have, etc. */
  display_type: string;
  /** For kill quests: number of kills required. For item quests: number of items required. */
  amount: number;
  /** For item quests: the item ID being collected */
  item_id?: string;
  /** For item quests: the item name being collected */
  item_name?: string;
  quality?: number;
  /** Quest flags */
  is_main_quest: boolean;
  is_epic_quest: boolean;
  is_adventurer_quest: boolean;
  is_repeatable: boolean;
}

/**
 * Placeholder monster requirement for a summon trigger
 */
export interface SummonPlaceholder {
  monster_id: string;
  monster_name: string;
  count: number;
}

/**
 * Summon trigger that spawns this monster
 */
export interface MonsterSummonTrigger {
  id: string;
  summon_message: string | null;
  zone_id: string | null;
  zone_name: string | null;
  placeholders: SummonPlaceholder[];
}

/**
 * Monster basic info
 */
export interface MonsterInfo {
  id: string;
  name: string;
  level: number;
  level_min: number;
  level_max: number;
  health: number;
  type_name: string | null;
  class_name: string | null;
  zone_bestiary: string | null;
  is_boss: boolean;
  is_world_boss: boolean;
  is_elite: boolean;
  is_fabled: boolean;
  is_hunt: boolean;
  /** The season the monster spawns in, or null when it spawns all year. */
  season: Season | null;
  is_summonable: boolean;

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

  // Stat scaling (LinearInt/LinearFloat: actual = base + per_level * (level - 1))
  health_base: number;
  health_per_level: number;
  health_multiplier: number;
  health_regen_base: number;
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

  // Mana scaling
  mana: number;
  mana_base: number;
  mana_per_level: number;

  // Movement and detection
  speed: number;
  aggro_range: number;
  /** Chase limit in yd. */
  follow_distance: number;
  /** Where the chase limit applies: regular monsters placed in dungeons never use it. */
  chase_limit_scope: "everywhere" | "outside_dungeons" | "nowhere";

  // Loot
  gold_min: number | null;
  gold_max: number | null;
  probability_drop_gold: number;
  exp_multiplier: number;
  base_exp: number;

  // Spawning
  does_respawn: boolean;
  death_time: number;
  respawn_time: number;
  respawn_probability: number;
  spawn_time_start: number;
  spawn_time_end: number;
  placeholder_monster_id: string | null;
  placeholder_monster_name: string | null;
  placeholder_spawn_probability: number;

  // Combat flags
  see_invisibility: boolean;
  is_immune_debuffs: boolean;
  fear_immune: boolean;
  yell_friends: boolean;
  flee_on_low_hp: boolean;
  no_aggro_monster: boolean;
  has_aura: boolean;
  /** Whether a fair fight against it can earn Honor. */
  honor_eligible: boolean;

  // Messages
  aggro_messages: string[];
  aggro_message_probability: number;
  lore_boss: string | null;

  // Factions
  improve_faction: string[];
  decrease_faction: string[];
}

/**
 * Monster that spawns this monster on death
 */
export interface SpawnedFromInfo {
  id: string;
  name: string;
  probability: number;
}

/**
 * What killing this monster can summon (reverse of SummonSpawnInfo)
 */
export interface SummonsInfo {
  summoned_monster_id: string;
  summoned_monster_name: string;
  summoned_entity_type: "Monster" | "Npc";
  kill_count: number;
  zone_id: string;
  zone_name: string;
  sub_zone_id: string | null;
  sub_zone_name: string | null;
}

/**
 * A skill/ability used by a monster.
 *
 * The runtime level records the level that MonsterSkills assigns when it
 * constructs the live Skill. The effect input is resolved at that level, so the
 * page can summarize it with the monster's stats.
 */
export interface MonsterSkill extends SkillListRow {
  skill_index: number;
  runtime_level: number;
  cooldown: string | null;
  cast_time: string | null;
  effect_input: SkillEffectInput;
}

/**
 * Full monster detail page data
 */
export interface MonsterDetailData {
  monster: MonsterInfo;
  /** Faction display name to route id, for linking out to `/factions/[id]`. */
  factionIds: Record<string, string>;
  description: string;
  drops: MonsterDrop[];
  fatecharms: Array<{ id: string; name: string }>;
  spawns: MonsterSpawnData;
  spawnCombatStats: MonsterSpawnCombatStats[];
  quests: MonsterQuest[];
  skills: MonsterSkill[];
  summons: SummonsInfo[];
  combatSummoners: Array<{
    monster_id: string;
    monster_name: string;
    skill_id: string;
    skill_name: string;
    count_per_cast: number;
    max_active: number;
  }>;
  altarContext: {
    only_altar_spawns: boolean;
    only_nonfinal_waves: boolean;
    only_lootless_spawns: boolean;
    only_avatar_altars: boolean;
    has_nonfinal_waves: boolean;
    has_avatar_altars: boolean;
    has_scaled_final_gold: boolean;
  };
  visualAsset: EntityVisualAsset | null;
  renewalSages: Array<{
    id: string;
    name: string;
    zoneId: string | null;
    zoneName: string | null;
    cost: number;
  }>;
}

/**
 * Monster list view for overview page (minimal fields for table display)
 */
export interface MonsterListView extends RespawnInfo {
  id: string;
  name: string;
  visual_public_path: string | null;
  season: Season | null;
  level: number;
  level_min: number;
  level_max: number;
  health: number;
  health_base: number;
  health_per_level: number;
  is_boss: boolean;
  is_world_boss: boolean;
  is_elite: boolean;
  is_fabled: boolean;
  is_hunt: boolean;
  damage: number;
  magic_damage: number;
  defense: number;
  magic_resist: number;
  poison_resist: number;
  fire_resist: number;
  cold_resist: number;
  disease_resist: number;
}

/**
 * Zone info for monster spawn display
 */
export interface MonsterZoneInfo {
  monster_id: string;
  zone_id: string;
  zone_name: string;
  is_dungeon: boolean;
}

/**
 * Monsters overview page data
 */
export interface MonstersPageData {
  monsters: (MonsterListView & { hasMap: boolean })[];
  monsterZones: MonsterZoneInfo[];
}
