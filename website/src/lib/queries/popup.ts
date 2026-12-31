import {
  standingRequirement,
  vendorAccess,
} from "#lib/utils/vendor-standing.ts";
import {
  itemSourcesFromModel,
  onlyForQuest,
} from "#lib/acquisition/item-sources.ts";
import { acquisitionNotes, serviceNotes } from "#lib/acquisition/notes.ts";
import type {
  ItemSources,
  MonsterSource,
  QuestSource,
  VendorSource,
} from "#lib/types/item-sources.ts";
import {
  gatheringReference,
  castScenarios,
  deliveryChance,
  chanceRange,
  type GatheringOdds,
} from "#lib/acquisition/gathering.ts";
import { query } from "#lib/db.ts";
import type { EntityVisualAsset } from "#lib/types/visual-assets.ts";
import type { ValueRange } from "#lib/types/respawn.ts";
import { rangeOf } from "#lib/utils/respawn.ts";
import { NPC_VISIT_VERBS } from "#lib/utils/quests.ts";
import type { AltarThresholds } from "#lib/calculation/altar.ts";
import { monsterFatecharm, type FatecharmItem } from "#lib/utils/fatecharm.ts";
import { triggerAreaRing } from "#lib/map/trigger-area.ts";
import {
  loadBrowserAcquisition,
  itemMapLocations,
} from "#lib/map/acquisition.ts";
import {
  bestiaryItemIds,
  bySeasonOrder,
  projectItemSources,
  projectItemUsages,
  projectMonsterLoot,
  projectProviderMethods,
  projectMethodSeasons,
  projectItemSeasons,
} from "#lib/acquisition/projections.ts";
import {
  BASELINE_ASSUMPTIONS,
  calculateMethodProbabilities,
} from "#lib/acquisition/rules.ts";
import type {
  AcquisitionModel,
  EntityRow,
  EntityTable,
  MethodView,
  ProbabilityAssumptions,
  ProbabilityResult,
  ProviderRef,
} from "#lib/acquisition/types.ts";
import {
  fishingSpotSuccessChance,
  fishTrashChancePerHook,
  fishEscapeChancePerHook,
  fishLowerTierFishChancePerHook,
} from "#lib/utils/fishing.ts";
import type { Season } from "#lib/data/seasonal-events.ts";
import { shareRewardsGivenToEveryClass } from "#lib/utils/quests.ts";
import { redactedLabel, type RedactedKind } from "#lib/utils/redacted.ts";

const itemIconPathCache = new Map<string, string | null>();
// Icon metadata is optional. Its absence must not hide a successful loot query.
export async function loadMapItemIconPaths(ids: Iterable<string>) {
  try {
    return await queryMapItemIconPaths(ids);
  } catch (error) {
    console.warn("Map item icons unavailable", error);
    return null;
  }
}

async function queryMapItemIconPaths(
  ids: Iterable<string>,
): Promise<Record<string, string | null>> {
  const unique = [...new Set(ids)];
  const missing = unique.filter((id) => !itemIconPathCache.has(id));
  for (let offset = 0; offset < missing.length; offset += 200) {
    const batch = missing.slice(offset, offset + 200);
    const rows = await query<{ id: string; public_path: string | null }>(
      `SELECT i.id, va.public_path FROM items i LEFT JOIN visual_assets va ON va.domain='item' AND va.entity_id=i.id AND va.kind='icon' WHERE i.id IN (${batch.map(() => "?").join(",")})`,
      batch,
    );
    for (const row of rows) itemIconPathCache.set(row.id, row.public_path);
    for (const id of batch)
      if (!itemIconPathCache.has(id))
        throw new Error(`Missing item for icon availability: ${id}`);
  }
  return Object.fromEntries(
    unique.map((id) => [id, itemIconPathCache.get(id)!]),
  );
}

export interface PopupDropItem {
  itemId: string;
  itemName: string;
  quality: number;
  dropRate: number;
  fatecharmDropRate?: number;
  fatecharm?: FatecharmItem;
  requiresQuest?: boolean;
  amountMin?: number;
  amountMax?: number;
  tooltipHtml: string | null;
  isBestiary?: boolean;
  isRandomItem?: boolean;
  randomItemOutcomes?: Array<{
    itemId: string;
    itemName: string;
  }>;
}

export interface PopupQuestInfo {
  id: string;
  name: string;
  levelRecommended: number;
  veteranLevelRecommended: number;
}

export interface PopupItemSoldInfo {
  access: string | null;
  itemId: string;
  itemName: string;
  quality: number;
  price: number;
  tooltipHtml: string | null;
  currencyItemId: string | null;
  currencyItemName: string | null;
  seasons: readonly Season[];
}

export interface PopupAltarReward extends AltarThresholds {
  tier: "common" | "magic" | "epic" | "legendary";
  maxLevel: number;
  itemId: string;
  itemName: string;
  quality: number;
  dropRate: number | null;
  tooltipHtml: string | null;
}

export interface MonsterPopupVisualAsset {
  publicPath: string;
  width: number;
  height: number;
  sourceType: string;
}

interface PopupCreature {
  health: number;
  damage: number;
  magic_damage: number;
}

export interface MonsterPopupDetails {
  drops: PopupDropItem[];
  health: ValueRange;
  damage: ValueRange;
  magicDamage: ValueRange;
  visualAsset: MonsterPopupVisualAsset | null;
}

export interface NpcPopupDetails {
  quests: PopupQuestInfo[];
  itemsSold: PopupItemSoldInfo[];
  subZones: string[];
  visualAsset: MonsterPopupVisualAsset | null;
}

export interface ChestPopupDetails {
  drops: PopupDropItem[];
}

export interface FishingPopupOutcome {
  kind: "primary_fish" | "fallback_fish" | "trash" | "escape" | "no_catch";
  label: string;
  itemId: string | null;
  itemName: string | null;
  quality: number | null;
  dropRateMin: number | null;
  dropRateMax: number | null;
  tooltipHtml: string | null;
}

export interface GatheringPopupDetails {
  drops: (ReturnType<typeof itemFields> & {
    odds: GatheringOdds;
    amountMin?: number;
    amountMax?: number;
  })[];
  fishingOutcomes?: FishingPopupOutcome[];
}

