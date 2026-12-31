/**
 * Entity types that can appear on the map
 */
import type { TrapDamage, TrapType } from "#lib/constants/traps.ts";
import type { Season } from "#lib/data/seasonal-events.ts";
import type { VirtueId } from "#lib/calculation/virtues.ts";

export type EntityType =
  | "monster"
  | "boss"
  | "fabled"
  | "elite"
  | "hunt"
  | "npc"
  | "portal"
  | "chest"
  | "treasure"
  | "altar"
  | "trap"
  | "gathering_plant"
  | "gathering_mineral"
  | "gathering_spark"
  | "gathering_fish"
  | "gathering_other"
  | "alchemy_table"
  | "crafting_station"
  | "scribing_table"
  | "house"
  | "market_stall"
  | "shrine";

/**
 * Base interface for all map entities
 */
export interface MapEntity {
  id: string; // Map selection ID. Monster and resource definitions carry their own detail-route IDs.
  type: EntityType;
  name: string;
  position: [number, number] | null; // deck coordinates: game X and negated game Y (the game is 2D, Z is always 0), converted in queries/map.server.ts; null without spawns
  zoneId: string | null; // null for entities without spawns
  zoneName: string;
}

/**
 * Spawn type for monsters
 */
export type MonsterSpawnType = "regular" | "summon" | "placeholder" | "altar";

export interface MonsterMapVisualAssetLayout {
  width: number;
  height: number;
  sourceType: string;
}

/**
 * Monster-specific entity data
 */
export interface MonsterMapEntity extends MapEntity {
  type: "monster" | "boss" | "fabled" | "elite" | "hunt";
  monsterId: string; // Original monster ID (id field is spawn ID for individual tracking)
  level: number;
  /** Differs from the level only if altars spawn the monster at several levels. */
  levelMax: number;
  season: Season | null;
  isBoss: boolean;
  isWorldBoss: boolean;
  isElite: boolean;
  isFabled: boolean;
  isHunt: boolean;
  isPatrolling: boolean;
  patrolWaypoints: [number, number][] | null;
  moveDistance: number; // Wander radius in game units
  // Popup fields
  /** Respawn timer in seconds, or null if this spawn has none. */
  respawnTime: number | null;
  respawnProbability: number | null;
  spawnTimeStart: number;
  spawnTimeEnd: number;
  dropCount: number;
  bestiaryDropCount: number;
  spawnType: MonsterSpawnType;
  // For placeholder spawns
  sourceMonsterName: string | null;
  sourceMonsterId: string | null;
  sourceSpawnProbability: number | null;
  // For summon spawns (blocked while X alive)
  summonKillMonsterName: string | null;
  summonKillMonsterId: string | null;
  summonKillCount: number | null;
  // Specific spawn IDs that block this summon (for arc rendering)
  blockerSpawnIds: string[] | null;
  // Specific spawn IDs of the source monster for placeholders (for arc rendering)
  sourceSpawnIds: string[] | null;
  // Altars where this monster spawns as a final boss (for altar-only monster highlighting)
  altarIds: string[] | null;
  // Runtime image dimensions for reserving popup space before lazy details load
  visualAssetLayout: MonsterMapVisualAssetLayout | null;
}

/**
 * Bit positions for NPC role bitmask (must match build-pipeline ROLE_BITS)
 */
export const NPC_ROLE_BITS = {
  isVendor: 0,
  isQuestGiver: 1,
  canRepair: 2,
  isBank: 3,
  isInnkeeper: 4,
  isSoulBinder: 5,
  isSkillTrainer: 6,
  isVeteranTrainer: 7,
  isAttributeReset: 8,
  isFactionVendor: 9,
  isEssenceTrader: 10,
  isAugmenter: 11,
  isPriestess: 12,
  isRenewalSage: 13,
  isAdventurerTaskgiver: 14,
  isAdventurerVendor: 15,
  isMercenaryRecruiter: 16,
  isGuard: 17,
  isTeleporter: 18,
  isVillager: 19,
  isGuildManagement: 20,
  isBarber: 21,
  isChambersOfChaosKeeper: 22,
} as const;

/**
 * NPC-specific entity data
 */
export interface NpcMapEntity extends MapEntity {
  type: "npc";
  /** The spawn ID. `id` is the NPC's ID. Null for an NPC without a spawn. */
  spawnId: string | null;
  season: Season | null;
  roleBitmask: number;
  isNotable: boolean;
  renewalDungeonName: string | null;
  renewalDungeonZoneId: string | null;
  isPatrolling: boolean;
  patrolWaypoints: [number, number][] | null;
  moveDistance: number; // Wander radius in game units
  // Popup fields
  questCount: number;
  itemsSoldCount: number;
  hasTeleport: boolean;
  teleportDestName: string | null;
  teleportZoneId: string | null;
  teleportDestination: [number, number] | null;
  teleportPrice: number;
}

