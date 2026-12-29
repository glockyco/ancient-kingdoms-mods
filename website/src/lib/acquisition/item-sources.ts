import { gatheringReference } from "./gathering.ts";
import {
  projectItemSources,
  projectItemSeasons,
  projectMethodSeasons,
  spawnVariant,
} from "./projections.ts";
import { BASELINE_ASSUMPTIONS, calculateMethodProbabilities } from "./rules.ts";
import type {
  AcquisitionModel,
  EntityRow,
  EntityTable,
  InputRow,
  MethodKind,
  MethodView,
  OutputView,
  ProbabilityAssumptions,
  ProbabilityResult,
} from "./types.ts";
import { SEASON_ORDER, type Season } from "#lib/data/seasonal-events.ts";
import { huntGrounds } from "#lib/queries/hunt-grounds.ts";
import type { ItemSources } from "#lib/types/item-sources.ts";
import { monsterFatecharm } from "#lib/utils/fatecharm.ts";
import { rangeOf } from "#lib/utils/respawn.ts";
import { vendorStanding } from "#lib/utils/vendor-standing.ts";

export function sourceEntity<Table extends EntityTable>(
  model: AcquisitionModel,
  table: Table,
  id: unknown,
): EntityRow<Table> | undefined {
  return model.entities.get(table)?.get(String(id));
}
const num = <Row>(
  row: Row | undefined,
  key: keyof Row,
  fallback = 0,
): number => {
  const value = row?.[key];
  return typeof value === "number" ? value : fallback;
};
const str = <Row>(
  row: Row | undefined,
  key: keyof Row,
  fallback = "",
): string => {
  const value = row?.[key];
  return typeof value === "string" ? value : fallback;
};
const unique = <T>(rows: T[]): T[] => [
  ...new Map(rows.map((row) => [JSON.stringify(row), row])).values(),
];
// The rewards a quest offers instead of this item, which the player gives up by choosing it.
function otherRewardChoices(
  model: AcquisitionModel,
  questId: string,
  itemId: string,
): string[] {
  const choices = (model.rows.facts.quest_reward_slots ?? []).filter(
    (slot) => slot.quest_id === questId && slot.slot_kind === "choice",
  );
  if (!choices.some((slot) => slot.item_id === itemId)) return [];
  const others = choices
    .filter((slot) => slot.item_id !== itemId)
    .map((slot) =>
      slot.item_withheld
        ? "a redacted item"
        : str(sourceEntity(model, "items", slot.item_id), "name"),
    );
  return others.length ? [`Choose instead of ${others.join(" or ")}`] : [];
}
export function itemProbability(
  results: readonly ProbabilityResult[],
  itemId: string,
  event?: ProbabilityResult["event"],
): number | null {
  const result = results.find(
    (result) =>
      result.target.kind === "item" &&
      result.target.itemId === itemId &&
      (!event || result.event === event),
  );
  return result?.probability ?? null;
}

function configuredRate(
  model: AcquisitionModel,
  method: MethodView,
  itemId: string,
): number {
  if (method.ruleId === "fishing") {
    const binding = model.rows.facts.acquisition_method_fishing_rules?.find(
      (row) => row.method_id === method.methodId,
    );
    const rule = model.rows.facts.loot_fishing_rules?.find(
      (row) => row.id === binding?.fishing_rule_id,
    );
    return (
      (model.entriesByPool.get(String(rule?.primary_pool_id)) ?? []).find(
        (entry) => entry.item_id === itemId,
      )?.probability ?? 0
    );
  }
  const pools = model.rows.methodPools.filter(
    (binding) => binding.method_id === method.methodId,
  );
  for (const pool of pools) {
    const entries = model.entriesByPool.get(String(pool.pool_id)) ?? [];
    const entry = entries.find((entry) => entry.item_id === itemId);
    if (entry) return entry.probability;
  }
  return itemProbability(method.probabilityResults, itemId) ?? 1;
}

/**
 * Whether a kill awards the item as an altar's tiered reward. An altar boss's own
 * loot pool has no reward tier and is listed like any other monster drop.
 */
export function isAltarTierReward(method: MethodView, itemId: string): boolean {
  return (
    method.kind === "kill" &&
    method.detail.event_kind === "altar_final" &&
    method.outputs.some(
      (output) => output.item_id === itemId && output.condition_slot !== null,
    )
  );
}