export interface PopupAltarBossDrop {
  monsterId: string;
  monsterName: string;
  drops: PopupDropItem[];
}

export interface AltarPopupDetails {
  rewards: PopupAltarReward[];
  bossDrops: PopupAltarBossDrop[];
  finalMonsterIds: string[];
}

export interface AltarBasicInfo {
  id: string;
  name: string;
  zoneId: string;
  zoneName: string;
}

export interface ItemPopupDropper {
  monsterId: string;
  monsterName: string;
  /** Lowest and highest level among the monster's spawns that drop the item. */
  levelMin: number;
  levelMax: number;
  isBoss: boolean;
  isFabled: boolean;
  isElite: boolean;
  dropRate: number;
  fatecharmDropRate?: number;
  fatecharm?: FatecharmItem;
  requiresQuest?: boolean;
  seasons: readonly Season[];
}

export interface ItemPopupAltarSource extends AltarThresholds {
  altarId: string;
  altarName: string;
  altarType: string;
  /** Tier for tier rewards, null for boss bestiary drops */
  tier: "common" | "magic" | "epic" | "legendary" | null;
  dropRate: number;
  maxLevel: number;
  monsterName?: string;
  requiresQuest?: boolean;
  fatecharmDropRate?: number;
  fatecharm?: FatecharmItem;
}

export interface ItemPopupMerchant {
  access: string | null;
  npcId: string;
  npcName: string;
}

export interface ItemPopupOffer {
  price: number;
  resultAmount: number | null;
  currencyItemId: string | null;
  currencyItemName: string | null;
}

export type ItemPopupVendor = ItemPopupMerchant & ItemPopupOffer;

/** An offer that merchants make only during a season. */
export interface ItemPopupSeasonalOffer extends ItemPopupOffer {
  season: Season;
  merchants: ItemPopupMerchant[];
}

export interface ItemPopupQuestReward {
  questId: string;
  questName: string;
  levelRecommended: number;
  veteranLevelRecommended: number;
  seasons: readonly Season[];
}

export interface ItemPopupGatherSource {
  resourceId: string;
  resourceName: string;
  odds: GatheringOdds;
  isFishingSpot: boolean;
}

export interface ItemPopupChestSource {
  chestId: string;
  chestName: string;
  rate: number;
}

/** An item that is opened for a random reward, such as a Buried Treasure Chest. */
export interface ItemPopupContainerSource {
  itemId: string;
  itemName: string;
  rate: number;
}

export interface ItemPopupCraftSource {
  recipeId: string;
  resultAmount: number;
  materials: Array<{ itemId: string; itemName: string; amount: number }>;
}

export interface ItemPopupMergeSource {
  itemId: string;
  itemName: string;
}

export interface ItemPopupAugmentUpgradeSource {
  methodId: string;
  inputs: Array<{ itemId: string | null; itemName: string; amount: number }>;
}

export interface ItemPopupPackSource {
  itemId: string;
  itemName: string;
  resultAmount: number;
}

export interface ItemPopupTreasureMapSource {
  mapItemId: string;
  mapItemName: string;
  mapItemTooltipHtml: string | null;
  zoneName: string;
}

export interface ItemPopupTreasureDestination {
  treasureLocationId: string;
  zoneId: string;
  zoneName: string;
  rewardItemId: string | null;
  rewardItemName: string | null;
  rewardItemTooltipHtml: string | null;
}

export interface ItemPopupDetails {
  id: string;
  name: string;
  quality: number;
  canFocus: boolean;
  seasons: readonly Season[];
  tooltipHtml: string | null;
  visualAsset: Pick<
    EntityVisualAsset,
    "public_path" | "width" | "height"
  > | null;
  droppers: ItemPopupDropper[];
  altarSources: ItemPopupAltarSource[];
  vendors: ItemPopupVendor[];
  seasonalOffers: ItemPopupSeasonalOffer[];
  availableAtMarket: boolean;
  questRewards: ItemPopupQuestReward[];
  gatheringSources: ItemPopupGatherSource[];
  chestSources: ItemPopupChestSource[];
  containerSources: ItemPopupContainerSource[];
  /** Quests that hand the item over when they are accepted. */
  questProvisions: ItemPopupQuestReward[];
  /** Sources without a place or a page of their own, as sentences. */
  notes: string[];
  craftingSources: ItemPopupCraftSource[];
  mergeSources: ItemPopupMergeSource[];
  augmentUpgradeSources: ItemPopupAugmentUpgradeSource[];
  packSources: ItemPopupPackSource[];
  /** Treasure maps that lead to this item as a reward */
  treasureMapSources: ItemPopupTreasureMapSource[];
  /** Treasure location info for items that ARE treasure maps */
  treasureDestination: ItemPopupTreasureDestination | null;
}

export interface QuestPopupNpc {
  npcId: string;
  npcName: string;
  zoneName: string | null;
  isGiver: boolean;
  isTurnIn: boolean;
}

export interface QuestRewardItem {
  itemId: string;
  itemName: string;
  quality: number;
  classSpecific: string | null;
  // One of the rewards the player picks from on completion.
  choice: boolean;
  tooltipHtml: string | null;
}

export interface QuestObjective {
  type:
    | "kill"
    | "gather"
    | "have"
    | "deliver"
    | "equip"
    | "brew"
    | "find"
    | "discover";
  targetId: string | null;
  targetName: string;
  amount: number;
  quality?: number;
  tooltipHtml?: string | null;
  /** Outline of the area that completes a discovery, in map coordinates. */
  area?: [number, number][];
  zoneName?: string | null;
  /** Set when the target is redacted. The objective keeps its verb and amount. */
  redacted?: RedactedKind;
}

export interface QuestPopupDetails {
  id: string;
  name: string;
  levelRecommended: number;
  veteranLevelRecommended: number;
  displayType: string;
  isMainQuest: boolean;
  isEpicQuest: boolean;
  isAdventurerQuest: boolean;
  isRepeatable: boolean;
  seasons: readonly Season[];
  gold: number;
  exp: number;
  rewardItems: QuestRewardItem[];
  objectives: QuestObjective[];
  npcs: QuestPopupNpc[];
}

export interface ZonePopupMonster {
  id: string;
  name: string;
  level: number;
}

export interface ZonePopupAltar {
  id: string;
  name: string;
}