/**
 * Portal-specific entity data
 */
export interface PortalMapEntity extends MapEntity {
  type: "portal";
  destination: [number, number] | null;
  destinationZoneId: string | null;
  destinationZoneName: string | null;
  fromSubZoneName: string | null;
  destinationSubZoneName: string | null;
  isClosed: boolean;
  requiredItemId: string | null;
  requiredItemName: string | null;
  /** The key is redacted, so the portal names no key but still needs one. */
  requiredItemRedacted: boolean;
  /** Source: server-scripts/Portal.cs:OnTriggerEnter2D — each player needs their own key when true; otherwise any online party member's key admits the player. */
  requiresEveryoneKey: boolean;
  requiredLevel: number;
  requiredItemLevel: number;
  needMonsterDeadId: string | null;
  needMonsterDeadName: string | null;
  // Specific spawn IDs of the kill requirement monster (for arc rendering)
  killRequirementSpawnIds: string[] | null;
}

/**
 * Chest entity data
 */
export interface ChestMapEntity extends MapEntity {
  type: "chest";
  keyRequiredId: string | null;
  keyRequiredName: string | null;
  // Popup fields
  respawnTime: number;
  dropCount: number;
  randomDropCount: number;
}

/**
 * House purchase location entity data
 */
export interface HouseMapEntity extends MapEntity {
  type: "house";
  basePrice: number;
  factionId: string | null;
  factionRequired: number;
  subZoneId: string | null;
  subZoneName: string | null;
}

export interface MarketStallMapEntity extends MapEntity {
  type: "market_stall";
  staffedProbability: number;
}

/**
 * A virtue's shrine, where players receive its blessing
 */
export interface ShrineMapEntity extends MapEntity {
  type: "shrine";
  virtueId: VirtueId;
  /** The blessing's range, such as "Up to +5% damage to elites and bosses". */
  blessingSummary: string;
}

/**
 * Treasure dig location entity data
 */
export interface TreasureMapEntity extends MapEntity {
  type: "treasure";
  requiredMapId: string;
  requiredMapName: string;
  requiredMapTooltipHtml: string | null;
  rewardId: string | null;
  rewardName: string | null;
  rewardTooltipHtml: string | null;
}

/**
 * Altar entity data
 */
export interface AltarMapEntity extends MapEntity {
  type: "altar";
  altarType: "forgotten" | "avatar";
  minLevel: number;
  activationItemId: string | null;
  activationItemName: string | null;
  radiusEvent: number;
  /** Centre of the event radius, which is the event object rather than the altar. */
  eventPosition: [number, number] | null;
  /** Distinct wave spawn points, empty where positions are suppressed. */
  eventSpawnPositions: [number, number][];
  // Popup fields
  totalWaves: number;
  rewardCommonName: string | null;
  rewardMagicName: string | null;
  rewardEpicName: string | null;
  rewardLegendaryName: string | null;
  finalBossNames: string[];
  finalBossIds: string[];
}

export interface TrapMapEntity extends MapEntity {
  type: "trap";
  trapType: TrapType;
  effectSkillId: string | null;
  effectSkillName: string | null;
  teleportZoneId: string | null;
  teleportZoneName: string | null;
  teleportPosition: [number, number] | null;
  fireInterval: number | null;
  damage: TrapDamage;
  /** Area rings in map coordinates, null for traps with no exported area */
  areaPaths: [number, number][][] | null;
}

/**
 * Gathering resource entity data
 */
export interface GatheringMapEntity extends MapEntity {
  type:
    | "gathering_plant"
    | "gathering_mineral"
    | "gathering_spark"
    | "gathering_fish"
    | "gathering_other";
  resourceName: string;
  resourceId: string;
  /**
   * Stable key used for map selection highlighting.
   * Fishing spot variants share their base resource id so selecting one
   * highlights every same-type spot. Other resources use their definition id.
   */
  selectionGroupId: string;
  level: number;
  // Popup fields
  respawnTime: number;
  toolRequiredId: string | null;
  toolRequiredName: string | null;
  dropCount: number;
}

/**
 * Crafting station entity data
 */
export interface CraftingMapEntity extends MapEntity {
  type: "alchemy_table" | "crafting_station" | "scribing_table";
  isCookingOven: boolean;
}

/**
 * Union of all map entity types
 */
export type AnyMapEntity =
  | MonsterMapEntity
  | NpcMapEntity
  | PortalMapEntity
  | ChestMapEntity
  | TreasureMapEntity
  | AltarMapEntity
  | TrapMapEntity
  | GatheringMapEntity
  | CraftingMapEntity
  | HouseMapEntity
  | MarketStallMapEntity
  | ShrineMapEntity;

/**
 * Layer visibility toggle state
 */