/** Zones of the method's providers, sorted by name. */
function methodZones(
  model: AcquisitionModel,
  method: MethodView,
): ItemSources["monsters"][number]["zones"] {
  const zones = new Map<string, string>();
  for (const provider of method.providers) {
    const kind = provider.ref.kind;
    const zoneId =
      provider.location?.zoneId ??
      (kind === "monster_spawns" || kind === "altars"
        ? sourceEntity(model, kind, provider.ref.id)?.zone_id
        : undefined);
    const zone = sourceEntity(model, "zones", zoneId);
    if (zone) zones.set(String(zone.id), str(zone, "name"));
  }
  return [...zones]
    .map(([zone_id, zone_name]) => ({ zone_id, zone_name }))
    .sort((a, b) => a.zone_name.localeCompare(b.zone_name));
}

function monsterRow(
  model: AcquisitionModel,
  method: MethodView,
  itemId: string,
  rate: number,
): ItemSources["monsters"][number] | null {
  const detail = method.detail;
  const monster = sourceEntity(model, "monsters", detail.monster_id);
  if (!monster) return null;
  const levels =
    detail.event_kind === "authored"
      ? method.providers.flatMap((provider) => {
          const spawn =
            provider.ref.kind === "monster_spawns"
              ? sourceEntity(model, "monster_spawns", provider.ref.id)
              : undefined;
          return typeof spawn?.level === "number" ? [spawn.level] : [];
        })
      : [];
  const row: ItemSources["monsters"][number] = {
    item_id: itemId,
    monster_id: monster.id,
    monster_name: monster.name,
    monster_level_min: num(monster, "level_min"),
    monster_level_max: num(monster, "level_max"),
    is_boss: Boolean(detail.is_boss),
    is_fabled: Boolean(monster.is_fabled),
    is_elite: Boolean(detail.is_elite),
    drop_rate: rate,
    seasons: projectMethodSeasons(model, method),
    zones: methodZones(model, method),
  };
  if (onlyForQuest(model, method, itemId)) row.quest_only = true;
  if (detail.event_kind === "altar_final")
    row.altar_id = String(detail.altar_id);
  if (detail.is_hunt && !detail.is_boss) {
    const grounds = huntGrounds(model, method);
    row.hunt = {
      placement: grounds.find((g) => g.placement)?.placement ?? null,
      boosted: (
        model.entriesByPool.get(String(detail.loot_pool_id)) ?? []
      ).some((e) => e.item_id === itemId && Number(e.quality) > 0),
    };
  }
  if (detail.event_kind === "authored" && !row.hunt) {
    row.spawnIds = method.providers.flatMap(({ ref }) =>
      ref.kind === "monster_spawns" ? [String(ref.id)] : [],
    );
    const variants = row.spawnIds.map((id) => spawnVariant(model, id));
    const seconds = rangeOf(
      variants.map((variant) => Number(variant.respawn_time)),
    );
    if (monster.does_respawn && seconds.max > 0) {
      row.schedule = {
        seconds,
        chance: rangeOf(
          variants.map((variant) => Number(variant.respawn_probability)),
        ),
        start: num(monster, "spawn_time_start"),
        end: num(monster, "spawn_time_end"),
      };
    }
  }
  if (levels.length) {
    row.monster_level_min = Math.min(...levels);
    row.monster_level_max = Math.max(...levels);
  }
  return row;
}

export function augmentUpgradeTransformation(
  model: AcquisitionModel,
  method: MethodView,
): ItemSources["augmentUpgrades"][number] {
  const output = method.outputs[0];
  return {
    method_id: method.methodId,
    result_item_id: output?.withheld ? null : (output?.item_id ?? null),
    result_item_name: output?.withheld
      ? "Redacted item"
      : str(sourceEntity(model, "items", output?.item_id), "name"),
    result_amount: output?.amount_min ?? 1,
    inputs: method.costGroups
      .flatMap((group) => group.inputs)
      .filter((input) => input.resource_kind === "item")
      .map((input) => ({
        item_id: input.withheld ? null : input.item_id,
        item_name: input.withheld
          ? "Redacted item"
          : str(sourceEntity(model, "items", input.item_id), "name"),
        amount: input.amount,
        role: input.role,
      })),
  };
}