export interface ZonePopupRenewalSage {
  id: string;
  name: string;
  zoneId: string;
  zoneName: string;
  goldCost: number;
}

export interface ZonePopupDetails {
  bosses: ZonePopupMonster[];
  elites: ZonePopupMonster[];
  altars: ZonePopupAltar[];
  renewalSage: ZonePopupRenewalSage | null;
}

function entity<Table extends EntityTable>(
  model: AcquisitionModel,
  table: Table,
  id: unknown,
): EntityRow<Table> | undefined {
  return typeof id === "string"
    ? model.entities.get(table)?.get(id)
    : undefined;
}
function itemFields(model: AcquisitionModel, itemId: string) {
  const item = entity(model, "items", itemId);
  if (!item) throw new Error(`Missing popup item ${itemId}`);
  return {
    itemId,
    itemName: String(item.name),
    quality: Number(item.quality ?? 0),
    tooltipHtml:
      typeof item.tooltip_html === "string" ? item.tooltip_html : null,
  };
}
function results(
  model: AcquisitionModel,
  method: MethodView,
  assumptions: Partial<ProbabilityAssumptions> = {},
  itemId?: string,
): readonly ProbabilityResult[] {
  const row = model.methods.get(method.methodId);
  if (!row) throw new Error(`Missing popup method ${method.methodId}`);
  return calculateMethodProbabilities(model.rows, row, method.detail, {
    assumptions: {
      ...BASELINE_ASSUMPTIONS,
      ...assumptions,
      ...(itemId ? { questNeed: "specified" as const } : {}),
    },
    neededQuestItemIds: itemId ? new Set([itemId]) : undefined,
  });
}
function targetChance(
  values: readonly ProbabilityResult[],
  itemId: string,
  event?: ProbabilityResult["event"],
): number | null {
  const matches = values.filter(
    (r) =>
      r.target.kind === "item" &&
      r.target.itemId === itemId &&
      (!event || r.event === event),
  );
  const known = matches.flatMap((r) =>
    r.probability === null ? [] : [r.probability],
  );
  return known.length ? Math.max(...known) : null;
}
function chance(model: AcquisitionModel, method: MethodView, itemId: string) {
  const requiresQuest = onlyForQuest(model, method, itemId);
  const neededItemId = requiresQuest ? itemId : undefined;
  const assumptions: Partial<ProbabilityAssumptions> = {
    chestAccess: "key",
    // Opened chests roll with Treasure Hunter, which the item page states at 0%.
    professionFraction: method.kind === "portable_chest" ? 0 : 1,
    toolQuality: 4,
  };
  const dropRate =
    targetChance(results(model, method, assumptions, neededItemId), itemId) ??
    0;
  const fatecharmDropRate = method.probabilityFactors.includes("fatecharm")
    ? (targetChance(
        results(
          model,
          method,
          { ...assumptions, fatecharm: true },
          neededItemId,
        ),
        itemId,
      ) ?? undefined)
    : undefined;
  const fatecharm =
    fatecharmDropRate === undefined
      ? undefined
      : (monsterFatecharm(model, method) ?? undefined);
  return {
    dropRate,
    fatecharmDropRate,
    ...(fatecharm ? { fatecharm } : {}),
    requiresQuest,
  };
}
function popupDrops(
  model: AcquisitionModel,
  methods: readonly MethodView[],
  bestiaryFirst = false,
): PopupDropItem[] {
  const drops = new Map<string, PopupDropItem>();
  for (const method of methods) {
    const ids = new Set([
      ...method.outputs.flatMap((o) =>
        o.item_id && !o.withheld && o.delivery !== "quest_progress"
          ? [o.item_id]
          : [],
      ),
      ...method.probabilityResults.flatMap((r) =>
        r.target.kind === "item" && r.target.delivery !== "quest_progress"
          ? [r.target.itemId]
          : [],
      ),
    ]);
    const bestiaryIds = bestiaryItemIds(model, method);
    for (const itemId of ids) {
      const rates = chance(model, method, itemId);
      if (rates.dropRate <= 0) continue;
      const output = method.outputs.find(
        (o) => o.item_id === itemId && o.delivery !== "quest_progress",
      );
      const drop: PopupDropItem = {
        ...itemFields(model, itemId),
        ...rates,
        isBestiary: bestiaryIds.has(itemId),
        amountMin:
          output?.quantity.kind === "range"
            ? output.quantity.min
            : output?.quantity.kind === "exact"
              ? output.quantity.value
              : undefined,
        amountMax:
          output?.quantity.kind === "range"
            ? (output.quantity.max ?? undefined)
            : output?.quantity.kind === "exact"
              ? output.quantity.value
              : undefined,
      };
      const previous = drops.get(itemId);
      if (!previous || previous.dropRate < drop.dropRate)
        drops.set(itemId, drop);
    }
  }
  return [...drops.values()].sort(
    (a, b) =>
      (bestiaryFirst ? Number(b.isBestiary) - Number(a.isBestiary) : 0) ||
      b.dropRate - a.dropRate ||
      a.itemName.localeCompare(b.itemName),
  );
}
async function providerModel(provider: ProviderRef) {
  const model = await loadBrowserAcquisition({
    kind: "providers",
    providers: [provider],
  });
  return {
    model,
    methods: projectProviderMethods(model, provider),
  };
}
function altarThresholds(
  altar: Record<keyof AltarThresholds, unknown>,
): AltarThresholds {
  return {
    magic_reward_threshold: Number(altar.magic_reward_threshold),
    epic_reward_threshold: Number(altar.epic_reward_threshold),
    legendary_reward_threshold: Number(altar.legendary_reward_threshold),
  };
}
async function maxLevel(): Promise<number> {
  const [row] = await query<{ max_level: number }>(
    "SELECT max_level FROM progression_rules WHERE id=1",
  );
  if (!row) throw new Error("Missing progression_rules.max_level");
  return row.max_level;
}