export interface LayerVisibility {
  // Monsters section
  bosses: boolean;
  fabled: boolean;
  elites: boolean;
  creatures: boolean; // renamed from "monsters"
  hunts: boolean;

  // NPC classification and role toggles
  notableNpcs: boolean;
  npcVendors: boolean;
  npcQuestGivers: boolean;
  npcRepair: boolean;
  npcBanks: boolean;
  npcInnkeepers: boolean;
  npcSoulBinders: boolean;
  npcSkillTrainers: boolean;
  npcVeteranTrainers: boolean;
  npcAttributeReset: boolean;
  npcFactionVendors: boolean;
  npcEssenceTraders: boolean;
  npcAugmenters: boolean;
  npcPriestesses: boolean;
  npcRenewalSages: boolean;
  npcAdventurerTasks: boolean;
  npcAdventurerVendors: boolean;
  npcMercenaryRecruiters: boolean;
  npcGuards: boolean;
  npcTeleporters: boolean;
  npcVillagers: boolean;
  npcGuildManagers: boolean;
  npcBarbers: boolean;
  npcChambersOfChaosKeepers: boolean;

  // Interactables section
  portals: boolean;
  portalArcs: boolean;
  chests: boolean;
  treasure: boolean;
  altars: boolean;
  traps: boolean;
  houses: boolean;
  market_stalls: boolean;
  shrines: boolean;
  alchemyTables: boolean;
  forges: boolean;
  cookingOvens: boolean;
  scribingTables: boolean;

  // Resources section
  gatheringPlants: boolean;
  gatheringMinerals: boolean;
  gatheringSparks: boolean;
  gatheringFishing: boolean;
  gatheringOther: boolean;

  // Zones section
  subZones: boolean;
  parentZones: boolean;
  tiles: boolean;
}

/**
 * Level filter ranges
 */
export interface LevelFilter {
  monsterMin: number;
  monsterMax: number;
  gatheringMin: number;
  gatheringMax: number;
}

/**
 * Zone boundary polygon for visualization
 */
export interface ZoneBoundary {
  id: string;
  name: string;
  zoneId: string;
  zoneName: string;
  polygon: [number, number][];
}

/**
 * Parent zone boundary with level range (for popup display).
 * Zones without map bounds (e.g., excluded zones) have polygon: null.
 */
export interface ParentZoneBoundary extends Omit<ZoneBoundary, "polygon"> {
  polygon: [number, number][] | null;
  levelMin: number | null;
  levelMax: number | null;
  isDungeon: boolean;
}

/**
 * Level ranges derived from actual data
 */
export interface LevelRanges {
  monsterMin: number;
  monsterMax: number;
  gatheringMin: number;
  gatheringMax: number;
}

/**
 * All entity data for the map
 */
export interface MapEntityData {
  monsters: MonsterMapEntity[];
  npcs: NpcMapEntity[];
  portals: PortalMapEntity[];
  chests: ChestMapEntity[];
  treasure: TreasureMapEntity[];
  altars: AltarMapEntity[];
  traps: TrapMapEntity[];
  gathering: GatheringMapEntity[];
  crafting: CraftingMapEntity[];
  houses: HouseMapEntity[];
  market_stalls: MarketStallMapEntity[];
  shrines: ShrineMapEntity[];
  subZones: ZoneBoundary[];
  parentZones: ParentZoneBoundary[];
  levelRanges: LevelRanges;
}

/**
 * Pre-filtered entity data (computed once, not on every render)
 */
export interface FilteredMapData {
  creatures: MonsterMapEntity[]; // renamed from regularMonsters
  elites: MonsterMapEntity[];
  fabled: MonsterMapEntity[];
  bosses: MonsterMapEntity[];
  hunts: MonsterMapEntity[];
  notableNpcs: NpcMapEntity[];
  npcs: NpcMapEntity[];
  portals: PortalMapEntity[];
  chests: ChestMapEntity[];
  treasure: TreasureMapEntity[];
  altars: AltarMapEntity[];
  traps: TrapMapEntity[];
  trapsWithDestinations: TrapMapEntity[];
  plants: GatheringMapEntity[];
  minerals: GatheringMapEntity[];
  sparks: GatheringMapEntity[];
  fishingSpots: GatheringMapEntity[];
  otherGathering: GatheringMapEntity[];
  alchemyTables: CraftingMapEntity[];
  forges: CraftingMapEntity[];
  cookingOvens: CraftingMapEntity[];
  scribingTables: CraftingMapEntity[];
  houses: HouseMapEntity[];
  market_stalls: MarketStallMapEntity[];
  shrines: ShrineMapEntity[];
  portalsWithDestinations: PortalMapEntity[];
  teleportersWithDestinations: NpcMapEntity[];
  subZones: ZoneBoundary[];
  parentZones: ParentZoneBoundary[];
}