/** The chance of the item when a method runs once, with a quest that needs it active. */
function targetChance(
  model: AcquisitionModel,
  method: MethodView,
  itemId: string,
  assumptions: Partial<ProbabilityAssumptions> = {},
): number | null {
  return itemProbability(
    calculateMethodProbabilities(
      model.rows,
      model.methods.get(method.methodId)!,
      method.detail,
      {
        assumptions: {
          ...BASELINE_ASSUMPTIONS,
          questNeed: "specified",
          ...assumptions,
        },
        neededQuestItemIds: new Set([itemId]),
        itemIds: new Set([itemId]),
      },
    ),
    itemId,
  );
}

/** The pools that a method rolls, with the pools inside them. */
function lootPools(model: AcquisitionModel, method: MethodView): Set<string> {
  const pools = new Set(
    model.rows.methodPools
      .filter((binding) => binding.method_id === method.methodId)
      .map((binding) => String(binding.pool_id)),
  );
  if (typeof method.detail.loot_pool_id === "string")
    pools.add(method.detail.loot_pool_id);
  for (const pool of pools)
    for (const entry of model.entriesByPool.get(pool) ?? [])
      if (entry.child_pool_id) pools.add(entry.child_pool_id);
  return pools;
}

/** Whether the method only rolls the item for a player whose quest needs it. */
export function onlyForQuest(
  model: AcquisitionModel,
  method: MethodView,
  itemId: string,
): boolean {
  const gates = [...lootPools(model, method)].flatMap((pool) =>
    (model.entriesByPool.get(pool) ?? [])
      .filter((entry) => entry.item_id === itemId)
      .map((entry) => entry.quest_gate),
  );
  return gates.length > 0 && !gates.includes("none");
}

const ALTAR_TIERS = ["common", "magic", "epic", "legendary"] as const;

interface Source {
  model: AcquisitionModel;
  itemId: string;
  bestRodQuality: number;
  method: MethodView;
  /** What the method delivers of the item. A pack or a recipe for one delivers its contents instead. */
  output: OutputView | undefined;
  inputs: readonly InputRow[];
  seasons: readonly Season[];
  rows: ItemSources;
}

/** The price of an offer, in an item if it asks for one and otherwise in gold. */
function offerPrice({ model, inputs }: Source) {
  const currency = inputs.find((input) => input.resource_kind === "item");
  const gold = inputs.find((input) => input.resource_kind === "gold");
  return {
    price: currency?.amount ?? gold?.amount ?? 0,
    currency_item_id: currency?.withheld ? null : (currency?.item_id ?? null),
    currency_item_name: currency ? inputName(model, currency) : null,
  };
}

function inputName(model: AcquisitionModel, input: InputRow): string {
  if (input.withheld) return "Redacted item";
  if (input.resource_kind === "gold") return "Gold";
  return str(sourceEntity(model, "items", input.item_id), "name");
}

function readKill(source: Source) {
  if (isAltarTierReward(source.method, source.itemId)) readAltarTier(source);
  else readDrop(source);
}

function readAltarTier({ model, method, itemId, rows }: Source) {
  const altar = sourceEntity(model, "altars", method.detail.altar_id);
  if (!altar) return;
  const chance = itemProbability(method.probabilityResults, itemId);
  const tiers = new Set(
    method.outputs.flatMap((output) =>
      output.item_id === itemId && output.condition_slot !== null
        ? [output.condition_slot]
        : [],
    ),
  );
  const thresholds = [
    1,
    num(altar, "magic_reward_threshold"),
    num(altar, "epic_reward_threshold"),
    num(altar, "legendary_reward_threshold"),
  ];
  for (const tier of tiers)
    rows.altars.push({
      item_id: itemId,
      altar_id: altar.id,
      altar_name: altar.name,
      altar_type: str(altar, "type"),
      zone_id: str(altar, "zone_id"),
      zone_name: str(sourceEntity(model, "zones", altar.zone_id), "name"),
      reward_tier: ALTAR_TIERS[tier],
      drop_rate: chance ?? configuredRate(model, method, itemId),
      min_level_plus_veteran: thresholds[tier],
      min_level: num(altar, "min_level_required", 1),
      min_veteran_points: 0,
      magic_reward_threshold: thresholds[1],
      epic_reward_threshold: thresholds[2],
      legendary_reward_threshold: thresholds[3],
      final_wave_boss_id: String(method.detail.monster_id),
      final_wave_boss_name: str(
        sourceEntity(model, "monsters", method.detail.monster_id),
        "name",
      ),
    });
}