/** Details for a map marker, which is a spawn, an altar monster or a monster that spawns on death. */
export async function loadMonsterPopupDetails(
  monsterId: string,
  markerId: string,
  levels: ValueRange,
  isBossOrElite = false,
): Promise<MonsterPopupDetails> {
  const placed = await query<PopupCreature>(
    "SELECT health,damage,magic_damage FROM monster_creatures WHERE spawn_id=?",
    [markerId],
  );
  const creatures = placed.length
    ? placed
    : await query<PopupCreature>(
        `SELECT health,damage,magic_damage FROM monster_creatures
         WHERE monster_id=? AND source IN ('altar','death') AND level BETWEEN ? AND ?`,
        [monsterId, levels.min, levels.max],
      );
  const [visual] = await query<{
    public_path: string;
    width: number;
    height: number;
    source_type: string;
  }>(
    "SELECT public_path,width,height,source_type FROM visual_assets WHERE domain='monster' AND entity_id=? AND kind='primary'",
    [monsterId],
  );
  const model = await loadBrowserAcquisition(
    placed.length
      ? {
          kind: "providers",
          providers: [{ kind: "monster_spawns", id: markerId }],
        }
      : { kind: "monsters", monsterIds: [monsterId] },
  );
  const loot = projectMonsterLoot(model, monsterId);
  // A presentation-only event marker is not an authored placement. Select its
  // canonical context through the event identity rather than template geometry.
  const methods = model.methodViews.has(markerId)
    ? loot.contexts.filter((method) => method.methodId === markerId)
    : placed.length
      ? loot.contexts.filter((method) =>
          method.providers.some(
            (p) => p.ref.kind === "monster_spawns" && p.ref.id === markerId,
          ),
        )
      : loot.contexts;
  return {
    drops: popupDrops(model, methods, isBossOrElite),
    health: rangeOf(creatures.map(({ health }) => health)),
    damage: rangeOf(creatures.map(({ damage }) => damage)),
    magicDamage: rangeOf(creatures.map(({ magic_damage }) => magic_damage)),
    visualAsset: visual
      ? {
          publicPath: visual.public_path,
          width: visual.width,
          height: visual.height,
          sourceType: visual.source_type,
        }
      : null,
  };
}

export async function loadNpcPopupDetails(
  npcId: string,
  spawnId: string | null,
): Promise<NpcPopupDetails> {
  const { model, methods } = await providerModel({ kind: "npcs", id: npcId });
  const [visual] = await query<{
    public_path: string;
    width: number;
    height: number;
    source_type: string;
  }>(
    "SELECT public_path,width,height,source_type FROM visual_assets WHERE domain='npc' AND entity_id=? AND kind='primary'",
    [npcId],
  );
  const quests = await query<PopupQuestInfo>(
    `SELECT DISTINCT q.id,q.name,q.level_recommended levelRecommended,
       q.veteran_level_recommended veteranLevelRecommended
     FROM npc_quest_memberships m JOIN quests q ON q.id=m.quest_id
     WHERE m.npc_id=? AND m.npc_spawn_id IS ? AND m.role='offer'
     ORDER BY q.level_recommended,q.veteran_level_recommended,q.name`,
    [npcId, spawnId],
  );
  // A vendor row is the offered item, as the trade window shows it. The game's
  // sale list can repeat an identical offer, which the popup lists once.
  const offers = new Map<string, PopupItemSoldInfo>();
  for (const method of methods) {
    if (method.kind !== "vendor") continue;
    const offeredId = String(method.detail.offered_item_id);
    const inputs = method.costGroups.flatMap((group) => group.inputs);
    const cost =
      inputs.find((input) => input.resource_kind === "item") ??
      inputs.find((input) => input.resource_kind === "gold");
    const price = cost?.amount ?? 0;
    const currencyItemId = cost?.item_id ?? null;
    const currency = entity(model, "items", currencyItemId);
    const seasons = projectMethodSeasons(model, method);
    offers.set(`${offeredId}:${price}:${currencyItemId}:${seasons.join(",")}`, {
      ...itemFields(model, offeredId),
      access: vendorAccess(
        entity(model, "npcs", npcId),
        entity(model, "items", offeredId),
      ),
      price,
      currencyItemId,
      currencyItemName: cost?.withheld
        ? "Redacted item"
        : currency
          ? String(currency.name)
          : null,
      seasons,
    });
  }
  const itemsSold = [...offers.values()].sort(
    (a, b) => b.quality - a.quality || a.itemName.localeCompare(b.itemName),
  );
  const subZones = await query<{ name: string }>(
    "SELECT zt.name FROM npc_spawns ns JOIN zone_triggers zt ON zt.id=ns.sub_zone_id WHERE ns.id=?",
    [spawnId],
  );
  return {
    quests,
    itemsSold,
    subZones: subZones.map((zone) => zone.name),
    visualAsset: visual
      ? {
          publicPath: visual.public_path,
          width: visual.width,
          height: visual.height,
          sourceType: visual.source_type,
        }
      : null,
  };
}

export async function loadChestPopupDetails(
  chestId: string,
): Promise<ChestPopupDetails> {
  const { model, methods } = await providerModel({
    kind: "chests",
    id: chestId,
  });
  return { drops: popupDrops(model, methods) };
}

async function bestRodQuality() {
  const [best] = await query<{ quality: number | null }>(
    "SELECT MAX(quality) quality FROM items WHERE weapon_category='Fishing Rod'",
  );
  return best?.quality ?? 0;
}

