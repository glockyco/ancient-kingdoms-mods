import type { ZoneHazard } from "#lib/server/zone-hazards.ts";
import type { ChambersOverview } from "#lib/components/chambers/model.ts";
import type { RespawnInfo } from "./respawn";
import type { NpcRoles } from "./npcs";
import type { TrapDamage, TrapType } from "#lib/constants/traps.ts";
import type { Season } from "#lib/data/seasonal-events.ts";

/**
 * Zone data as displayed in the zones overview table
 */
export interface ZoneListView {
  id: string;
  name: string;
  is_dungeon: boolean;
  weather_type: string | null;
  level_min: number | null;
  level_max: number | null;
  level_median: number | null;
  boss_count: number;
  elite_count: number;
  altar_count: number;
  npc_count: number;
  gather_count: number;
}

/**
 * Monster info for zone detail page
 */
export interface ZoneMonster extends RespawnInfo {
  id: string;
  name: string;
  season: Season | null;
  level: number;
  level_min: number;
  level_max: number;
  /** Lowest and highest Hit Points of the monster in the zone. */
  health_min: number;
  health_max: number;
  is_boss: boolean;
  is_elite: boolean;
  type_name: string | null;
  gold_min: number | null;
  gold_max: number | null;
  spawn_count: number;
  visual_public_path: string | null;
  hasMap: boolean;
}

/**
 * NPC info for zone detail page
 */
export interface ZoneNpc {
  id: string;
  name: string;
  season: Season | null;
  roles: NpcRoles;
  visual_public_path: string | null;
  position_x: number | null;
  position_y: number | null;
  position_z: number | null;
}

/**
 * Gathering resource info for zone detail page
 */
export interface ZoneGatherResource {
  id: string;
  name: string;
  visual_public_path: string | null;
  spawn_count: number;
  is_plant: boolean;
  is_mineral: boolean;
  is_radiant_spark: boolean;
  is_fishing_spot: boolean;
}

/** A way into a zone, or a locked door inside it. Null conditions don't apply. */
export interface ZoneGate {
  id: string;
  from_id: string;
  from_name: string;
  from_image: string | null;
  from_area: string | null;
  to_area: string | null;
  level: number | null;
  item_level: number | null;
  key_id: string | null;
  key_name: string | null;
  key_image: string | null;
  key_quality: number | null;
  /** Otherwise one key is enough for the whole party. */
  everyone_needs_key: boolean;
  /** The monster that must be dead. */
  guard_id: string | null;
  guard_name: string | null;
  guard_image: string | null;
  has_map: boolean;
}

/** A neighbouring zone that you can walk to. */
export interface ZoneExit {
  id: string;
  name: string;
  level_min: number | null;
  level_max: number | null;
  image: string | null;
  /** The keys that open the way, if every way there needs one. */
  keys: string[];
}

export interface ZoneGates {
  entrances: ZoneGate[];
  doors: ZoneGate[];
  exits: ZoneExit[];
}

/** The drops of a boss or elite. */
export interface ZoneBossLoot {
  id: string;
  name: string;
  image: string | null;
  drops: {
    id: string;
    name: string;
    image: string | null;
    quality: number;
    chance: number;
    slot: string | null;
    item_level: number;
    /** Empty if every class can use it. */
    classes: string[];
  }[];
}

/** The zone's picture from the game. */
export interface ZonePicture {
  public_path: string;
  width: number;
  height: number;
}

/**
 * Altar info for zone detail page
 */
export interface ZoneAltar {
  id: string;
  name: string;
  type: string;
  min_level_required: number;
  required_activation_item_id: string | null;
  required_activation_item_name: string | null;
  total_waves: number;
  position_x: number | null;
  position_y: number | null;
  position_z: number | null;
}

/**
 * Renewal Sage NPC that can reset all spawns in a dungeon
 */
export interface ZoneRenewalSage {
  id: string;
  name: string;
  visual_public_path: string | null;
  gold_cost: number;
  zone_id: string;
  zone_name: string;
}