function readDrop({ model, method, itemId, rows }: Source) {
  const row = monsterRow(
    model,
    method,
    itemId,
    configuredRate(model, method, itemId),
  );
  if (!row) return;
  const chance = targetChance(model, method, itemId);
  if (row.is_boss) {
    row.per_kill_chance = chance ?? undefined;
    const fatecharm = monsterFatecharm(model, method);
    if (fatecharm) row.fatecharm = fatecharm;
    if (method.probabilityFactors.includes("fatecharm"))
      row.per_kill_chance_with_fatecharm =
        targetChance(model, method, itemId, { fatecharm: true }) ?? undefined;
  } else if (chance !== null) row.drop_rate = chance;
  // Source: server-scripts/Monster.cs:OnDeath — normal drops roll independently per eligible kill.
  if (
    chance !== null &&
    !row.is_boss &&
    !row.hunt &&
    !row.seasons.length &&
    !method.probabilityFactors.length &&
    chance > 0 &&
    chance <= 1
  )
    row.repeatableChance = chance;
  rows.monsters.push(row);
}

function readVendor(source: Source) {
  const { model, method, itemId, output, seasons, rows } = source;
  const npc = sourceEntity(model, "npcs", method.detail.npc_id);
  if (!npc) return;
  const offered = sourceEntity(model, "items", method.detail.offered_item_id);
  const faction = str(npc, "faction") || null;
  const standing = vendorStanding(npc, offered);
  const offer = {
    ...offerPrice(source),
    npc_id: npc.id,
    npc_name: npc.name,
    required_faction: standing ? faction : null,
    required_reputation_tier: standing || null,
  };
  if (!seasons.length) {
    rows.vendors.push({
      ...offer,
      item_id: itemId,
      zones: methodZones(model, method),
      // Source: server-scripts/AmbientWorldPopulation.cs:Spawn — an ambient NPC is copied into the open world around players and has no spawn of its own.
      roams: npc.rolled_level_min != null,
      npc_faction: faction,
      is_faction_vendor: standing > 0,
      amount: output?.amount_min ?? undefined,
      required_reputation_name:
        standing === num(offered, "faction_required_to_buy")
          ? str(offered, "faction_required_tier_name") || null
          : null,
    });
    return;
  }
  // One row per season and price: every repair merchant makes the same offer.
  const { npc_id, npc_name, required_faction, required_reputation_tier } =
    offer;
  const merchant = {
    npc_id,
    npc_name,
    required_faction,
    required_reputation_tier,
  };
  const amount = output?.amount_min ?? 1;
  for (const season of seasons) {
    const row = rows.seasonal.find(
      (row) =>
        row.season === season &&
        row.price === offer.price &&
        row.currency_item_id === offer.currency_item_id &&
        row.currency_item_name === offer.currency_item_name &&
        row.amount === amount,
    );
    if (row) row.merchants.push(merchant);
    else
      rows.seasonal.push({
        season,
        price: offer.price,
        currency_item_id: offer.currency_item_id,
        currency_item_name: offer.currency_item_name,
        amount,
        merchants: [merchant],
      });
  }
}

function readMarket({ model, method, rows }: Source) {
  const [draw] = method.probabilityResults;
  rows.market.push({
    ...method.marketLot!,
    stallIds: method.providers
      .filter((provider) => provider.ref.kind === "market_stalls")
      .map((provider) => provider.ref.id),
    zones: methodZones(model, method),
    stockChance: draw.probability!,
    assumptions: draw.assumptions.market!,
  });
}