async function fishingOutcomes(
  model: AcquisitionModel,
  method: MethodView,
): Promise<FishingPopupOutcome[]> {
  const resource = entity(
    model,
    "gathering_resources",
    method.detail.resource_id,
  );
  if (!resource)
    throw new Error("Missing fishing resource " + method.detail.resource_id);
  const tool = entity(model, "items", resource.tool_required_id);
  const [low, high] = castScenarios(
    Number(resource.level),
    Number(tool?.quality ?? 0),
    await bestRodQuality(),
  );
  const lowResults = results(model, method, low);
  const highResults = results(model, method, high);
  const binding = model.rows.facts.acquisition_method_fishing_rules?.find(
    (row) => row.method_id === method.methodId,
  );
  const rule = model.rows.facts.loot_fishing_rules?.find(
    (row) => row.id === binding?.fishing_rule_id,
  );
  if (!rule) throw new Error(`Missing fishing rule ${method.methodId}`);
  const primary = model.entriesByPool.get(String(rule.primary_pool_id)) ?? [];
  const primaryIds = new Set(primary.map((entry) => entry.item_id));
  const ids = [...primaryIds].filter((id): id is string => id !== null);
  const outcomes: FishingPopupOutcome[] = [...ids].map((itemId) => {
    const { min, max } = chanceRange(
      deliveryChance(lowResults, itemId, "cast"),
      deliveryChance(highResults, itemId, "cast"),
    );
    const item = itemFields(model, itemId);
    return {
      ...item,
      kind: primaryIds.has(itemId) ? "primary_fish" : "fallback_fish",
      label: item.itemName,
      dropRateMin: min,
      dropRateMax: max,
    };
  });
  const tier = Number(rule.spot_tier);
  function aggregate(
    assumptions: ProbabilityAssumptions,
    kind: "trash" | "escape" | "no_catch" | "fallback_fish",
  ) {
    const fishingPercent = (assumptions.professionFraction ?? 0) * 100;
    const success = fishingSpotSuccessChance({
      rodQuality: assumptions.toolQuality ?? 0,
      fishingPercent,
      spotTier: tier,
    });
    const parameters = {
      spotDrops: primary.map((entry) => ({ probability: entry.probability })),
      fishingPercent,
      fishermanCostumePieces: assumptions.costumePieces,
      spotTier: tier,
    };
    if (kind === "no_catch") return 1 - success;
    const conditional =
      kind === "trash"
        ? fishTrashChancePerHook(parameters)
        : kind === "fallback_fish"
          ? fishLowerTierFishChancePerHook(parameters)
          : fishEscapeChancePerHook(parameters);
    return success * conditional;
  }
  for (const [kind, label] of [
    ["fallback_fish", "Any Lower-Tier Fish"],
    ["trash", "Trash Catch"],
    ["escape", "Fish Escapes"],
    ["no_catch", "No Bite"],
  ] as const) {
    const a = aggregate(low, kind),
      b = aggregate(high, kind);
    if (a > 0 || b > 0)
      outcomes.push({
        kind,
        label,
        itemId: null,
        itemName: null,
        quality: null,
        tooltipHtml: null,
        dropRateMin: Math.min(a, b),
        dropRateMax: Math.max(a, b),
      });
  }
  return outcomes;
}

export async function loadGatheringPopupDetails(
  resourceId: string,
): Promise<GatheringPopupDetails> {
  const spawns = await query<{ id: string }>(
    "SELECT id FROM gathering_resource_spawns WHERE id=? OR resource_id=? ORDER BY id",
    [resourceId, resourceId],
  );
  const model = await loadBrowserAcquisition({
    kind: "providers",
    providers: spawns.map(({ id }) => ({ kind: "resource_spawns", id })),
  });
  const methods = [...model.methodViews.values()].filter(
    (method) => method.kind === "gather",
  );
  const fishing = methods.find((method) => method.ruleId === "fishing");
  if (fishing)
    return {
      drops: [],
      fishingOutcomes: await fishingOutcomes(model, fishing),
    };
  const drops: GatheringPopupDetails["drops"] = [];
  for (const method of methods) {
    const reference = gatheringReference(model, method);
    const given = (delivery: string) =>
      delivery === "inventory" || delivery === "quest_progress";
    const ids = new Set(
      method.outputs.flatMap((o) =>
        o.item_id && !o.withheld && given(o.delivery) ? [o.item_id] : [],
      ),
    );
    for (const result of method.probabilityResults)
      if (result.target.kind === "item" && given(result.target.delivery))
        ids.add(result.target.itemId);
    for (const id of ids) {
      if (onlyForQuest(model, method, id)) continue;
      const quantity = method.outputs.find(
        (o) => o.item_id === id && !o.withheld && given(o.delivery),
      )?.quantity;
      drops.push({
        ...itemFields(model, id),
        odds: reference(id),
        amountMin:
          quantity?.kind === "range"
            ? quantity.min
            : quantity?.kind === "exact"
              ? quantity.value
              : undefined,
        amountMax:
          quantity?.kind === "range"
            ? (quantity.max ?? undefined)
            : quantity?.kind === "exact"
              ? quantity.value
              : undefined,
      });
    }
  }
  return { drops };
}

const ALTAR_TIERS = ["common", "magic", "epic", "legendary"] as const;

export async function loadAltarPopupDetails(
  altarId: string,
): Promise<AltarPopupDetails> {
  const { model, methods } = await providerModel({
    kind: "altars",
    id: altarId,
  });
  const altar = entity(model, "altars", altarId);
  if (!altar) return { rewards: [], bossDrops: [], finalMonsterIds: [] };
  const level = await maxLevel();
  const final = methods.filter(
    (method) =>
      method.kind === "kill" && method.detail.event_kind === "altar_final",
  );
  const rewardIds = new Set(
    ALTAR_TIERS.map((tier) => altar[`reward_${tier}_id`]),
  );
  const rewards: PopupAltarReward[] = [];
  for (const tier of ALTAR_TIERS) {
    const itemId = altar[`reward_${tier}_id`];
    if (typeof itemId !== "string") continue;
    const rates = final
      .map((method) => targetChance(results(model, method, {}, itemId), itemId))
      .filter((rate): rate is number => rate !== null && rate > 0);
    if (!rates.length) continue;
    rewards.push({
      tier,
      ...altarThresholds(altar),
      maxLevel: level,
      ...itemFields(model, itemId),
      dropRate: Math.max(...rates),
    });
  }
  const finalMonsterIds = [
    ...new Set(final.map((method) => String(method.detail.monster_id))),
  ];
  const bossDrops = finalMonsterIds.flatMap((monsterId) => {
    const monster = entity(model, "monsters", monsterId);
    if (!monster || (!monster.is_boss && !monster.is_elite)) return [];
    const drops = popupDrops(
      model,
      final.filter((method) => method.detail.monster_id === monsterId),
      true,
    ).filter((drop) => drop.isBestiary && !rewardIds.has(drop.itemId));
    return drops.length
      ? [{ monsterId, monsterName: String(monster.name), drops }]
      : [];
  });
  return { rewards, bossDrops, finalMonsterIds };
}

export async function loadAltarBasicInfo(
  altarId: string,
): Promise<AltarBasicInfo | null> {
  const [altar] = await query<AltarBasicInfo>(
    "SELECT a.id,a.name,a.zone_id zoneId,z.name zoneName FROM altars a LEFT JOIN zones z ON z.id=a.zone_id WHERE a.id=?",
    [altarId],
  );
  return altar ?? null;
}

