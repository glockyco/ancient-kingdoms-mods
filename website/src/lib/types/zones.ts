import type { ChambersOverview } from "#lib/components/chambers/model.ts";
import type { RespawnInfo } from "./respawn";
import type { NpcRoles } from "./npcs";
import type { TrapType } from "#lib/constants/traps.ts";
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
  spawn_count: number;
  is_plant: boolean;
  is_mineral: boolean;
  is_radiant_spark: boolean;
  is_fishing_spot: boolean;
}

/**
 * Connected zone info for zone detail page
 */
export interface ZoneConnection {
  id: string;
  name: string;
  is_dungeon: boolean;
  level_min: number | null;
  level_max: number | null;
}

/** The zone's picture from the game. */
export interface ZonePicture {
  public_path: string;
  width: number;
  height: number;
}

/**
 * Sub-zone (zone trigger) info for zone detail page
 */
export interface ZoneSubZone {
  id: string;
  name: string;
  is_outdoor: boolean;
  position_x: number | null;
  position_y: number | null;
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
export interface ZoneTrap {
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
  connectedZones: ZoneConnection[];
  /** How many items the item list shows for the zone. */
  itemCount: number;
  picture: ZonePicture | null;
  subZones: ZoneSubZone[];
  renewalSage: ZoneRenewalSage | null;
  /** The events the zone hosts, when it is a regional event region. */
  eventRegion: ZoneEventRegion | null;
  /** The region whose Prosperity applies to kills here, for a dungeon. */
  prosperityRegion: { id: string; name: string } | null;
  /** Set for a procedurally generated zone, which has no world map, spawn rows or enemy counts. */
  chambers: ChambersOverview | null;
  /** The stranded adventurer of a dungeon, from its ordinary monsters. */
  escort: { level: number; health: number } | null;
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