function readQuest({ model, method, itemId, output, seasons, rows }: Source) {
  const quest = sourceEntity(model, "quests", method.detail.quest_id);
  if (!quest) return;
  const completes = method.kind === "quest_complete";
  const facts = model.rows.facts;
  // Bonus ammunition inherits the bow's reward slot. Multiple classes can
  // receive the same item, so their quantities are alternatives.
  const outputs = method.outputs.filter((row) => row.item_id === itemId);
  const slots = new Set(outputs.map((row) => row.condition_slot));
  const rewardClasses = completes
    ? (facts.quest_reward_slots ?? [])
        .filter(
          (slot) =>
            slot.quest_id === quest.id &&
            slot.slot_kind === "class" &&
            slots.has(Number(slot.ordinal)),
        )
        .map((slot) =>
          slot.class_withheld ? "redacted class" : String(slot.class_id),
        )
    : [];
  const classes = rewardClasses.length
    ? rewardClasses
    : (facts.quest_class_requirements ?? [])
        .filter((row) => row.quest_id === quest.id)
        .map((row) => (row.withheld ? "redacted class" : String(row.class_id)));
  rows.quests.push({
    item_id: itemId,
    amount:
      output &&
      outputs.every(
        (row) =>
          row.amount_min === output.amount_min &&
          row.amount_max === output.amount_min,
      )
        ? output.amount_min
        : null,
    quest_id: quest.id,
    quest_name: quest.name,
    quest_level_required: num(quest, "level_required"),
    quest_level_recommended: num(quest, "level_recommended"),
    quest_veteran_level_recommended: num(quest, "veteran_level_recommended"),
    source_type: completes ? "reward" : "provided",
    class_restriction: classes.length ? JSON.stringify(classes) : null,
    is_repeatable: Boolean(quest.is_repeatable || quest.is_adventurer_quest),
    seasons,
    completion_requirements: completes
      ? [
          ...otherRewardChoices(model, quest.id, itemId),
          ...(facts.quest_book_requirements ?? [])
            .filter((row) => row.quest_id === quest.id)
            .map((row) =>
              row.withheld
                ? "Read a redacted book"
                : `Read ${str(sourceEntity(model, "items", row.item_id), "name")}`,
            ),
          ...(facts.quest_profession_requirements ?? [])
            .filter((row) => row.quest_id === quest.id)
            .map(
              (row) =>
                `${str(sourceEntity(model, "professions", row.profession_id), "name")} ${row.minimum_percent}%`,
            ),
        ]
      : [],
  });
}

function readRecipe({ model, method, itemId, output, inputs, rows }: Source) {
  const { detail } = method;
  rows.recipes.push({
    item_id: itemId,
    recipe_id: String(
      detail.alchemy_recipe_id ??
        detail.scribing_recipe_id ??
        detail.crafting_recipe_id,
    ),
    recipe_type: detail.alchemy_recipe_id
      ? "alchemy"
      : detail.scribing_recipe_id
        ? "scribing"
        : "crafting",
    delivers_item: output !== undefined && !output.withheld,
    result_amount: output?.amount_min ?? num(detail, "result_amount", 1),
    tier: num(detail, "tier"),
    variant_id: method.methodId,
    required_quest: detail.required_quest_withheld
      ? { id: null, name: "a redacted quest", withheld: true }
      : typeof detail.required_quest_id === "string"
        ? {
            id: detail.required_quest_id,
            name: str(
              sourceEntity(model, "quests", detail.required_quest_id),
              "name",
            ),
            withheld: false,
          }
        : null,
    materials: inputs.map((input) => ({
      item_id: input.item_id ?? "",
      item_name: inputName(model, input),
      amount: input.amount,
    })),
    station_type: detail.display_kind === "cooking" ? "cooking" : null,
  });
}