/** A row per monster, over the spawns and loot zones that its page lists apart. */
function itemDroppers(sources: ItemSources): ItemPopupDropper[] {
  const droppers = new Map<string, ItemPopupDropper>();
  for (const source of sources.monsters) {
    if (source.altar_id) continue;
    const row: ItemPopupDropper = {
      monsterId: source.monster_id,
      monsterName: source.monster_name,
      levelMin: source.monster_level_min,
      levelMax: source.monster_level_max,
      isBoss: source.is_boss,
      isFabled: source.is_fabled,
      isElite: source.is_elite,
      ...monsterRates(source),
      seasons: source.seasons,
    };
    const previous = droppers.get(row.monsterId);
    droppers.set(
      row.monsterId,
      previous
        ? {
            ...(previous.dropRate < row.dropRate ? row : previous),
            levelMin: Math.min(previous.levelMin, row.levelMin),
            levelMax: Math.max(previous.levelMax, row.levelMax),
            seasons:
              previous.seasons.length && row.seasons.length
                ? bySeasonOrder([...previous.seasons, ...row.seasons])
                : [],
          }
        : row,
    );
  }
  return [...droppers.values()].sort(
    (a, b) => b.dropRate - a.dropRate || a.levelMin - b.levelMin,
  );
}

function monsterRates(source: MonsterSource) {
  return {
    dropRate: source.per_kill_chance ?? source.drop_rate,
    fatecharmDropRate: source.per_kill_chance_with_fatecharm,
    fatecharm: source.fatecharm,
    requiresQuest: source.quest_only,
  };
}

/** The tier rewards of altars, then what the final monster of an altar drops itself. */
function itemAltarSources(
  model: AcquisitionModel,
  sources: ItemSources,
  maxLevel: number,
): ItemPopupAltarSource[] {
  const rows = new Map<string, ItemPopupAltarSource>();
  const add = (row: ItemPopupAltarSource) => {
    const key = JSON.stringify([row.altarId, row.tier, row.monsterName]);
    const previous = rows.get(key);
    if (!previous || previous.dropRate < row.dropRate) rows.set(key, row);
  };
  for (const source of sources.altars)
    add({
      altarId: source.altar_id,
      altarName: source.altar_name,
      altarType: source.altar_type,
      tier: source.reward_tier,
      ...altarThresholds(source),
      maxLevel,
      dropRate: source.drop_rate,
    });
  for (const source of sources.monsters) {
    const altar = entity(model, "altars", source.altar_id);
    if (altar)
      add({
        altarId: altar.id,
        altarName: altar.name,
        altarType: altar.type,
        tier: null,
        ...altarThresholds(altar),
        maxLevel,
        ...monsterRates(source),
        monsterName: source.monster_name,
      });
  }
  return [...rows.values()];
}

/** The first row of each group, for lists that name a place or a quest once. */
function firstOfEach<Row>(
  rows: readonly Row[],
  key: (row: Row) => string,
): Row[] {
  const seen = new Set<string>();
  return rows.filter((row) => !seen.has(key(row)) && seen.add(key(row)));
}

function merchant(
  row: Pick<
    VendorSource,
    "npc_id" | "npc_name" | "required_faction" | "required_reputation_tier"
  >,
): ItemPopupMerchant {
  return {
    npcId: row.npc_id,
    npcName: row.npc_name,
    access: standingRequirement(
      row.required_reputation_tier,
      row.required_faction,
    ),
  };
}

function itemQuests(
  sources: ItemSources,
  type: QuestSource["source_type"],
): ItemPopupQuestReward[] {
  return firstOfEach(
    sources.quests.filter((quest) => quest.source_type === type),
    (quest) => quest.quest_id,
  ).map((quest) => ({
    questId: quest.quest_id,
    questName: quest.quest_name,
    levelRecommended: quest.quest_level_recommended,
    veteranLevelRecommended: quest.quest_veteran_level_recommended,
    seasons: quest.seasons,
  }));
}