/**
 * Chest info for zone detail page
 */
export interface ZoneChest {
  id: string;
  visual_public_path: string | null;
  respawn_time: number;
  key_required_id: string | null;
  key_required_name: string | null;
  item_reward_id: string | null;
  item_reward_name: string | null;
  item_reward_amount: number;
  gold_min: number;
  gold_max: number;
  /** The chest's reward probability. `chestRewardChance` says when it applies. */
  chest_reward_probability: number;
  drop_count: number;
  position_x: number | null;
  position_y: number | null;
}

/**
 * Trap info for zone detail page
 */
export interface ZoneTrap extends TrapDamage {
  id: string;
  name: string;
  type: TrapType;
  effect_skill_id: string | null;
  effect_skill_name: string | null;
  teleport_zone_id: string | null;
  teleport_zone_name: string | null;
  fire_interval: number | null;
  position_x: number | null;
  position_y: number | null;
}

/** The waves of the Trial of the Ancients, with the Health the trial gives its monsters. */
export interface AncientsTrial {
  start_delay_seconds: number;
  health_multiplier: number;
  waves: {
    /** Counts from 1. */
    number: number;
    seconds: number;
    monsters: {
      id: string;
      name: string;
      image: string | null;
      count: number;
      level_min: number;
      level_max: number;
      health_min: number;
      health_max: number;
    }[];
  }[];
}

/**
 * Full zone detail data
 */
export interface ZoneDetailData {
  playerClasses: string[];
  offers: {
    level_required: number;
    classes: string[];
    hasPrevious: number;
    id: string;
    name: string;
    quest_type: string;
    level_recommended: number;
    veteran_level_recommended: number;
    npc_id: string;
  }[];
  zone: {
    id: string;
    name: string;
    is_dungeon: boolean;
    weather_type: string | null;
    level_min: number | null;
    level_max: number | null;
    level_median: number | null;
    discovery_exp: number;
    description: string;
    /** False where positions are left out at the developers' request, so nothing in the zone is mapped. */
    has_map_bounds: boolean;
  };
  description: string;
  monsters: ZoneMonster[];
  npcs: ZoneNpc[];
  gatherResources: ZoneGatherResource[];
  chests: ZoneChest[];
  traps: ZoneTrap[];
  altars: ZoneAltar[];
  trial: AncientsTrial | null;
  gates: ZoneGates;
  /** The dungeon's Fatecharm and the fragments that make one. */
  fatecharm: {
    id: string;
    name: string;
    quality: number;
    image: string | null;
    fragment_id: string;
    fragment_name: string;
    fragment_image: string | null;
    fragment_quality: number;
    fragments: number;
  } | null;
  stations: {
    id: string;
    type: "crafting_station" | "alchemy_table" | "scribing_table";
    name: string;
    area: string | null;
    position_x: number | null;
    position_y: number | null;
  }[];
  hazards: ZoneHazard[];
  picture: ZonePicture | null;
  renewalSage: ZoneRenewalSage | null;
  /** The events the zone hosts, when it is a regional event region. */
  eventRegion: ZoneEventRegion | null;
  /** Set for a procedurally generated zone, which has no world map, spawn rows or enemy counts. */
  chambers: ChambersOverview | null;
  /** A market in the zone: a stall to open on the map and its price range as multiples of the normal price. */
  market: {
    stallId: string;
    priceMultiplier: { min: number; max: number };
  } | null;
}

export interface ZoneEventRegion {
  /** The game's numeric zone, which the herb, ore and level 35 rules name. */
  zoneNumber: number;
  fishing: boolean;
  /** The RegionalInvasionCity member, which anchors the city's invasion row. */
  city: string | null;
  cityName: string | null;
  huntTargets: { id: string; name: string; maxPlayers: number }[];
  dungeons: { id: string; name: string }[];
}

/**
 * Data for zones overview page
 */
export interface ZonesPageData {
  zones: ZoneListView[];
}