function readGather(source: Source) {
  const { model, method, itemId, output, rows } = source;
  const { detail } = method;
  const resource = sourceEntity(
    model,
    "gathering_resources",
    detail.resource_id,
  );
  if (!resource) return;
  const row = {
    item_id: itemId,
    resource_id: resource.id,
    resource_name: resource.name,
    drop_rate: configuredRate(model, method, itemId),
    odds: gatheringReference(model, method, source.bestRodQuality)(itemId),
  };
  if (detail.resource_kind !== "fishing") {
    const quantity = output?.quantity;
    const exact = quantity?.kind === "exact" ? quantity.value : 1;
    const range = quantity?.kind === "range" ? quantity : null;
    rows.gathers.push({
      ...row,
      is_fishing_spot: false,
      virtual_location_count: 0,
      fishing_source_role: null,
      spawn_id: null,
      zones: methodZones(model, method),
      amount_min: range ? range.min : exact,
      amount_max: range ? range.max : exact,
    });
    return;
  }
  const binding = model.rows.facts.acquisition_method_fishing_rules?.find(
    (binding) => binding.method_id === method.methodId,
  );
  const rule = model.rows.facts.loot_fishing_rules?.find(
    (rule) => rule.id === binding?.fishing_rule_id,
  );
  const hasTarget = (poolId: unknown) =>
    (model.entriesByPool.get(String(poolId)) ?? []).some(
      (entry) => entry.item_id === itemId,
    );
  // A fishing row stands for one spot, any other resource for all its nodes.
  for (const provider of method.providers)
    rows.gathers.push({
      ...row,
      is_fishing_spot: true,
      virtual_location_count: 1,
      fishing_source_role:
        rule && hasTarget(rule.primary_pool_id)
          ? "primary"
          : rule && hasTarget(rule.trash_pool_id)
            ? "trash"
            : "fallback",
      spawn_id: provider.ref.id,
      zones: methodZones(model, { ...method, providers: [provider] }),
      amount_min: null,
      amount_max: null,
    });
}

function readWorldChest({ model, method, itemId, rows }: Source) {
  const chest = sourceEntity(model, "chests", method.detail.chest_id);
  const location = method.providers.find(
    (provider) => provider.ref.kind === "chests",
  )?.location;
  if (!chest || !location) return;
  const key = method.detail.key_item_id
    ? String(method.detail.key_item_id)
    : null;
  const rate = configuredRate(model, method, itemId);
  rows.chests.push({
    item_id: itemId,
    chest_id: chest.id,
    chest_name: str(chest, "name"),
    drop_rate: rate,
    actual_drop_chance:
      targetChance(model, method, itemId, { chestAccess: "key" }) ?? rate,
    zone_id: location.zoneId ?? "",
    zone_name: str(sourceEntity(model, "zones", location.zoneId), "name"),
    key_required_id: key,
    key_name: key ? str(sourceEntity(model, "items", key), "name") : null,
    position_x: location.position?.x ?? null,
    position_y: location.position?.y ?? null,
  });
}

function readPortableChest({ model, method, itemId, rows }: Source) {
  const chest = sourceEntity(model, "items", method.detail.item_id);
  if (!chest) return;
  rows.chestItems.push({
    item_id: itemId,
    chest_item_id: chest.id,
    chest_name: chest.name,
    open_chance:
      targetChance(model, method, itemId, { professionFraction: 0 }) ?? 0,
    chest_scales_with_treasure_hunter:
      method.probabilityFactors.includes("treasure_hunter"),
  });
}

function readPack({ model, method, itemId, output, rows }: Source) {
  const pack = sourceEntity(model, "items", method.detail.item_id);
  if (!pack) return;
  rows.packs.push({
    item_id: itemId,
    pack_item_id: pack.id,
    pack_item_name: pack.name,
    pack_quality: num(pack, "quality"),
    amount: output?.amount_min ?? 1,
    seasons: projectItemSeasons(model, pack.id),
  });
}

function readMerge({ model, itemId, inputs, rows }: Source) {
  const components = inputs.filter((input) => input.resource_kind === "item");
  rows.merges.push({
    item_id: itemId,
    component_item_ids: components.map((input) => input.item_id ?? ""),
    component_item_names: components.map((input) => inputName(model, input)),
  });
}

function readFragment({ model, itemId, inputs, rows }: Source) {
  for (const input of inputs)
    rows.fragments.push({
      item_id: itemId,
      fragment_item_id: input.item_id,
      fragment_item_name: inputName(model, input),
      amount: input.amount,
    });
}

function readAugmentUpgrade({ model, method, rows }: Source) {
  rows.augmentUpgrades.push(augmentUpgradeTransformation(model, method));
}

function readTreasureDig({ model, method, itemId, rows }: Source) {
  const map = sourceEntity(model, "items", method.detail.map_item_id);
  const provider = method.providers.find(
    (provider) => provider.ref.kind === "treasure_locations",
  );
  if (!map || !provider?.location) return;
  const { zoneId, position } = provider.location;
  rows.treasureMaps.push({
    item_id: itemId,
    map_item_id: map.id,
    map_item_name: map.name,
    treasure_location_id: provider.ref.id,
    zone_id: zoneId ?? "",
    zone_name: str(sourceEntity(model, "zones", zoneId), "name"),
    position_x: position?.x ?? null,
    position_y: position?.y ?? null,
  });
}