export async function loadItemPopupDetails(
  itemId: string,
  selectionModel?: AcquisitionModel,
): Promise<ItemPopupDetails | null> {
  const model =
    selectionModel ??
    (await loadBrowserAcquisition({
      kind: "items",
      itemIds: [itemId],
    }));
  const item = entity(model, "items", itemId);
  if (!item) return null;
  const { methods } = projectItemSources(model, itemId);
  const sources = itemSourcesFromModel(
    model,
    itemId,
    methods.some((method) => method.ruleId === "fishing")
      ? await bestRodQuality()
      : 0,
  );
  const use = projectItemUsages(model, itemId).find(
    (use) => use.method?.kind === "treasure_dig",
  );
  const destination = entity(
    model,
    "treasure_locations",
    use?.method?.detail.treasure_location_id,
  );
  const rewardId = use?.method?.outputs.find(
    (output) => output.item_id && !output.withheld,
  )?.item_id;
  const reward = entity(model, "items", rewardId);
  const zone = entity(model, "zones", destination?.zone_id);
  const [classes] = await query<{ count: number }>(
    "SELECT COUNT(*) AS count FROM classes",
  );
  const [visualAsset] = await query<
    NonNullable<ItemPopupDetails["visualAsset"]>
  >(
    "SELECT public_path,width,height FROM visual_assets WHERE domain='item' AND entity_id=? AND kind='icon'",
    [itemId],
  );
  return {
    id: item.id,
    name: item.name,
    quality: item.quality ?? 0,
    tooltipHtml: item.tooltip_html,
    visualAsset: visualAsset ?? null,
    canFocus: itemMapLocations(model, itemId).length > 0,
    seasons: projectItemSeasons(model, itemId),
    droppers: itemDroppers(sources),
    altarSources: itemAltarSources(model, sources, await maxLevel()),
    vendors: sources.vendors
      .map((row) => ({
        ...merchant(row),
        price: row.price,
        resultAmount: row.amount ?? null,
        currencyItemId: row.currency_item_id,
        currencyItemName: row.currency_item_name,
      }))
      .sort((a, b) => a.npcName.localeCompare(b.npcName)),
    seasonalOffers: sources.seasonal.map((row) => ({
      season: row.season,
      price: row.price,
      resultAmount: row.amount,
      currencyItemId: row.currency_item_id,
      currencyItemName: row.currency_item_name,
      merchants: row.merchants
        .map(merchant)
        .sort((a, b) => a.npcName.localeCompare(b.npcName)),
    })),
    availableAtMarket: sources.market.length > 0,
    questRewards: itemQuests(sources, "reward"),
    questProvisions: itemQuests(sources, "provided"),
    gatheringSources: firstOfEach(
      sources.gathers.filter(
        ({ odds }) => !(odds.kind === "fishing" && odds.max === 0),
      ),
      (row) => row.resource_id,
    ).map((row) => ({
      resourceId: row.resource_id,
      resourceName: row.resource_name,
      odds: row.odds,
      isFishingSpot: row.is_fishing_spot,
    })),
    chestSources: firstOfEach(sources.chests, (row) => row.chest_id).map(
      (row) => ({
        chestId: row.chest_id,
        chestName: row.zone_name ? `Chest (${row.zone_name})` : "Chest",
        rate: row.actual_drop_chance,
      }),
    ),
    containerSources: sources.chestItems.map((row) => ({
      itemId: row.chest_item_id,
      itemName: row.chest_name,
      rate: row.open_chance,
    })),
    notes: [
      ...acquisitionNotes(model, itemId, classes.count),
      ...serviceNotes(model, methods),
    ],
    // Like the page, leave out a recipe or a merge that needs a redacted item.
    craftingSources: sources.recipes
      .filter(({ materials }) => materials.every((row) => row.item_id))
      .map((row) => ({
        recipeId: row.recipe_id,
        resultAmount: row.result_amount,
        materials: row.materials.map((material) => ({
          itemId: material.item_id,
          itemName: material.item_name,
          amount: material.amount,
        })),
      })),
    mergeSources: firstOfEach(
      [
        ...sources.fragments.flatMap((row) =>
          row.fragment_item_id
            ? [
                {
                  itemId: row.fragment_item_id,
                  itemName: row.fragment_item_name,
                },
              ]
            : [],
        ),
        ...sources.merges
          .filter((row) => row.component_item_ids.every(Boolean))
          .flatMap((row) =>
            row.component_item_ids.map((itemId, index) => ({
              itemId,
              itemName: row.component_item_names[index],
            })),
          ),
      ],
      (row) => row.itemId,
    ),
    augmentUpgradeSources: sources.augmentUpgrades.map((row) => ({
      methodId: row.method_id,
      inputs: row.inputs.map((input) => ({
        itemId: input.item_id,
        itemName: input.item_name,
        amount: input.amount,
      })),
    })),
    packSources: sources.packs.map((row) => ({
      itemId: row.pack_item_id,
      itemName: row.pack_item_name,
      resultAmount: row.amount,
    })),
    treasureMapSources: sources.treasureMaps.map((row) => ({
      mapItemId: row.map_item_id,
      mapItemName: row.map_item_name,
      mapItemTooltipHtml:
        entity(model, "items", row.map_item_id)?.tooltip_html ?? null,
      zoneName: row.zone_name,
    })),
    treasureDestination:
      destination && zone
        ? {
            treasureLocationId: destination.id,
            zoneId: zone.id,
            zoneName: zone.name,
            rewardItemId: rewardId ?? null,
            rewardItemName: reward?.name ?? null,
            rewardItemTooltipHtml: reward?.tooltip_html ?? null,
          }
        : null,
  };
}

export async function loadQuestPopupDetails(
  questId: string,
): Promise<QuestPopupDetails | null> {
  return (await loadQuestPopupDetailsBatch([questId])).get(questId) ?? null;
}

