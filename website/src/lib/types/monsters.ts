import type { AltarRewardTier } from "#lib/calculation/altar.ts";
import type { SkillListRow } from "#lib/skills/skillListRow.ts";
import type { Skill as SkillEffectInput } from "#lib/utils/formatSkillEffect.ts";
import type { Season } from "#lib/data/seasonal-events.ts";
import type { KillReputationEffect } from "#lib/utils/killReputation.ts";
import type { EntityVisualAsset } from "#lib/types/visual-assets.ts";
import type { CREATURE_STATS } from "#lib/queries/monster-creatures.ts";
import type { RespawnInfo, ValueRange } from "./respawn";

type CreatureStat = (typeof CREATURE_STATS)[number];

/** The lowest and highest value of each combat stat of a monster. */
export type CreatureStatRanges = Record<
  `${CreatureStat}_min` | `${CreatureStat}_max`,
  number
>;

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

/** A value and the number of spawns in the zone that have it. */
export interface SharedSpawnValue {
  value: number;
  spawn_count: number;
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
  /** Respawn timers of the zone's spawns in seconds, shortest first. */
  respawn_times: SharedSpawnValue[];
  /** Spawn chances of the zone's spawns, lowest first. */
  respawn_chances: SharedSpawnValue[];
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
 * One option in the Spawn Variant list. Spawns with the same values share an option.
 */
export interface MonsterCreature {
  level: number;
  /** Empty if only a skill or a boss spawns it. */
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
  accuracy: number;
  critical_chance: number;
  block_chance: number;
  health_regen_base: number;
  /** How close an enemy comes before the monster attacks it, in yd. 0 if it never attacks first. */
  aggro_range: number;
  /** Chase limit in yd. */
  follow_distance: number;
  yell_friends: boolean;
}

/**
 * Grouped spawn data for monster detail page
 */
export interface MonsterSpawnData {
  regular: MonsterSpawnZone[];
  summon: SummonSpawnInfo[];
  altar: AltarSpawnInfo[];
  /** The Trial of the Ancients, for the monsters of its waves. */
  trial: TrialSpawnInfo | null;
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
  level: number;
  respawn_time: number;
  respawn_probability: number;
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

export interface TrialSpawnInfo {
  zone_id: string;
  zone_name: string;
  /** Counts from 1. */
  waves: number[];
  level_min: number;
  level_max: number;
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

/** A monster that can spawn when another one dies. */
export interface OnDeathSpawn {
  monster_id: string;
  monster_name: string;
  probability: number;
}

/**
 * The values that are the same for all monsters with the name, and the ranges of others.
 */
export interface MonsterInfo {
  id: string;
  name: string;
  level_min: number;
  level_max: number;
  type_name: string | null;
  class_name: string | null;
  is_boss: boolean;
  is_world_boss: boolean;
  is_elite: boolean;
  is_fabled: boolean;
  is_hunt: boolean;
  /** The season the monster spawns in, or null when it spawns all year. */
  season: Season | null;

  /** Where the chase limit applies: regular monsters placed in dungeons never use it. */
  chase_limit_scope: "everywhere" | "outside_dungeons" | "nowhere";

  // Loot
  gold_min: number;
  gold_max: number;
  /** Chance that a kill drops gold. Spawns without gold don't count. */
  gold_chance: ValueRange;
  base_exp_min: number;
  base_exp_max: number;

  // Spawning
  does_respawn: boolean;
  spawn_time_start: number;
  spawn_time_end: number;
  on_death: OnDeathSpawn[];

  // Combat traits
  see_invisibility: boolean;
  is_immune_debuffs: boolean;
  fear_immune: boolean;
  flee_on_low_hp: boolean;
  no_aggro_monster: boolean;
  has_aura: boolean;
  /** Whether a fair fight against it can earn Honor. */
  honor_eligible: boolean;

  // Messages
  aggro_messages: string[];
  lore_boss: string | null;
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
  /** Number of spawns that have the skill, or null if all do. */
  spawn_count: number | null;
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
  /** At least one, lowest level first. */
  creatures: MonsterCreature[];
  /** Number of spawns in the world. */
  placedCount: number;
  /** What a kill does to the player's standing with each faction. */
  reputation: KillReputationEffect[];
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
  /** The monster also comes in altar waves before the last, which have no loot. */
  hasLootlessWaves: boolean;
  /** Some drops only appear while the player needs them for a quest. */
  hasQuestGatedDrops: boolean;
  visualAsset: EntityVisualAsset | null;
}

/**
 * Monster list view for overview page (minimal fields for table display)
 */
export interface MonsterListView extends RespawnInfo, CreatureStatRanges {
  id: string;
  name: string;
  visual_public_path: string | null;
  season: Season | null;
  level_min: number;
  level_max: number;
  is_boss: boolean;
  is_elite: boolean;
  is_fabled: boolean;
  is_hunt: boolean;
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