/** How each kind of method becomes rows, or why it has none. */
const READERS: Record<MethodKind, ((source: Source) => void) | null> = {
  kill: readKill,
  vendor: readVendor,
  market: readMarket,
  quest_accept: readQuest,
  quest_complete: readQuest,
  recipe: readRecipe,
  gather: readGather,
  world_chest: readWorldChest,
  portable_chest: readPortableChest,
  pack_use: readPack,
  merge: readMerge,
  fragment: readFragment,
  augment_upgrade: readAugmentUpgrade,
  treasure_dig: readTreasureDig,
  // Starts an event, whose kills give the items.
  altar_activate: null,
  // Gives only redacted rewards.
  chambers_guardian: null,
  // Gives a Scroll of Knowledge V for experience at the level cap, which mechanics/experience explains.
  cap_xp: null,
  // Notes describe these in sentences.
  creation: null,
  housing: null,
  blessing: null,
  essence: null,
};

/** Every source of an item as rows, for its page, its map popup and the lists that name sources. */
export function itemSourcesFromModel(
  model: AcquisitionModel,
  itemId: string,
  bestRodQuality = 0,
): ItemSources {
  const rows: ItemSources = {
    monsters: [],
    vendors: [],
    market: [],
    quests: [],
    altars: [],
    recipes: [],
    gathers: [],
    chests: [],
    packs: [],
    randoms: [],
    chestItems: [],
    merges: [],
    fragments: [],
    augmentUpgrades: [],
    treasureMaps: [],
    seasonal: [],
  };
  const view = projectItemSources(model, itemId);
  const methods = new Map(
    [
      ...view.methods,
      ...view.inspection.offeredAssets.filter((method) => method.rooted),
    ].map((method) => [method.methodId, method]),
  );
  for (const method of methods.values()) {
    const read = READERS[method.kind];
    read?.({
      model,
      itemId,
      bestRodQuality,
      method,
      output: method.outputs.find((output) => output.item_id === itemId),
      inputs: method.costGroups.flatMap((group) => group.inputs),
      seasons: projectMethodSeasons(model, method),
      rows,
    });
  }
  for (const method of view.inspection.parentAwards) {
    if (method.kind !== "kill")
      throw new Error(
        `Unsupported ${method.kind} award ${method.methodId} rolling ${itemId}`,
      );
    // The configured roll of the distribution itself, as the drop tables list it.
    const row = monsterRow(
      model,
      method,
      itemId,
      configuredRate(model, method, itemId),
    );
    if (row) rows.monsters.push(row);
  }
  const awardPools = new Set(
    view.methods.flatMap((method) => [...lootPools(model, method)]),
  );
  for (const definition of model.rows.facts.item_pool_definitions ?? []) {
    if (definition.role !== "random") continue;
    const poolId = String(definition.pool_id);
    const entries = model.entriesByPool.get(poolId) ?? [];
    const matches = entries.filter((entry) => entry.item_id === itemId);
    const parent = sourceEntity(model, "items", definition.item_id);
    if (matches.length && parent && awardPools.has(poolId))
      rows.randoms.push({
        item_id: itemId,
        random_item_id: parent.id,
        random_item_name: str(parent, "name"),
        random_quality: num(parent, "quality"),
        probability:
          matches.reduce((total, entry) => total + entry.probability, 0) /
          entries.length,
      });
  }
  rows.seasonal.sort((a, b) => SEASON_ORDER[a.season] - SEASON_ORDER[b.season]);
  rows.chestItems.sort(
    (a, b) =>
      b.open_chance - a.open_chance || a.chest_name.localeCompare(b.chest_name),
  );
  rows.market.sort((a, b) => a.listOrder - b.listOrder);
  for (const key of Object.keys(rows) as (keyof ItemSources)[])
    (rows[key] as unknown[]) = unique(rows[key] as unknown[]);
  rows.monsters.sort(
    (a, b) =>
      b.drop_rate - a.drop_rate || a.monster_name.localeCompare(b.monster_name),
  );
  return rows;
}