export async function loadQuestPopupDetailsBatch(
  questIds: readonly string[],
): Promise<ReadonlyMap<string, QuestPopupDetails>> {
  const ids = [...new Set(questIds)];
  const result = new Map<string, QuestPopupDetails>();
  if (!ids.length) return result;
  const model = await loadBrowserAcquisition({
    kind: "requirements",
    entities: ids.map((id) => ({ kind: "quest", id })),
  });
  const npcsByQuest = new Map<string, QuestPopupNpc[]>();
  for (let offset = 0; offset < ids.length; offset += 200) {
    const batch = ids.slice(offset, offset + 200);
    const memberships = await query<{
      quest_id: string;
      npc_id: string;
      name: string;
      role: string;
      zone_name: string | null;
    }>(
      `SELECT DISTINCT m.quest_id,m.npc_id,n.name,m.role,z.name zone_name FROM npc_quest_memberships m JOIN npcs n ON n.id=m.npc_id LEFT JOIN npc_spawns ns ON ns.id=m.npc_spawn_id LEFT JOIN zones z ON z.id=ns.zone_id WHERE m.quest_id IN (${batch.map(() => "?").join(",")}) ORDER BY n.name,z.name,m.role`,
      batch,
    );
    for (const row of memberships) {
      const npcs = npcsByQuest.get(row.quest_id) ?? [];
      let npc = npcs.find((n) => n.npcId === row.npc_id);
      if (!npc) {
        npc = {
          npcId: row.npc_id,
          npcName: row.name,
          zoneName: row.zone_name,
          isGiver: false,
          isTurnIn: false,
        };
        npcs.push(npc);
      }
      if (row.role === "offer") npc.isGiver = true;
      if (row.role === "complete") npc.isTurnIn = true;
      npcsByQuest.set(row.quest_id, npcs);
    }
  }
  const childTables: Record<string, string> = {
    item: "quest_objective_items",
    monster: "quest_objective_monsters",
    location: "quest_objective_locations",
    brew: "quest_objective_brews",
  };
  const children = Object.fromEntries(
    Object.entries(childTables).map(([kind, table]) => [
      kind,
      new Map((model.rows.facts[table] ?? []).map((row) => [row.id, row])),
    ]),
  );
  const objectivesByQuest = new Map<string, QuestObjective[]>();
  for (const objective of [...(model.rows.facts.quest_objectives ?? [])].sort(
    (a, b) => Number(a.ordinal) - Number(b.ordinal),
  )) {
    const kind = String(objective.kind);
    // Source: server-scripts/UIQuestTracking.cs:LateUpdate,AddMapObjective — questLocation and finishQuestLocation only place the tracker mark, the arrow and the local map's cross in the player's zone, so they are not quest steps.
    if (objective.role === "tracking_location") continue;
    const child = children[kind]?.get(objective.id);
    if (!child)
      throw new Error(`Missing quest objective detail ${objective.id}`);
    const targetId =
      typeof child.item_id === "string"
        ? child.item_id
        : typeof child.monster_id === "string"
          ? child.monster_id
          : null;
    const item =
      kind === "monster" ? undefined : entity(model, "items", targetId);
    const target =
      kind === "monster" ? entity(model, "monsters", targetId) : item;
    const quest = entity(model, "quests", objective.quest_id);
    const zone = entity(model, "zones", child.zone_id);
    const subZone = entity(model, "zone_triggers", child.sub_zone_id);
    const role = String(objective.role);
    const type: QuestObjective["type"] =
      kind === "monster"
        ? "kill"
        : kind === "location"
          ? "discover"
          : kind === "brew"
            ? "brew"
            : role === "gather_counter"
              ? "gather"
              : role === "equipped"
                ? "equip"
                : quest?.remove_items_on_complete
                  ? "deliver"
                  : "have";
    const objectives = objectivesByQuest.get(String(objective.quest_id)) ?? [];
    if (objective.withheld) {
      const redacted: RedactedKind =
        kind === "monster"
          ? "monster"
          : kind === "location"
            ? "location"
            : "item";
      objectives.push({
        type,
        targetId: null,
        targetName: redactedLabel(redacted),
        amount: objective.amount === null ? 1 : Number(objective.amount),
        redacted,
      });
      objectivesByQuest.set(String(objective.quest_id), objectives);
      continue;
    }
    objectives.push({
      type,
      targetId,
      targetName: String(
        target?.name ??
          subZone?.name ??
          zone?.name ??
          child.discovered_location ??
          child.tracking_quest_location ??
          "Location",
      ),
      amount: objective.amount === null ? 1 : Number(objective.amount),
      quality: item?.quality ?? 0,
      tooltipHtml: item?.tooltip_html ?? null,
      zoneName:
        subZone && subZone.name !== zone?.name
          ? String(zone?.name ?? "")
          : null,
      area: triggerAreaRing(child),
    });
    objectivesByQuest.set(String(objective.quest_id), objectives);
  }
  const classNames = (
    await query<{ name: string }>("SELECT name FROM classes")
  ).map((row) => row.name);
  for (const questId of ids) {
    const quest = entity(model, "quests", questId);
    if (!quest) continue;
    const rewardItems: QuestRewardItem[] = [];
    const methods = [...model.methodViews.values()].filter(
      (method) =>
        method.kind === "quest_complete" && method.detail.quest_id === questId,
    );
    for (const method of methods)
      for (const output of method.outputs) {
        if (
          !output.item_id ||
          output.withheld ||
          output.delivery === "quest_progress"
        )
          continue;
        const slot = model.rows.facts.quest_reward_slots?.find(
          (row) =>
            row.quest_id === questId && row.ordinal === output.condition_slot,
        );
        if (slot?.class_withheld) continue;
        const classRow = entity(model, "classes", slot?.class_id);
        const classSpecific =
          slot?.slot_kind === "class" ? String(classRow?.name) : null;
        const fields = itemFields(model, output.item_id);
        rewardItems.push({
          ...fields,
          classSpecific,
          choice: slot?.slot_kind === "choice",
        });
      }
    const objectives = objectivesByQuest.get(questId) ?? [];
    const npcs = npcsByQuest.get(questId) ?? [];
    if (NPC_VISIT_VERBS[String(quest.display_type)])
      for (const npc of npcs.filter((npc) => npc.isTurnIn))
        objectives.push({
          type: "find",
          targetId: npc.npcId,
          targetName: npc.npcName,
          amount: 1,
        });
    result.set(questId, {
      id: quest.id,
      name: String(quest.name),
      levelRecommended: Number(quest.level_recommended),
      veteranLevelRecommended: Number(quest.veteran_level_recommended),
      displayType: String(quest.display_type),
      isMainQuest: Boolean(quest.is_main_quest),
      isEpicQuest: Boolean(quest.is_epic_quest),
      isAdventurerQuest: Boolean(quest.is_adventurer_quest),
      isRepeatable: Boolean(quest.is_repeatable),
      seasons: [
        ...new Set(
          methods.flatMap((method) => projectMethodSeasons(model, method)),
        ),
      ],
      gold: Number(quest.reward_gold ?? 0),
      exp: Number(quest.reward_experience ?? 0),
      objectives,
      rewardItems: shareRewardsGivenToEveryClass(rewardItems, classNames, {
        key: (item) => item.itemId,
        className: (item) => item.classSpecific,
        shared: (item) => ({ ...item, classSpecific: null }),
      }),
      npcs,
    });
  }
  return result;
}

export async function loadZonePopupDetails(
  zoneId: string,
): Promise<ZonePopupDetails> {
  const monsters = await query<
    ZonePopupMonster & { is_boss: number; is_elite: number }
  >(
    `SELECT m.id,m.name,MIN(ms.level) level,m.is_boss,m.is_elite
     FROM monster_spawns ms JOIN monsters m ON m.id=ms.monster_id
     WHERE ms.zone_id=? AND (m.is_boss=1 OR m.is_elite=1)
     GROUP BY m.id ORDER BY level,m.name`,
    [zoneId],
  );
  const altars = await query<ZonePopupAltar>(
    "SELECT id,name FROM altars WHERE zone_id=? ORDER BY name",
    [zoneId],
  );
  const [sage] = await query<ZonePopupRenewalSage>(
    `SELECT n.id,n.name,ns.zone_id zoneId,z.name zoneName,n.gold_required_respawn_dungeon goldCost FROM npcs n JOIN npc_spawns ns ON ns.npc_id=n.id JOIN zones z ON z.id=ns.zone_id JOIN zones dz ON dz.zone_id=n.respawn_dungeon_id WHERE dz.id=? ORDER BY n.id,ns.id LIMIT 1`,
    [zoneId],
  );
  return {
    bosses: monsters.filter((monster) => monster.is_boss),
    elites: monsters.filter((monster) => monster.is_elite && !monster.is_boss),
    altars,
    renewalSage: sage ?? null,
  };
}
