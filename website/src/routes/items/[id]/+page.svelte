<script lang="ts">
  import {
    repeatedDrop,
    dropChance,
    sourceColumns,
  } from "#lib/components/drop-relations.ts";
  import EvidenceNote from "#lib/components/EvidenceNote.svelte";
  import GameBugNote from "#lib/components/GameBugNote.svelte";
  import ArrowPackEvidence from "#lib/components/ArrowPackEvidence.svelte";
  import {
    compareRecommendedLevels,
    formatRecommendedLevel,
  } from "#lib/utils/quests.ts";
  import * as Card from "#lib/components/ui/card/index.ts";
  import { resolve } from "$app/paths";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import type {
    Cell,
    ColumnDef,
    Row,
  } from "#lib/components/ui/data-table/index.ts";
  import RelationTable from "#lib/components/RelationTable.svelte";
  import { formatAltarRewardTier } from "#lib/calculation/altar.ts";
  import { SEASON_ORDER, type Season } from "#lib/data/seasonal-events.ts";
  import SeasonLabel from "#lib/components/SeasonLabel.svelte";
  import SeasonIcons from "#lib/components/SeasonIcons.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import VendorPrice from "#lib/components/VendorPrice.svelte";
  import RedactedEntry from "#lib/components/RedactedEntry.svelte";
  import type { MonsterSource, RecipeUsage } from "#lib/types/item-sources.ts";
  import type { ValueRange } from "#lib/types/respawn.ts";
  import MapLink from "#lib/components/MapLink.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import MonsterTypeIcon from "#lib/components/MonsterTypeIcon.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import Skull from "@lucide/svelte/icons/skull";
  import Package from "@lucide/svelte/icons/package";
  import User from "@lucide/svelte/icons/user";
  import DungeonRestrictionBadge from "#lib/components/DungeonRestrictionBadge.svelte";
  import SpecialMechanicText from "#lib/components/SpecialMechanicText.svelte";
  import QuestTypeIcon from "#lib/components/QuestTypeIcon.svelte";
  import Store from "@lucide/svelte/icons/store";
  import Sprout from "@lucide/svelte/icons/sprout";
  import SourceRow from "#lib/components/SourceRow.svelte";
  import ItemTooltip from "#lib/components/ItemTooltip.svelte";
  import DropChance from "#lib/components/DropChance.svelte";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import {
    sacrificeItemLevel,
    sacrificeItemPoints,
  } from "#lib/calculation/virtues.ts";
  import { virtueHref } from "#lib/virtues/display.ts";
  import FishIcon from "@lucide/svelte/icons/fish";
  import { ITEM_STAT_FIELDS } from "#lib/constants/items.ts";
  import {
    formatEquipmentCategory,
    formatItemType,
    itemListType,
    formatDuration,
    formatSpawnTimeWindow,
    formatPercent,
    formatNumber,
    formatRange,
  } from "#lib/utils/format.ts";
  import { formatValueRange, rangeOf } from "#lib/utils/respawn.ts";
  import {
    MARKET_LIST_NAMES,
    MARKET_PAGE,
    formatStockChance,
    marketListHref,
  } from "#lib/data/milldenn-market.ts";
  import { ALL_CLASS_IDS, formatClassName } from "#lib/utils/classes.ts";
  import { gatheringLabel } from "#lib/utils/gathering-odds.ts";
  import { FISHING_RANGE_ASSUMPTIONS } from "#lib/utils/fishing.ts";
  import type { StatId } from "#lib/generated/stat-vocabulary.ts";
  import {
    formatStat,
    formatStatField,
    statFieldName,
    statName,
  } from "#lib/stats.ts";
  import { getItemSpecialMechanics } from "#lib/special-mechanics.ts";
  import type { PageData } from "./$types";

  const itemStatFields = Object.fromEntries(
    ITEM_STAT_FIELDS.map((field) => [field.field, field]),
  );

  let { data }: { data: PageData } = $props();

  import { QUALITY_NAMES, QUALITY_IDS } from "#lib/constants/quality.ts";
  import AugmentUpgradeChains from "#lib/components/AugmentUpgradeChains.svelte";

  const qualityColors = QUALITY_IDS.map((id) => `bg-quality-${id}`);
  const specialMechanics = $derived(getItemSpecialMechanics(data.item.id));

  // Consistent styling patterns - use these throughout the page
  const styles = {
    // All links (base size = 16px, blue color for visibility)
    link: "reference-link",
    // Labels for data fields
    label: "text-sm text-muted-foreground",
    // Regular values
    value: "",
    // Positive values (bonuses, gains, health/mana)
    valuePositive: "text-positive",
    // Currency/gold values
    valueCurrency: "text-currency",
    // Beside the tooltip, one fact per row with its value at the right. A card with
    // the page's width to itself lays facts out in columns, label above value.
    factList: "grid @md:grid-cols-2 @md:gap-x-6 @md:gap-y-4 @2xl:grid-cols-3",
    fact: "flex items-baseline justify-between gap-4 border-b py-2 last:border-b-0 [&>dd]:text-right @md:block @md:border-b-0 @md:py-0 @md:[&>dd]:text-left",
    // A fact whose value is a sentence keeps its label above it at every width.
    proseFact:
      "border-b py-2 last:border-b-0 [&>dd]:mt-1 @2xl:border-b-0 @2xl:py-0 @2xl:[&>dd]:mt-0",
  } as const;
  function parseJson<T>(json: string | null): T | null {
    if (!json) return null;
    try {
      return JSON.parse(json) as T;
    } catch {
      return null;
    }
  }

  /** The respawn timers of the spawns that drop the item. */
  function mergeSchedules(
    rolls: readonly Pick<MonsterSource, "schedule">[],
  ): MonsterSource["schedule"] {
    const schedules = rolls.flatMap((roll) => roll.schedule ?? []);
    if (schedules.length === 0) return undefined;
    const merge = (ranges: ValueRange[]) =>
      rangeOf(ranges.flatMap(({ min, max }) => [min, max]));
    return {
      ...schedules[0],
      seconds: merge(schedules.map((schedule) => schedule.seconds)),
      chance: merge(schedules.map((schedule) => schedule.chance)),
    };
  }

  function hasSpecificClassRestriction(
    classes: string[] | null | undefined,
  ): classes is string[] {
    return Boolean(
      classes &&
      classes.length > 0 &&
      classes.length < ALL_CLASS_IDS.length &&
      !classes.includes("all") &&
      !classes.some((id) => id === "withheld" || id === "redacted class"),
    );
  }

  const romanNumerals = ["I", "II", "III", "IV", "V"];
  function formatTier(tier: number): string {
    return romanNumerals[tier] ?? String(tier);
  }

  const isAugment = $derived(data.item.item_type === "augment");
  const isArmorSetMetadata = $derived(
    isAugment && Boolean(data.item.augment_armor_set_name),
  );
  const itemTypeLabel = $derived(formatItemType(itemListType(data.item)));
  const isBackpack = $derived(data.item.item_type === "backpack");
  const isPet = $derived(data.item.item_type === "pet");

  const petSpriteSrc = $derived(
    data.petVisualAsset
      ? generatedImageAsset(data.petVisualAsset.public_path)
      : null,
  );
  const isHouseChestStructure = $derived(data.furnitureRole === "house_chest");
  const isFurniture = $derived(data.furnitureRole !== undefined);
  const isSetPiece = $derived(Boolean(data.item.augment_armor_set_name));
  const isCostume = $derived(data.item.item_type === "costume");
  const isTravelItem = $derived(data.item.item_type === "travel");
  // The How to Use section already explains socketing when the item lists augmenters.
  const showsAugmentNote = $derived(
    isAugment && !isArmorSetMetadata && data.augmenters.length === 0,
  );

  const hasMechanicsNotes = $derived(
    isBackpack ||
      isFurniture ||
      isSetPiece ||
      isCostume ||
      isTravelItem ||
      showsAugmentNote ||
      isPet,
  );

  // Compute all derived values from item data and server-loaded sources/usages
  const amounts = (values: (number | null)[]) =>
    values.filter((value) => value !== null);
  const lowestAmount = (values: (number | null)[]) =>
    amounts(values).length ? Math.min(...amounts(values)) : null;
  const highestAmount = (values: (number | null)[]) =>
    amounts(values).length ? Math.max(...amounts(values)) : null;
  const computed = $derived.by(() => {
    // Stats include both numeric stats and metadata fields
    const allStats = parseJson<Record<string, number | boolean | string>>(
      data.item.stats,
    );

    // Extract metadata fields
    const maxDurability = allStats?.max_durability as number | undefined;
    const hasSerenity = allStats?.has_serenity as boolean | undefined;
    const augmentBonusSet = allStats?.augment_bonus_set as string | undefined;

    // Armor set information (from denormalized fields)
    const armorSetId = data.item.augment_armor_set_id;
    const armorSetName = data.item.augment_armor_set_name;

    // Filter stats for display: remove zeros and metadata fields
    const stats = allStats
      ? Object.entries(allStats).flatMap(([key, value]) => {
          const field = itemStatFields[key];
          return field && typeof value === "number" && value !== 0
            ? [{ field, value }]
            : [];
        })
      : null;

    return {
      allStats,
      maxDurability,
      hasSerenity,
      augmentBonusSet,
      armorSetId,
      armorSetName,
      stats,
      classRequired: parseJson<string[]>(data.item.class_required) || [],

      // SOURCES - Transform normalized types to template-expected format
      // One row per monster, zones and chance. Rolls that differ only in level merge.
      droppedBy: Array.from(
        Map.groupBy(data.sources.monsters ?? [], (m) =>
          JSON.stringify([
            m.monster_id,
            m.is_boss,
            m.is_elite,
            m.hunt,
            m.drop_rate,
            m.repeatableChance,
            m.per_kill_chance,
            m.per_kill_chance_with_fatecharm,
            m.fatecharm?.id,
            m.seasons,
            m.zones.map((zone) => zone.zone_id),
          ]),
        ).values(),
      ).map((rolls) => ({
        ...rolls[0],
        spawnCount: new Set(rolls.flatMap((roll) => roll.spawnIds ?? [])).size,
        schedule: mergeSchedules(rolls),
        monster_level_min: Math.min(
          ...rolls.map((roll) => roll.monster_level_min),
        ),
        monster_level_max: Math.max(
          ...rolls.map((roll) => roll.monster_level_max),
        ),
      })),

      soldBy: data.sources.vendors,

      rewardedBy:
        data.sources.quests
          ?.filter((q) => q.source_type === "reward")
          .map((q) => ({
            ...q,
            level_recommended: q.quest_level_recommended,
            veteran_level_recommended: q.quest_veteran_level_recommended,
            level_required: q.quest_level_required,
            class_restrictions: q.class_restriction
              ? JSON.parse(q.class_restriction)
              : null,
          })) || [],

      providedByQuests:
        data.sources.quests
          ?.filter((q) => q.source_type === "provided")
          .map((q) => ({
            ...q,
            level_recommended: q.quest_level_recommended,
            veteran_level_recommended: q.quest_veteran_level_recommended,
            level_required: q.quest_level_required,
            class_restrictions: q.class_restriction
              ? JSON.parse(q.class_restriction)
              : null,
          })) || [],

      rewardedByAltars:
        data.sources.altars?.map((a) => ({
          ...a,
          boss_monster_id: a.final_wave_boss_id,
          boss_monster_name: a.final_wave_boss_name,
        })) || [],

      craftedFrom:
        data.sources.recipes
          ?.map((r) => ({
            ...r,
            materials:
              r.materials ??
              data.recipeMaterials[r.variant_id ?? r.recipe_id] ??
              [],
          }))
          .filter((recipe) =>
            recipe.materials.every((material) => material.item_id),
          ) || [],

      gatheredFrom:
        Array.from(
          Map.groupBy(
            (data.sources.gathers ?? []).filter(
              (g) => g.odds.kind !== "fishing" || g.odds.max !== 0,
            ),
            (g) =>
              g.is_fishing_spot
                ? JSON.stringify([
                    g.resource_name,
                    g.zones.map((zone) => zone.zone_id),
                    g.fishing_source_role,
                    g.odds,
                  ])
                : g.resource_id,
          ).values(),
        )
          .map((group) => ({
            ...group[0],
            virtual_location_count: group.length,
            // The amount can differ between plants, as for Lily.
            amount_min: lowestAmount(group.map((g) => g.amount_min)),
            amount_max: highestAmount(group.map((g) => g.amount_max)),
            zones: [
              ...new Map(
                group
                  .flatMap((g) => g.zones)
                  .map((zone) => [zone.zone_id, zone]),
              ).values(),
            ].sort((a, b) => a.zone_name.localeCompare(b.zone_name)),
          }))
          .map((g) => ({
            gather_item_id: g.resource_id,
            gather_item_name: g.resource_name,
            rate: "max" in g.odds ? g.odds.max : g.odds.attempt,
            amount_min: g.amount_min,
            amount_max: g.amount_max,
            is_fishing_spot: g.is_fishing_spot,
            herbalism: g.odds.kind === "herbalism",
            mining:
              g.odds.kind === "mining"
                ? g.odds.reward === 1
                  ? "ore"
                  : "gem"
                : null,
            virtual_location_count: g.virtual_location_count,
            fishing_source_role: g.fishing_source_role,
            spawn_id: g.spawn_id,
            zones: g.zones,
            rate_note: gatheringLabel(g.odds),
          })) || [],

      foundInChests:
        data.sources.chests?.map((c) => ({
          chest_id: c.chest_id,
          chest_name: c.chest_name,
          rate: c.actual_drop_chance,
          zone_id: c.zone_id,
          zone_name: c.zone_name,
          key_id: c.key_required_id,
          key_name: c.key_name,
        })) || [],

      foundInPacks:
        data.sources.packs?.map((p) => ({
          pack_id: p.pack_item_id,
          pack_name: p.pack_item_name,
          amount: p.amount,
          seasons: p.seasons,
        })) || [],

      createdFromMerge:
        data.sources.merges
          ?.filter((merge) => merge.component_item_ids.every(Boolean))
          .flatMap((merge) =>
            merge.component_item_ids.map((id, i) => ({
              item_id: id,
              item_name: merge.component_item_names[i],
            })),
          ) || [],

      foundInRandomLoot: [
        ...data.sources.randoms.map((source) => ({
          ...source,
          assumesTreasureHunterZero: false,
        })),
        ...data.sources.chestItems.map((chest) => ({
          random_item_id: chest.chest_item_id,
          random_item_name: chest.chest_name,
          probability: chest.open_chance,
          assumesTreasureHunterZero: chest.chest_scales_with_treasure_hunter,
        })),
      ].sort(
        (a, b) =>
          b.probability - a.probability ||
          (a.random_item_name < b.random_item_name
            ? -1
            : a.random_item_name > b.random_item_name
              ? 1
              : 0),
      ),

      rewardedByTreasureMaps:
        data.sources.treasureMaps?.map((t) => ({
          map_id: t.map_item_id,
          map_name: t.map_item_name,
          zone_id: t.zone_id,
          zone_name: t.zone_name,
        })) || [],

      // USAGES - Transform normalized types to template-expected format
      requiredForAltars: data.usages.altars || [],

      requiredForPortals: data.usages.portals || [],

      opensChests: data.usages.chests || [],

      // A recipe hidden by configuration keeps one row that names neither its
      // product nor the amount.
      usedInRecipes: [
        ...(data.usages.recipes || []),
        ...(data.redactedRecipes.material > 0
          ? [
              {
                item_id: data.item.id,
                recipe_id: "",
                recipe_type: "crafting",
                amount: 0,
                result_item_id: "",
                result_item_name: "",
                result_amount: 0,
                tier: 0,
                redacted: data.redactedRecipes.material,
              } satisfies RecipeUsage & { redacted: number },
            ]
          : []),
      ] as Array<RecipeUsage & { redacted?: number }>,

      // One row stands for the redacted quests that need the item, without
      // naming any or saying what they need.
      neededForQuests: [
        ...(data.usages.quests?.map((q) => ({
          ...q,
          level_recommended: q.quest_level_recommended,
          veteran_level_recommended: q.quest_veteran_level_recommended,
          level_required: q.quest_level_required,
          class_restrictions: q.class_restrictions
            ? JSON.parse(q.class_restrictions)
            : null,
        })) || []),

        ...(data.redactedQuests > 0
          ? [
              {
                quest_id: "",
                quest_name: "",
                level_recommended: 0,
                veteran_level_recommended: 0,
                class_restrictions: null,
                is_repeatable: false,
                redacted: data.redactedQuests,
              },
            ]
          : []),
      ],

      usedAsCurrencyFor: Object.values(
        (data.usages.currency || []).reduce(
          (acc, c) => {
            // Many NPCs make the same offer. Rows stay distinct by price and by
            // whether the offer is year-round, and seasonal rows list their seasons.
            const key = `${c.purchasable_item_id}:${c.price}:${Boolean(c.season)}`;
            const entry = (acc[key] ??= {
              key,
              item_id: c.purchasable_item_id,
              item_name: c.purchasable_item_name,
              price: c.price,
              seasons: [],
            });
            if (c.season && !entry.seasons.includes(c.season)) {
              entry.seasons.push(c.season);
              entry.seasons.sort((a, b) => SEASON_ORDER[a] - SEASON_ORDER[b]);
            }
            return acc;
          },
          {} as Record<
            string,
            {
              key: string;
              item_id: string;
              item_name: string;
              price: number;
              seasons: Season[];
            }
          >,
        ),
      ),

      // Still parsed from item (not obtainability data)
      armorSetSkillBonuses: parseJson<
        Array<{ skill_id: string; skill_name: string; level_bonus: number }>
      >(data.item.augment_skill_bonuses_with_names),
      armorSetMembers: parseJson<
        Array<{
          item_id: string;
          item_name: string;
          quality: number;
          tooltip_html?: string;
        }>
      >(data.item.augment_armor_set_members),
      armorSetAttributeBonuses: parseJson<
        Array<{ stat_id: string; bonus: number }>
      >(data.item.augment_attribute_bonuses),
      chestRewards: [...data.chestRewards].sort(
        (a, b) =>
          b.open_chance - a.open_chance ||
          (a.item_name < b.item_name ? -1 : a.item_name > b.item_name ? 1 : 0),
      ),
    };
  });

  const hasFixedChestContents = $derived(
    Boolean(
      computed.chestRewards?.length &&
      computed.chestRewards.every((reward) => reward.open_chance >= 1),
    ),
  );

  // A row links to the map only where the map can show its entity for this item.
  const mapTarget =
    (category: keyof typeof data.mapLinks) => (id: string, name: string) =>
      data.mapLinks[category].includes(id)
        ? { entityId: id, entityType: category, name }
        : null;
  // Chests have no names, so a chest is named by its zone.
  const chestName = (zoneName: string | null) =>
    zoneName ? `Chest in ${zoneName}` : "Chest";
  const chanceLabel = (chance: number) =>
    formatPercent(chance, { decimals: 1, trailingZeros: true });
  const packContentRows = $derived(
    data.packContents.map((content) => ({
      item_id: content.item_id,
      item_name: content.item_name,
      value: content.amount,
      label: formatNumber(content.amount),
    })),
  );
  const possibleItemRows = $derived(
    (data.randomOutcomes ?? []).map((outcome) => ({
      item_id: outcome.item_id,
      item_name: outcome.item_name,
      value: outcome.probability,
      label: chanceLabel(outcome.probability),
    })),
  );
  const chestRewardRows = $derived(
    computed.chestRewards.map((reward) => ({
      item_id: reward.item_id,
      item_name: reward.item_name,
      value: reward.open_chance,
      label: chanceLabel(reward.open_chance),
    })),
  );

  // Stats the item's tooltip lists, through a placeholder or an exact typed stat line.
  const tooltipStatFields = $derived(
    new Set(parseJson<string[]>(data.item.tooltip_stat_fields) ?? []),
  );
  // An armor set bonus entry's stats are the set's bonuses, which its set section shows.
  const unlistedStats = $derived(
    isArmorSetMetadata
      ? []
      : (computed.stats ?? []).filter(
          ({ field }) => !tooltipStatFields.has(field.field),
        ),
  );
  // Source: server-scripts/EquipmentItem.cs:CanEquip — no equipment slot accepts a pickaxe, shovel or fishing rod, and attack delay is read only from equipped weapons.
  const isTool = $derived(
    ["Pickaxe", "Shovel", "Fishing Rod"].includes(
      data.item.weapon_category ?? "",
    ),
  );

  const unlistedAttackDelay = $derived(
    data.item.weapon_delay > 0 &&
      !isTool &&
      !tooltipStatFields.has("weapon_delay"),
  );

  // Relation tables. Each keeps the name first and its number second, so a phone shows both before the table scrolls.
  // Number columns are sized to fit "100.0%" and a header with its sort icon, so a phone shows them whole.
  const NUMBER = 112;
  // Text columns start narrow and grow with their content and the free width, so a
  // drop table's five columns fit a two-column layout at 768 pixels.
  const TEXT = 160;
  // A row's zones, sortable by their names.
  function zoneColumn<
    Row extends { zones: readonly { zone_name: string }[] },
  >(): ColumnDef<Row> {
    return {
      id: "zone",
      meta: { wrap: true },
      accessorFn: (row) => row.zones.map((z) => z.zone_name).join(", "),
      header: "Zone",
      minSize: TEXT,
    };
  }

  type DropRow = (typeof computed.droppedBy)[number];
  function dropMapTarget(drop: DropRow) {
    if (!drop.hunt)
      return mapTarget("monster")(drop.monster_id, drop.monster_name);
    return drop.hunt.placement
      ? {
          entityType: "monster" as const,
          entityId: drop.hunt.placement,
          name: drop.monster_name,
        }
      : null;
  }
  const dropColumns = $derived.by(() => {
    const columns = sourceColumns(
      {
        ...zoneColumn<DropRow>(),
        filterFn: (row, _, value) =>
          row.original.zones.some(
            (zone) => Array.isArray(value) && value.includes(zone.zone_id),
          ),
      },
      TEXT,
      NUMBER,
    );
    if (computed.droppedBy.some((d) => d.spawnCount))
      columns.push({
        id: "availability",
        header: "Spawns",
        enableSorting: false,
        size: 196,
      });
    return columns;
  });
  const dropZones = $derived(
    [
      ...new Map(
        computed.droppedBy
          .flatMap((row) => row.zones)
          .map((z) => [z.zone_id, z]),
      ).values(),
    ].sort((a, b) => a.zone_name.localeCompare(b.zone_name)),
  );
  const animals = $derived([
    ...new Set(
      computed.droppedBy
        .filter((d) => d.hunt?.boosted)
        .map((d) => d.monster_id),
    ),
  ]);
  const canRepeat = $derived(
    computed.droppedBy.some((row) => row.repeatableChance !== undefined),
  );
  import { snapshot } from "$app/navigation";
  let kills = $state<number | undefined>(1);
  snapshot({
    id: "drop-kills",
    capture: () => ({ kills }),
    restore: (value) => {
      kills = value.kills;
    },
    reset: () => {
      kills = 1;
    },
  });

  type AltarDropRow = (typeof computed.rewardedByAltars)[number];
  const altarDropColumns: ColumnDef<AltarDropRow>[] = [
    { accessorKey: "altar_name", header: "Altar", minSize: TEXT },
    { accessorKey: "drop_rate", header: "Chance", size: NUMBER },
    {
      id: "tier",
      meta: { wrap: true },
      header: "Reward Tier",
      minSize: TEXT,
      enableSorting: false,
    },
    { accessorKey: "boss_monster_name", header: "Final Boss", minSize: TEXT },
    { accessorKey: "zone_name", header: "Zone", minSize: TEXT },
  ];

  type StationRow = NonNullable<
    typeof data.workstation
  >["worldStations"][number];
  const stationColumns: ColumnDef<StationRow>[] = [
    { accessorKey: "sub_zone_name", header: "Town", minSize: TEXT },
    { accessorKey: "zone_name", header: "Zone", minSize: TEXT },
  ];

  type MarketRow = (typeof data.sources.market)[number];
  const marketColumns: ColumnDef<MarketRow>[] = [
    { accessorKey: "listId", header: "Stock", minSize: TEXT },
    { accessorKey: "stockChance", header: "Opening Chance", minSize: 168 },
    { id: "price", header: "Lot Price", minSize: 144, enableSorting: false },
    { id: "lot", header: "Lot", minSize: 88, enableSorting: false },
  ];
  const marketMapTarget = (row: MarketRow) => {
    const stall = row.stallIds.find((id) =>
      data.mapLinks.market_stall.includes(id),
    );
    return stall
      ? {
          entityId: stall,
          entityType: "market_stall" as const,
          name: "Milldenn Market stalls",
        }
      : null;
  };
  const formatBounds = (range: { min: number; max: number }) =>
    range.min === range.max
      ? formatNumber(range.min)
      : formatRange(range.min, range.max);

  type VendorRow = (typeof computed.soldBy)[number];
  const vendorColumns = $derived<ColumnDef<VendorRow>[]>([
    { accessorKey: "npc_name", header: "NPC", minSize: TEXT },
    zoneColumn<VendorRow>(),
    {
      accessorKey: "price",
      header: "Price",
      // Gold fits a number column. A token name, a placeholder or a bundle size
      // grows the column to its content, which the price cell keeps on one line.
      ...(computed.soldBy.some(
        (v) =>
          v.currency_item_id || v.currency_item_name || (v.amount ?? 1) > 1,
      )
        ? { minSize: NUMBER }
        : { size: NUMBER }),
    },
    ...(computed.soldBy.some((v) => v.npc_faction && v.is_faction_vendor)
      ? [
          {
            id: "requirement",
            meta: { wrap: true },
            header: "Requires",
            minSize: TEXT,
            enableSorting: false,
          },
        ]
      : []),
  ]);

  // A quest row from rewards, provided items or objectives.
  type QuestRow = {
    quest_id: string;
    quest_name: string;
    level_recommended: number;
    veteran_level_recommended: number;
    class_restrictions: string[] | null;
    is_repeatable: boolean;
    seasons?: readonly Season[];
    purpose?: string;
    amount?: number | null;
    completion_requirements?: string[];
    redacted?: number;
  };

  function questColumns(rows: QuestRow[]): ColumnDef<QuestRow>[] {
    const columns: ColumnDef<QuestRow>[] = [
      {
        accessorKey: "quest_name",
        header: "Quest",
        minSize: TEXT,
        meta: { wrap: true },
      },
    ];
    if (rows.some((q) => data.questDetails[q.quest_id]?.givers.length)) {
      columns.push({
        id: "giver",
        header: "Quest Giver",
        minSize: TEXT,
        enableSorting: false,
        meta: { wrap: true },
      });
    }
    if (rows.some((q) => hasSpecificClassRestriction(q.class_restrictions))) {
      columns.push({
        id: "classes",
        header: "Class",
        minSize: 112,
        enableSorting: false,
        meta: { wrap: true },
      });
    }
    if (rows.some((q) => q.purpose || q.amount != null)) {
      columns.push({
        id: "objective",
        header: rows.some((q) => q.purpose) ? "Requirement" : "Quantity",
        minSize: 112,
        enableSorting: false,
      });
    }
    columns.push({
      accessorKey: "level_recommended",
      sortFn: (a, b) => compareRecommendedLevels(a.original, b.original),
      header: "Rec. Level",
      size: 120,
    });
    return columns;
  }

  const questMapTarget = (quest: QuestRow) =>
    mapTarget("quest")(quest.quest_id, quest.quest_name);
  // The quest page's objective names, so both pages describe a quest's use of the item alike.
  // Source: server-scripts/GatherInventoryQuest.cs:OnCompleted — a quest that removes its items takes them on completion, others only check that you have them.
  const QUEST_ITEM_NEEDS: Record<string, string> = {
    required: "Deliver",
    have: "Have",
    gather: "Gather",
    brew: "Brew",
    equip: "Equip",
    read: "Read",
  };

  type TreasureMapRow = (typeof computed.rewardedByTreasureMaps)[number];
  const treasureMapColumns: ColumnDef<TreasureMapRow>[] = [
    { accessorKey: "map_name", header: "Treasure Map", minSize: TEXT },
    { accessorKey: "zone_name", header: "Dig Zone", minSize: TEXT },
  ];

  type GatherRow = (typeof computed.gatheredFrom)[number];
  const gatherTarget = (gather: GatherRow) =>
    mapTarget("resource")(
      gather.gather_item_id,
      gather.zones.length === 1
        ? `${gather.gather_item_name} in ${gather.zones[0].zone_name}`
        : gather.gather_item_name,
    );
  const reward = $derived(
    computed.rewardedBy.length === 1
      ? (computed.rewardedBy[0] as QuestRow)
      : null,
  );
  const recipeUse = $derived(
    computed.usedInRecipes.length === 1 &&
      !computed.usedInRecipes[0].redacted &&
      !data.regionalCooking.some((r) => r.role === "meat")
      ? computed.usedInRecipes[0]
      : null,
  );
  const hasCraftingRecipe = $derived(
    computed.craftedFrom.length > 0 && !data.item.taught_by_recipe_id,
  );
  const recipeBesideTooltip = $derived(
    hasCraftingRecipe &&
      !!data.item.tooltip_html &&
      (data.item.item_type === "weapon" || data.item.item_type === "equipment"),
  );
  const singleDrop = $derived(computed.droppedBy.length === 1);
  const hasOffers = $derived(
    computed.soldBy.length === 1 ||
      computed.gatheredFrom.length === 1 ||
      data.sources.market.length === 1,
  );
  const generalTooltip = $derived(
    data.item.item_type === "general" && !!data.item.tooltip_html,
  );
  const materialSources = $derived(
    generalTooltip &&
      !reward &&
      !recipeUse &&
      data.item.max_stack > 1 &&
      (hasOffers || singleDrop),
  );
  const compactFacts = $derived(
    generalTooltip && !!(reward || recipeUse || materialSources),
  );
  // A fishing chance is per cast. The header says so when every row is a fishing spot.
  const fishingOnly = $derived(
    computed.gatheredFrom.every((g) => g.is_fishing_spot),
  );
  const gatherColumns = $derived<ColumnDef<GatherRow>[]>([
    {
      accessorKey: "gather_item_name",
      header: "Resource",
      minSize: TEXT,
    },

    {
      accessorKey: "rate",
      header: fishingOnly ? "Chance per Cast" : "Chance",
      size: 212,
    },

    ...(computed.gatheredFrom.some((g) => (g.amount_max ?? 0) > 0)
      ? [
          {
            id: "amount",
            header: "Amount",
            size: NUMBER,
            enableSorting: false,
          },
        ]
      : []),
    zoneColumn<GatherRow>(),
  ]);

  type ChestRow = (typeof computed.foundInChests)[number];
  const chestColumns = $derived<ColumnDef<ChestRow>[]>([
    { accessorKey: "zone_name", header: "Chest", minSize: TEXT },
    { accessorKey: "rate", header: "Chance", size: NUMBER },
    ...(computed.foundInChests.some((c) => c.key_id)
      ? [{ accessorKey: "key_name", header: "Key", minSize: TEXT }]
      : []),
  ]);

  type PackRow = (typeof computed.foundInPacks)[number];
  const packColumns: ColumnDef<PackRow>[] = [
    { accessorKey: "pack_name", header: "Pack", minSize: TEXT },
    { accessorKey: "amount", header: "Amount", size: NUMBER },
  ];

  type RandomLootRow = (typeof computed.foundInRandomLoot)[number];
  const randomLootColumns: ColumnDef<RandomLootRow>[] = [
    { accessorKey: "random_item_name", header: "Container", minSize: TEXT },
    { accessorKey: "probability", header: "Chance", size: NUMBER },
  ];

  type RecipeUseRow = (typeof computed.usedInRecipes)[number];
  const recipeUseColumns: ColumnDef<RecipeUseRow>[] = [
    {
      accessorKey: "result_item_name",
      header: "Makes",
      minSize: TEXT,
      meta: { wrap: true },
    },
    { accessorKey: "amount", header: "Uses", size: 96 },
  ];

  type CurrencyRow = (typeof computed.usedAsCurrencyFor)[number];
  const currencyColumns: ColumnDef<CurrencyRow>[] = [
    { accessorKey: "item_name", header: "Buys", minSize: TEXT },
    { accessorKey: "price", header: "Price", size: NUMBER },
  ];

  type AltarUseRow = (typeof computed.requiredForAltars)[number];
  const altarUseColumns: ColumnDef<AltarUseRow>[] = [
    { accessorKey: "altar_name", header: "Altar", minSize: TEXT },
    { accessorKey: "zone_name", header: "Zone", minSize: TEXT },
  ];

  type PortalRow = (typeof computed.requiredForPortals)[number];
  const portalColumns: ColumnDef<PortalRow>[] = [
    { accessorKey: "from_zone_name", header: "Portal In", minSize: TEXT },
    { accessorKey: "to_zone_name", header: "Leads To", minSize: TEXT },
  ];

  type OpensChestRow = (typeof computed.opensChests)[number];
  const opensChestColumns: ColumnDef<OpensChestRow>[] = [
    { accessorKey: "zone_name", header: "Chest", minSize: TEXT },
    // Fits a grouped range such as "4 000 - 5 999", which is wider than a percentage.
    { accessorKey: "gold_min", header: "Gold", size: 140 },
    { accessorKey: "item_reward_name", header: "Reward", minSize: TEXT },
  ];

  // Possible items, chest rewards and pack contents all list an item with a number, sorted by the value and shown as its label.
  type ContentRow = {
    item_id: string;
    item_name: string;
    value: number;
    label: string;
  };
  const contentColumns = (valueHeader: string): ColumnDef<ContentRow>[] => [
    { accessorKey: "item_name", header: "Item", minSize: TEXT },
    { accessorKey: "value", header: valueHeader, size: NUMBER },
  ];
  const professionLinks = $derived(
    data.fishing_role === null
      ? data.craftingLinks
      : [{ id: "fishing", name: "Fishing" }, ...data.craftingLinks],
  );
</script>

{#snippet number(value: string | number)}
  <span class="ml-auto tabular-nums">
    {typeof value === "number" ? formatNumber(value, { decimals: 20 }) : value}
  </span>
{/snippet}

{#snippet percent(value: number)}
  {@render number(formatPercent(value, { decimals: 1, trailingZeros: true }))}
{/snippet}

{#snippet zoneLink(zoneId: string | null | undefined, zoneName: string | null)}
  {#if zoneId && zoneName}
    <a href={resolve("/zones/[id]", { id: zoneId })} class={styles.link}>
      {zoneName}
    </a>
  {:else if zoneName}
    {zoneName}
  {/if}
{/snippet}

{#snippet zoneList(zones: readonly { zone_id: string; zone_name: string }[])}
  {#each zones as zone, index (zone.zone_id)}{index > 0
      ? ", "
      : ""}{@render zoneLink(zone.zone_id, zone.zone_name)}{/each}
{/snippet}

{#snippet itemReference(id: string, name: string)}
  {@const link = data.itemLinks[id]}
  <ItemLink
    itemId={id}
    itemName={name}
    quality={link.quality}
    tooltipHtml={link.tooltipHtml}
    imageAvailable={link.imagePath}
    variant="reference"
    fallback={Package}
  />
{/snippet}

{#snippet npcReference(id: string, name: string)}
  <EntityLink
    href={resolve("/npcs/[id]", { id })}
    {name}
    domain="npc"
    entityId={id}
    imageKind="primary"
    imageAvailable={data.npcImagePaths[id]}
    variant="reference"
    fallback={User}
    size={28}
  />
{/snippet}

{#snippet monsterReference(id: string, name: string)}
  <EntityLink
    href={resolve("/monsters/[id]", { id })}
    {name}
    domain="monster"
    entityId={id}
    imageKind="primary"
    imageAvailable={data.monsterImagePaths[id]}
    variant="reference"
    fallback={Skull}
    size={28}
  />
{/snippet}

{#snippet npcList(npcs: readonly { id: string; name: string }[])}
  <ul class="space-y-1">
    {#each npcs as npc (npc.id)}
      <li>{@render npcReference(npc.id, npc.name)}</li>
    {/each}
  </ul>
{/snippet}

{#snippet itemList(items: readonly { item_id: string; item_name: string }[])}
  <ul class="space-y-1">
    {#each items as item, index (index)}
      <li>{@render itemReference(item.item_id, item.item_name)}</li>
    {/each}
  </ul>
{/snippet}

{#snippet materialList(
  materials: readonly { item_id: string; item_name: string; amount: number }[],
)}
  <!-- An inline grid keeps every icon in one column while the list as a whole sits at the fact row's right edge. -->
  <ul class="inline-grid max-w-full gap-y-1 text-left">
    {#each materials as material (material.item_id)}
      <li class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2">
        {@render itemReference(material.item_id, material.item_name)}
        <span class="tabular-nums text-muted-foreground">
          ×{formatNumber(material.amount)}
        </span>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet dropToolbar({
  table,
}: {
  table: import("#lib/components/ui/data-table/index.ts").TanstackTable<DropRow>;
})}
  {#if dropZones.length > 1}
    <select
      class="min-h-10 max-w-full rounded-lg border bg-background px-3 text-sm"
      aria-label="Drop zone"
      value={(
        table.getColumn("zone")?.getFilterValue() as string[] | undefined
      )?.[0] ?? ""}
      onchange={(event) =>
        table
          .getColumn("zone")
          ?.setFilterValue(
            event.currentTarget.value ? [event.currentTarget.value] : undefined,
          )}
    >
      <option value="">All Zones</option>
      {#each dropZones as zone (zone.zone_id)}<option value={zone.zone_id}>
          {zone.zone_name}
        </option>{/each}
    </select>
  {/if}
  {#if canRepeat}
    <label class="flex items-center gap-2 text-sm">
      Kills <input
        type="number"
        min="1"
        max="999999"
        bind:value={kills}
        class="min-h-10 w-24 rounded-lg border bg-background px-2 text-right"
      />
    </label>
    {#if !kills || repeatedDrop(1, kills) === null}<p class="w-full text-sm">
        Choose 1 to 999,999 whole kills.
      </p>
    {:else if kills > 1}<p class="w-full text-sm text-muted-foreground">
        The second percentage is your chance of at least one drop in {kills} independent
        kills at the same odds.
      </p>{/if}
  {/if}
{/snippet}
{#snippet renderDropCell({
  cell,
  row,
}: {
  cell: Cell<DropRow, unknown>;
  row: Row<DropRow>;
})}
  {@render dropField(row.original, cell.column.id)}
{/snippet}

{#snippet huntingOdds()}
  <p class="text-sm text-muted-foreground">
    Odds at 0% Hunting. <a
      class="reference-link"
      href={animals.length === 1
        ? "/professions/hunter?animal=" +
          encodeURIComponent(animals[0]) +
          "#targets"
        : "/professions/hunter#targets"}
    >
      Compare drops at your skill level
    </a>.
  </p>
{/snippet}
{#snippet encounterRequirement(drop: DropRow)}
  {#if drop.monster_id === "valaark"}<p
      class="mt-1 whitespace-normal text-sm text-muted-foreground"
    >
      Bring <a class="reference-link" href="/items/dragonbait_stew">
        Dragonbait Stew
      </a>
      to break his
      <a class="reference-link" href="/monsters/{drop.monster_id}#mechanics">
        invulnerability
      </a>.
    </p>{/if}
{/snippet}
{#snippet dropField(drop: DropRow, field: string)}
  {#if field === "type"}
    <MonsterTypeIcon
      isHunt={!!drop.hunt}
      isBoss={drop.is_boss}
      isFabled={drop.is_fabled}
      isElite={drop.is_elite}
    />
  {:else if field === "monster_name"}
    <div class="min-w-0">
      <!-- A long name wraps rather than running into the chance column at tablet widths. -->
      <div class="flex items-center gap-1.5 whitespace-normal">
        {@render monsterReference(drop.monster_id, drop.monster_name)}
        <SeasonIcons seasons={drop.seasons} />
      </div>
      {@render encounterRequirement(drop)}
    </div>
  {:else if field === "availability" || field === "compact-availability"}
    {#if drop.spawnCount}
      {@const schedule = drop.schedule}
      <div
        class={field === "compact-availability"
          ? "flex flex-wrap gap-x-3 text-muted-foreground text-sm tabular-nums"
          : "grid text-right lg:text-left whitespace-normal text-sm tabular-nums"}
      >
        <span>
          {drop.spawnCount}
          {drop.spawnCount === 1 ? "spawn point" : "spawn points"}
        </span>
        {#if schedule}
          {@const active = formatSpawnTimeWindow(schedule.start, schedule.end)}
          <span class="text-muted-foreground">
            {formatValueRange(schedule.seconds, formatDuration)} respawn
          </span>
          {#if schedule.chance.min < 1}<span>
              {formatValueRange(schedule.chance, (chance) =>
                formatPercent(chance, { decimals: 2, preserveNonzero: true }),
              )} spawn chance
            </span>{/if}
          {#if active}<span>{active} in game</span>{/if}
        {/if}
      </div>
    {:else}<span class="text-muted-foreground">—</span>{/if}
  {:else if field === "level"}
    {@render number(
      drop.monster_level_min === drop.monster_level_max
        ? drop.monster_level_min
        : formatRange(drop.monster_level_min, drop.monster_level_max),
    )}
  {:else if field === "zone"}
    {@render zoneList(drop.zones)}
  {:else if field === "chance"}
    <span class="ml-auto text-right tabular-nums">
      <DropChance
        chance={dropChance(drop)}
        fatecharmChance={drop.per_kill_chance_with_fatecharm}
        fatecharm={drop.fatecharm}
      />
      {#if drop.repeatableChance !== undefined && kills && kills > 1}
        {@const estimate = repeatedDrop(drop.repeatableChance, kills)}
        {#if estimate !== null}<span
            class="block text-right text-sm text-muted-foreground"
          >
            {drop.repeatableChance < 1 && estimate >= 0.99995
              ? ">99.99%"
              : formatPercent(estimate, { decimals: 2, preserveNonzero: true })} in
            {kills} kills
          </span>{/if}
      {/if}
    </span>
  {/if}
{/snippet}

{#snippet renderAltarDropCell({
  cell,
  row,
}: {
  cell: Cell<AltarDropRow, unknown>;
  row: Row<AltarDropRow>;
})}
  {@const altar = row.original}
  {#if cell.column.id === "altar_name"}
    <a
      href={resolve("/altars/[id]", { id: altar.altar_id })}
      class={styles.link}
    >
      {altar.altar_name}
    </a>
  {:else if cell.column.id === "drop_rate"}
    {@render percent(altar.drop_rate)}
  {:else if cell.column.id === "tier"}
    {altar.reward_tier
      ? formatAltarRewardTier(altar.reward_tier, altar, data.maxLevel)
      : ""}
  {:else if cell.column.id === "boss_monster_name"}
    {#if altar.boss_monster_id && altar.boss_monster_name}
      {@render monsterReference(altar.boss_monster_id, altar.boss_monster_name)}
    {/if}
  {:else if cell.column.id === "zone_name"}
    {@render zoneLink(altar.zone_id, altar.zone_name)}
  {/if}
{/snippet}

{#snippet marketNote()}
  <a href={MARKET_PAGE} class={styles.link}>Milldenn Market</a> traders add one offer
  every three to five minutes even while you're away. The chance shown is for the
  first stall's opening stock.
{/snippet}

{#snippet renderMarketCell({
  cell,
  row,
}: {
  cell: Cell<MarketRow, unknown>;
  row: Row<MarketRow>;
})}
  {@render lotField(row.original, cell.column.id)}
{/snippet}

{#snippet lotField(lot: MarketRow, field: string)}
  {#if field === "listId"}
    <a href={marketListHref(lot.listId)} class={styles.link}>
      {MARKET_LIST_NAMES[lot.listId] ?? lot.listId}
    </a>
  {:else if field === "stockChance"}
    <span class="ml-auto tabular-nums">
      {formatStockChance(lot.stockChance)}
    </span>
  {:else if field === "price"}
    <span class="ml-auto whitespace-nowrap tabular-nums {styles.valueCurrency}">
      {formatBounds(lot.price)}g
    </span>
  {:else if field === "lot"}
    <span class="ml-auto tabular-nums">{formatBounds(lot.quantity)}</span>
  {/if}
{/snippet}

{#snippet renderVendorCell({
  cell,
  row,
}: {
  cell: Cell<VendorRow, unknown>;
  row: Row<VendorRow>;
})}
  {@render vendorField(row.original, cell.column.id)}
{/snippet}

{#snippet vendorField(vendor: VendorRow, field: string)}
  {#if field === "npc_name"}
    {@render npcReference(vendor.npc_id, vendor.npc_name)}
  {:else if field === "price"}
    <VendorPrice
      offer={vendor}
      currency={vendor.currency_item_id
        ? data.itemLinks[vendor.currency_item_id]
        : undefined}
    />
  {:else if field === "requirement"}
    {#if vendor.npc_faction && vendor.is_faction_vendor}
      {#if vendor.required_reputation_name}{vendor.required_reputation_name} ·
      {/if}
      {formatNumber(vendor.required_reputation_tier ?? 0)}
      {vendor.npc_faction} reputation
    {/if}
  {:else if field === "zone"}
    {#if vendor.roams}
      <a href="/mechanics/adventurers#merchants" class={styles.link}>
        Roams the Open World
      </a>
    {:else}
      {@render zoneList(vendor.zones)}
    {/if}
  {/if}
{/snippet}

{#snippet questName(quest: QuestRow)}
  {@const type = data.questDetails[quest.quest_id]?.type}
  {@const need =
    quest.purpose && (QUEST_ITEM_NEEDS[quest.purpose] ?? quest.purpose)}
  <div class="space-y-1">
    <div class="flex items-center gap-1.5">
      {#if need === "Read"}<BookOpen
          class="size-4 shrink-0 text-violet-600 dark:text-violet-400"
          aria-hidden="true"
        />
      {:else if need || type}<QuestTypeIcon type={need || type} />{/if}
      <a
        href={resolve("/quests/[id]", { id: quest.quest_id })}
        class={styles.link}
      >
        {quest.quest_name}
      </a>
      <!-- Few quests repeat, so a marker beside the name replaces a column of "Once". -->
      {#if quest.is_repeatable}
        <span class="inline-flex shrink-0 p-0.5" title="Repeatable">
          <RefreshCw
            class="h-4 w-4 text-green-700 dark:text-green-500"
            aria-hidden="true"
          />
          <span class="sr-only">Repeatable</span>
        </span>
      {/if}
      <SeasonIcons seasons={quest.seasons ?? []} />
    </div>
    {#if quest.completion_requirements?.length}
      <p class="mt-1 text-sm text-muted-foreground">
        {quest.completion_requirements.join(", ")}
      </p>
    {/if}
  </div>
{/snippet}
{#snippet questGiver(quest: QuestRow)}
  {@const givers = data.questDetails[quest.quest_id]?.givers}
  {#if givers?.length > 1}
    <details>
      <summary
        class="cursor-pointer py-1 text-sm font-medium text-foreground hover:underline"
      >
        {givers.length} Quest Givers<span class="sr-only">
          for {quest.quest_name}
        </span>
      </summary>
      {@render npcList(givers)}
    </details>
  {:else if givers?.length}
    {@render npcReference(givers[0].id, givers[0].name)}
  {:else}—{/if}
{/snippet}

{#snippet renderQuestCell({
  cell,
  row,
}: {
  cell: Cell<QuestRow, unknown>;
  row: Row<QuestRow>;
})}
  {@const quest = row.original}
  {#if quest.redacted}
    {#if cell.column.id === "quest_name"}
      <RedactedEntry kind="quest" slot={false} count={quest.redacted} />
    {/if}
  {:else if cell.column.id === "quest_name"}
    {@render questName(quest)}
  {:else if cell.column.id === "giver"}
    {@render questGiver(quest)}
  {:else if cell.column.id === "classes"}
    {#if hasSpecificClassRestriction(quest.class_restrictions)}
      {quest.class_restrictions.map(formatClassName).join(", ")}
    {:else}—{/if}
  {:else if cell.column.id === "objective"}
    <span class="inline-flex items-center gap-2">
      {#if quest.purpose}{QUEST_ITEM_NEEDS[quest.purpose] ?? quest.purpose}{/if}
      {#if quest.purpose !== "read" && quest.amount}
        <span
          class="rounded bg-muted px-2 py-1 text-sm font-medium tabular-nums"
        >
          ×{formatNumber(quest.amount)}
        </span>
      {:else if !quest.purpose}—{/if}
    </span>
  {:else if cell.column.id === "level_recommended"}
    {@render number(
      formatRecommendedLevel(
        quest.level_recommended,
        quest.veteran_level_recommended,
      ),
    )}
  {/if}
{/snippet}

{#snippet renderTreasureMapCell({
  cell,
  row,
}: {
  cell: Cell<TreasureMapRow, unknown>;
  row: Row<TreasureMapRow>;
})}
  {@const map = row.original}
  {#if cell.column.id === "map_name"}
    {@render itemReference(map.map_id, map.map_name)}
  {:else if cell.column.id === "zone_name"}
    {@render zoneLink(map.zone_id, map.zone_name)}
  {/if}
{/snippet}

{#snippet miningLink()}
  <a
    class="reference-link"
    href={computed.gatheredFrom.some((g) => g.mining === "gem")
      ? "/professions/mining#gems"
      : "/professions/mining#calculator"}
  >
    Compare Pickaxes and Mining Chances
  </a>
{/snippet}
{#snippet renderGatherCell({
  cell,
  row,
}: {
  cell: Cell<GatherRow, unknown>;
  row: Row<GatherRow>;
})}
  {@render gatherField(row.original, cell.column.id)}
{/snippet}

{#snippet gatherField(gather: GatherRow, field: string)}
  {#if field === "gather_item_name"}
    <a
      href={resolve("/gather-items/[id]", { id: gather.gather_item_id })}
      class={styles.link}
    >
      {gather.gather_item_name}
    </a>
  {:else if field === "rate"}
    <span class="ml-auto max-w-48 whitespace-normal text-right tabular-nums">
      {gather.rate_note}
    </span>
  {:else if field === "amount"}
    {#if gather.amount_min != null && gather.amount_max != null && gather.amount_max > 0}
      {@render number(
        gather.amount_min === gather.amount_max
          ? gather.amount_max
          : formatRange(gather.amount_min, gather.amount_max),
      )}
    {/if}
  {:else if field === "zone"}
    {@render zoneList(gather.zones)}
  {/if}
{/snippet}

{#snippet renderChestCell({
  cell,
  row,
}: {
  cell: Cell<ChestRow, unknown>;
  row: Row<ChestRow>;
})}
  {@const chest = row.original}
  {#if cell.column.id === "zone_name"}
    <a
      href={resolve("/chests/[id]", { id: chest.chest_id })}
      class={styles.link}
    >
      {chestName(chest.zone_name)}
    </a>
  {:else if cell.column.id === "rate"}
    {@render percent(chest.rate)}
  {:else if cell.column.id === "key_name"}
    {#if chest.key_id}
      {@render itemReference(chest.key_id, chest.key_name ?? chest.key_id)}
    {/if}
  {/if}
{/snippet}

{#snippet renderPackCell({
  cell,
  row,
}: {
  cell: Cell<PackRow, unknown>;
  row: Row<PackRow>;
})}
  {@const pack = row.original}
  {#if cell.column.id === "pack_name"}
    <div class="flex items-center gap-1.5">
      {@render itemReference(pack.pack_id, pack.pack_name)}
      <SeasonIcons seasons={pack.seasons} />
    </div>
  {:else if cell.column.id === "amount"}
    {@render number(pack.amount)}
  {/if}
{/snippet}

{#snippet renderRandomLootCell({
  cell,
  row,
}: {
  cell: Cell<RandomLootRow, unknown>;
  row: Row<RandomLootRow>;
})}
  {@const source = row.original}
  {#if cell.column.id === "random_item_name"}
    <div class="flex min-w-0 flex-col items-start gap-1">
      {@render itemReference(source.random_item_id, source.random_item_name)}
      {#if source.assumesTreasureHunterZero}
        <span class="text-sm text-muted-foreground">
          At 0% <a
            href="/professions/treasure_hunter#calculator"
            class={styles.link}
          >
            Treasure Hunter
          </a>
        </span>
      {/if}
    </div>
  {:else if cell.column.id === "probability"}
    {@render percent(source.probability)}
  {/if}
{/snippet}

{#snippet renderStationCell({
  cell,
  row,
}: {
  cell: Cell<StationRow, unknown>;
  row: Row<StationRow>;
})}
  {@const station = row.original}
  {#if cell.column.id === "sub_zone_name"}
    {station.sub_zone_name ?? "-"}
  {:else if cell.column.id === "zone_name"}
    <a href="/zones/{station.zone_id}" class={styles.link}>
      {station.zone_name}
    </a>
  {/if}
{/snippet}

{#snippet renderRecipeUseCell({
  cell,
  row,
}: {
  cell: Cell<RecipeUseRow, unknown>;
  row: Row<RecipeUseRow>;
})}
  {@const recipe = row.original}
  {#if recipe.redacted}
    {#if cell.column.id === "result_item_name"}
      <RedactedEntry kind="recipe" slot={false} count={recipe.redacted} />
    {/if}
  {:else if cell.column.id === "result_item_name"}
    <div class="flex min-w-0 flex-col items-start gap-1">
      {@render itemReference(recipe.result_item_id, recipe.result_item_name)}
      <a
        href={resolve("/recipes/[id]", { id: recipe.recipe_id })}
        class="reference-link text-sm sm:ml-9"
      >
        {recipe.recipe_type.charAt(0).toUpperCase() +
          recipe.recipe_type.slice(1)} recipe
      </a>
    </div>
  {:else if cell.column.id === "amount"}
    <span class="ml-auto rounded bg-muted px-2 py-1 font-medium tabular-nums">
      ×{formatNumber(recipe.amount)}
    </span>
  {/if}
{/snippet}

{#snippet renderCurrencyCell({
  cell,
  row,
}: {
  cell: Cell<CurrencyRow, unknown>;
  row: Row<CurrencyRow>;
})}
  {@const offer = row.original}
  {#if cell.column.id === "item_name"}
    <div class="flex items-center gap-1.5">
      {@render itemReference(offer.item_id, offer.item_name)}
      <SeasonIcons seasons={offer.seasons} />
    </div>
  {:else if cell.column.id === "price"}
    {@render number(offer.price === 0 ? "Free" : offer.price)}
  {/if}
{/snippet}

{#snippet renderAltarUseCell({
  cell,
  row,
}: {
  cell: Cell<AltarUseRow, unknown>;
  row: Row<AltarUseRow>;
})}
  {@const altar = row.original}
  {#if cell.column.id === "altar_name"}
    <a
      href={resolve("/altars/[id]", { id: altar.altar_id })}
      class={styles.link}
    >
      {altar.altar_name}
    </a>
  {:else if cell.column.id === "zone_name"}
    {@render zoneLink(altar.zone_id, altar.zone_name)}
  {/if}
{/snippet}

{#snippet renderPortalCell({
  cell,
  row,
}: {
  cell: Cell<PortalRow, unknown>;
  row: Row<PortalRow>;
})}
  {@const portal = row.original}
  {#if cell.column.id === "from_zone_name"}
    {@render zoneLink(portal.from_zone_id, portal.from_zone_name)}
  {:else if cell.column.id === "to_zone_name"}
    {@render zoneLink(portal.to_zone_id, portal.to_zone_name)}
  {/if}
{/snippet}

{#snippet renderOpensChestCell({
  cell,
  row,
}: {
  cell: Cell<OpensChestRow, unknown>;
  row: Row<OpensChestRow>;
})}
  {@const chest = row.original}
  {#if cell.column.id === "zone_name"}
    <a
      href={resolve("/chests/[id]", { id: chest.chest_id })}
      class={styles.link}
    >
      {chestName(chest.zone_name)}
    </a>
  {:else if cell.column.id === "gold_min"}
    {#if chest.gold_max > 0}
      <span class="ml-auto tabular-nums {styles.valueCurrency}">
        {chest.gold_min === chest.gold_max
          ? formatNumber(chest.gold_min)
          : formatRange(chest.gold_min, chest.gold_max)}
      </span>
    {/if}
  {:else if cell.column.id === "item_reward_name"}
    {#if chest.item_reward_id}
      <!-- Chest pages show an item reward above one as a range from one, so this row matches them. -->
      <span class="flex flex-wrap items-center gap-x-1.5">
        {@render itemReference(
          chest.item_reward_id,
          chest.item_reward_name ?? chest.item_reward_id,
        )}
        <span class="tabular-nums text-muted-foreground">
          ×{chest.item_reward_amount > 1
            ? formatRange(1, chest.item_reward_amount)
            : 1}
        </span>
      </span>
    {/if}
  {/if}
{/snippet}

{#snippet renderContentCell({
  cell,
  row,
}: {
  cell: Cell<ContentRow, unknown>;
  row: Row<ContentRow>;
})}
  {@const content = row.original}
  {#if cell.column.id === "item_name"}
    {@render itemReference(content.item_id, content.item_name)}
  {:else if cell.column.id === "value"}
    {@render number(content.label)}
  {/if}
{/snippet}

<!-- Source: server-scripts/RegionalEventActivities.cs:FindCityDishes,IsCookingResult — a dish counts when cooked at an oven in the requesting city, and dishes made from the city's animal meat or from another such dish count. -->
{#snippet cookingRequests(role: "dish" | "meat")}
  {#each data.regionalCooking.filter((request) => request.role === role) as request (request.region_zone_id)}
    <p class="mt-3 text-sm text-muted-foreground">
      {#if role === "dish"}
        Cooking it at an oven in {request.city_name} counts toward the city's
        <a
          href="/mechanics/regional-events#invasion-{request.city}"
          class={styles.link}
        >
          regional cooking request
        </a>.
      {:else}
        Dishes made from it count toward {request.city_name}'s
        <a
          href="/mechanics/regional-events#invasion-{request.city}"
          class={styles.link}
        >
          regional cooking request
        </a>.
      {/if}
    </p>
  {/each}
{/snippet}

{#snippet fishingAssumptions()}
  {FISHING_RANGE_ASSUMPTIONS}
  {#if data.fishing_role === "fish"}
    <a
      class="reference-link"
      href="/professions/fishing?fish={encodeURIComponent(
        data.item.id,
      )}#find-fish"
    >
      Compare Spots for {data.item.name}
    </a>
  {/if}
{/snippet}

{#snippet meatRequests()}
  {@render cookingRequests("meat")}
{/snippet}

<Seo
  title={data.title}
  description={data.description}
  path={`/items/${data.item.id}`}
/>

<div class="container mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-8 sm:py-8">
  <!-- Breadcrumb -->
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Items", href: "/items" },
      { label: data.item.name },
    ]}
  />

  <header>
    <div class="flex flex-wrap items-center gap-3">
      <div class="mr-auto flex min-w-0 items-center gap-3">
        {#if data.visualAsset && !data.item.tooltip_html}
          <img
            src={generatedImageAsset(data.visualAsset.public_path)}
            alt=""
            class="size-12 shrink-0 rounded-xl border bg-muted/50 object-contain p-1.5"
          />
        {/if}
        <div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h1 class="min-w-0 text-balance text-3xl font-bold tracking-tight">
            {data.item.name}
          </h1>
          {#if !isArmorSetMetadata}
            <span
              class="px-3 py-1 rounded text-sm font-medium text-white {qualityColors[
                data.item.quality
              ]}"
            >
              {QUALITY_NAMES[data.item.quality]}
            </span>
          {/if}
        </div>
      </div>
      {#if data.hasMapLocation}
        <MapLink entityId={data.item.id} entityType="item" />
      {/if}
      {#each professionLinks as profession (profession.id)}
        <a
          href={profession.id === "fishing" && data.fishing_role === "fish"
            ? "/professions/fishing?fish=" +
              encodeURIComponent(data.item.id) +
              "#find-fish"
            : "/professions/" + profession.id}
          class="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1 text-sm font-medium text-reference-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          {#if profession.id === "fishing"}<FishIcon class="h-4 w-4" />{/if}
          {profession.name}
        </a>
      {/each}

      {#if (data.item.item_type === "potion" && !data.item.potion_buff_allow_dungeon) || (data.item.item_type === "food" && !data.item.food_buff_allow_dungeon) || (data.item.item_type === "scroll" && !data.item.scroll_skill_allow_dungeon) || (data.item.item_type === "relic" && !data.item.relic_buff_allow_dungeon) || data.item.mount_speed > 0}
        <DungeonRestrictionBadge allowDungeon={false} />
      {/if}
    </div>
  </header>

  {#snippet fatecharmTargets()}
    {#if data.fatecharmZone}
      <div class={styles.fact}>
        <dt class={styles.label}>Zone</dt>
        <dd>{data.fatecharmZone}</dd>
      </div>
    {/if}
    {#if data.fatecharmBosses.length}
      <div class={styles.fact}>
        <dt class={styles.label}>Bosses</dt>
        <dd class="flex flex-col items-end gap-1 @2xl:items-start">
          {#each data.fatecharmBosses as boss (boss.id)}
            {@render monsterReference(boss.id, boss.name)}
          {/each}
        </dd>
      </div>
    {/if}
  {/snippet}

  {#snippet identityCards()}
    <!-- Fatecharm -->
    {#if data.item.luck_token_role === "fatecharm"}
      <Card.Root class="@container bg-muted/30">
        <Card.Header>
          <Card.Title level={2}>Fatecharm</Card.Title>
        </Card.Header>
        <Card.Content>
          <dl class={styles.factList}>
            {@render fatecharmTargets()}
            {#if data.item.luck_token_fragment_id && data.item.luck_token_fragment_name}
              <div class={styles.fact}>
                <dt class="{styles.label} shrink-0">Created From</dt>
                <dd>
                  {@render itemReference(
                    data.item.luck_token_fragment_id,
                    data.item.luck_token_fragment_name,
                  )}
                </dd>
              </div>
            {/if}
            {#if data.item.luck_token_fragments_needed}
              <div class={styles.fact}>
                <dt class={styles.label}>Fragments Needed</dt>
                <dd>{data.item.luck_token_fragments_needed}</dd>
              </div>
            {/if}
          </dl>
        </Card.Content>
      </Card.Root>
    {/if}
    <!-- Fatecharm Fragment -->
    {#if data.item.luck_token_role === "fragment" && data.item.fragment_result_item_id}
      <Card.Root class="@container bg-muted/30">
        <Card.Header>
          <Card.Title level={2}>Fatecharm Fragment</Card.Title>
        </Card.Header>
        <Card.Content>
          <dl class={styles.factList}>
            {@render fatecharmTargets()}
            <div class={styles.fact}>
              <dt class={styles.label}>Creates</dt>
              <dd>
                {#if data.item.fragment_result_item_name}
                  {@render itemReference(
                    data.item.fragment_result_item_id,
                    data.item.fragment_result_item_name,
                  )}
                {:else}
                  Unknown
                {/if}
              </dd>
            </div>
            <div class={styles.fact}>
              <dt class={styles.label}>Fragments Needed</dt>
              <dd>{formatNumber(data.item.fragment_amount_needed)}</dd>
            </div>
          </dl>
        </Card.Content>
      </Card.Root>
    {/if}
    <!-- Summoned pet -->
    {#if petSpriteSrc && data.petVisualAsset}
      <Card.Root class="bg-muted/30">
        <Card.Header>
          <Card.Title level={2}>Pet</Card.Title>
        </Card.Header>
        <Card.Content class="flex justify-center">
          <img
            src={petSpriteSrc}
            alt={`Pet summoned by ${data.item.name}`}
            width={data.petVisualAsset.width}
            height={data.petVisualAsset.height}
            class="h-auto w-auto max-h-40 max-w-full object-contain [image-rendering:pixelated]"
          />
        </Card.Content>
      </Card.Root>
    {/if}
    <!-- Armor Set Bonuses (shown on augment items and armor pieces) -->
    {#if data.item.augment_armor_set_name}
      <Card.Root class="bg-muted/30">
        <Card.Header>
          <Card.Title level={2}>
            {#if computed.armorSetId && computed.armorSetId !== data.item.id}
              <a href="/items/{computed.armorSetId}" class={styles.link}>
                {data.item.augment_armor_set_name}
              </a>
            {:else}
              {data.item.augment_armor_set_name}
            {/if}
          </Card.Title>
        </Card.Header>
        <Card.Content class="space-y-4">
          <!-- Set Members -->
          {#if computed.armorSetMembers && computed.armorSetMembers.length > 0}
            <div>
              <h3 class="text-sm font-semibold mb-2">
                Set Pieces ({computed.armorSetMembers.length})
              </h3>
              <div class="flex flex-wrap gap-x-4 gap-y-1">
                {#each computed.armorSetMembers as member (member.item_id)}
                  <ItemLink
                    itemId={member.item_id}
                    itemName={member.item_name}
                    quality={member.quality}
                    tooltipHtml={member.tooltip_html}
                    imageAvailable={data.itemIconPaths[member.item_id]}
                    variant="reference"
                    fallback={Package}
                  />
                {/each}
              </div>
            </div>
          {/if}

          <!-- Attribute Bonuses (3-piece) -->
          <!-- Source: server-scripts/PlayerEquipment.cs:OnEquipmentChanged — set bonuses apply at 3 pieces (attributes) and 5 pieces (skills) -->
          {#if computed.armorSetAttributeBonuses && computed.armorSetAttributeBonuses.length > 0}
            <div>
              <h3 class="text-sm font-semibold mb-2">Set Bonuses (3 Pieces)</h3>
              <div class="space-y-2">
                {#each computed.armorSetAttributeBonuses as bonus (bonus.stat_id)}
                  <div
                    class="flex items-center justify-between gap-2 p-2 rounded bg-muted"
                  >
                    <span>{statName(bonus.stat_id as StatId, "item")}</span>
                    <span class={styles.valuePositive}>
                      {formatStat(bonus.stat_id as StatId, bonus.bonus, {
                        signed: true,
                      })}
                    </span>
                  </div>
                {/each}
              </div>
            </div>
          {/if}

          <!-- Skill Bonuses (5-piece) -->
          {#if computed.armorSetSkillBonuses && computed.armorSetSkillBonuses.length > 0}
            <div>
              <h3 class="text-sm font-semibold mb-2">Set Bonuses (5 Pieces)</h3>
              <div class="space-y-2">
                {#each computed.armorSetSkillBonuses as bonus (bonus.skill_id)}
                  <div
                    class="flex items-center justify-between gap-2 p-2 rounded bg-muted"
                  >
                    <a href="/skills/{bonus.skill_id}" class={styles.link}>
                      {bonus.skill_name}
                    </a>
                    <span class={styles.valuePositive}>
                      +{bonus.level_bonus} level{bonus.level_bonus !== 1
                        ? "s"
                        : ""}
                    </span>
                  </div>
                {/each}
              </div>
            </div>
          {/if}
        </Card.Content>
      </Card.Root>
    {/if}
  {/snippet}

  {#snippet sourceOptions()}
    {#if hasOffers || singleDrop}
      <section class="space-y-4">
        <h2 class="text-xl font-semibold">Where to Get It</h2>
        <div
          class="@container divide-y rounded-xl border bg-muted/30 p-4 text-sm sm:p-5"
        >
          {#if singleDrop}
            {@const drop = computed.droppedBy[0]}
            <SourceRow
              label="Monster Drop"
              name={drop.monster_name}
              href={resolve("/monsters/[id]", { id: drop.monster_id })}
              imagePath={data.monsterImagePaths[drop.monster_id]}
              fallback={Skull}
              target={dropMapTarget(drop)}
            >
              {#snippet source()}
                <div class="flex items-center gap-1.5">
                  {@render dropField(drop, "type")}<span>
                    {@render dropField(drop, "zone")}
                  </span>
                  <SeasonIcons seasons={drop.seasons} />
                </div>
              {/snippet}
              <p>Drop Chance {@render dropField(drop, "chance")}</p>
              {#if drop.hunt?.boosted}{@render huntingOdds()}{/if}
              <p class="text-muted-foreground">
                Level {@render dropField(drop, "level")}
              </p>
              {#if drop.spawnCount}{@render dropField(
                  drop,
                  "compact-availability",
                )}{/if}
              {@render encounterRequirement(drop)}
            </SourceRow>
          {/if}
          {#if computed.gatheredFrom.length === 1}
            {@const gather = computed.gatheredFrom[0]}
            <SourceRow
              label={gather.is_fishing_spot ? "Fishing" : "Gathering"}
              name={gather.gather_item_name}
              href={resolve("/gather-items/[id]", {
                id: gather.gather_item_id,
              })}
              imagePath={data.resourceImagePaths[gather.gather_item_id]}
              fallback={gather.is_fishing_spot ? FishIcon : Sprout}
              target={gatherTarget(gather)}
            >
              {#snippet source()}{@render gatherField(gather, "zone")}{/snippet}
              {#if gather.amount_min != null && gather.amount_max != null && gather.amount_max > 0}
                <p class="font-medium">
                  Yield {formatBounds({
                    min: gather.amount_min,
                    max: gather.amount_max,
                  })}
                </p>
              {/if}
              <p class="text-muted-foreground">{gather.rate_note}</p>
              {#if gather.herbalism}<a
                  class="reference-link"
                  href="/professions/herbalism?item={data.item.id}#harvest-plan"
                >
                  Plan a Harvest
                </a>{/if}
              {#if gather.mining}{@render miningLink()}{/if}
              {#if gather.is_fishing_spot}<p class="text-muted-foreground">
                  {@render fishingAssumptions()}
                </p>{/if}
            </SourceRow>
          {/if}
          {#if computed.soldBy.length === 1}
            {@const vendor = computed.soldBy[0]}
            <SourceRow
              label="Vendor"
              name={vendor.npc_name}
              href={resolve("/npcs/[id]", { id: vendor.npc_id })}
              imagePath={data.npcImagePaths[vendor.npc_id]}
              fallback={User}
              target={mapTarget("npc")(vendor.npc_id, vendor.npc_name)}
            >
              {#snippet source()}
                <div>{@render vendorField(vendor, "zone")}</div>
              {/snippet}
              <div class="[&>span]:whitespace-normal">
                {@render vendorField(vendor, "price")}
              </div>
              {#if vendor.npc_faction && vendor.is_faction_vendor}
                <p>Requires {@render vendorField(vendor, "requirement")}</p>
              {/if}
            </SourceRow>
          {/if}
          {#if data.sources.market.length === 1}
            {@const lot = data.sources.market[0]}
            <SourceRow
              label="Rotating Stock"
              name="Milldenn Market"
              href={MARKET_PAGE}
              fallback={Store}
              target={marketMapTarget(lot)}
            >
              {#snippet source()}{@render lotField(lot, "listId")}{/snippet}
              <p class="font-medium">
                {@render lotField(lot, "price")} for {@render lotField(
                  lot,
                  "lot",
                )}
              </p>
              <p class="text-muted-foreground">
                {@render lotField(lot, "stockChance")} chance in the first stall's
                opening stock.
              </p>
              <details class="text-muted-foreground">
                <summary
                  class="cursor-pointer text-sm underline-offset-4 hover:underline"
                >
                  Stock Rotation
                </summary>
                <p class="mt-1">
                  Traders add one offer every three to five minutes even while
                  you're away.
                </p>
              </details>
            </SourceRow>
          {/if}
        </div>
      </section>
    {/if}
  {/snippet}
  {#snippet craftingRecipe()}
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Crafted from Recipe</Card.Title>
      </Card.Header>
      <Card.Content>
        <dl class="space-y-4">
          <!-- Each fact takes the card's width, so names do not wrap in a third of it. An item with several recipes, such as a Venom arrow with either poison reagent, lists each. -->
          {#each computed.craftedFrom as recipe, index (recipe.variant_id ?? recipe.recipe_id)}
            <div class="space-y-1">
              <dt class={styles.label}>{index === 0 ? "Materials" : "Or"}</dt>
              <dd>
                {@render materialList(recipe.materials)}
                {#if computed.craftedFrom.length > 1}
                  <a
                    href={resolve("/recipes/[id]", { id: recipe.recipe_id })}
                    class="mt-1 block text-sm {styles.link}"
                  >
                    View the Recipe
                  </a>
                {/if}
              </dd>
            </div>
          {/each}
        </dl>
        {#if computed.craftedFrom[0].required_quest}
          {@const gate = computed.craftedFrom[0].required_quest}
          <p class="mt-3">
            Requires completing
            {#if gate.withheld}
              <span class="text-muted-foreground">{gate.name}</span>.
            {:else}
              <a href="/quests/{gate.id}" class={styles.link}>{gate.name}</a>.
            {/if}
          </p>
        {/if}
        {#if computed.craftedFrom.length === 1}
          <a
            href={resolve("/recipes/[id]", {
              id: computed.craftedFrom[0].recipe_id,
            })}
            class="mt-4 inline-block text-sm {styles.link}"
          >
            View the Recipe
          </a>
        {/if}
        {@render cookingRequests("dish")}
      </Card.Content>
    </Card.Root>
  {/snippet}

  {#snippet gameTooltip()}
    {#if data.item.tooltip_html}
      <div class="min-w-0 space-y-3">
        <ItemTooltip
          tooltipHtml={data.item.tooltip_html}
          visualAsset={data.visualAsset}
        />
        {#if data.item.id === "fishermans_hat" || data.item.id === "fishermans_trousers"}
          <GameBugNote id="fisherman-slots" />
        {:else if data.item.id === "beryllium_pickaxe"}
          <GameBugNote id="pickaxe-spelling" />
        {:else if data.item.potion_buff_id && !data.item.potion_buff_allow_dungeon}
          <GameBugNote id="dungeon-potions">
            Trying to drink this in a dungeon breaks invisibility even though
            the potion fails.
          </GameBugNote>
        {:else if isBackpack}
          <GameBugNote id="backpack" />
        {/if}
      </div>
    {/if}
  {/snippet}
  {#snippet itemFacts()}
    <!-- The item's own facts: the fact list, then the linked versions of what the tooltip shows about its set and fatecharm zone. -->
    <div class="flex flex-col gap-4">
      <Card.Root class="@container flex-1 bg-muted/30">
        {#if !compactFacts}
          <Card.Header>
            <Card.Title level={2}>Item Details</Card.Title>
          </Card.Header>
        {/if}
        <Card.Content class="space-y-4">
          {#if compactFacts && reward}
            {@const target = questMapTarget(reward)}
            <section class="space-y-2">
              <h2 class="text-sm font-medium text-muted-foreground">
                Quest Reward{reward.amount && reward.amount > 1
                  ? " ×" + formatNumber(reward.amount)
                  : ""}
              </h2>
              {@render questName(reward)}
              <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                {#if data.questDetails[reward.quest_id]?.givers.length}
                  {@render questGiver(reward)}
                {/if}
                <span>
                  Rec. level {formatRecommendedLevel(
                    reward.level_recommended,
                    reward.veteran_level_recommended,
                  )}
                </span>
                {#if hasSpecificClassRestriction(reward.class_restrictions) && reward.class_restrictions.join() !== computed.classRequired.join()}
                  <span>
                    Quest for {reward.class_restrictions
                      .map(formatClassName)
                      .join(", ")}
                  </span>
                {/if}
                {#if target}<MapLink
                    {...target}
                    compact
                    label="Quest Map"
                  />{/if}
              </div>
            </section>
          {/if}
          {#if compactFacts && recipeUse}
            <section class="space-y-2 first:border-0 first:pt-0 border-t pt-4">
              <h2 class="text-sm font-medium text-muted-foreground">
                Used to Make
              </h2>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
                {@render itemReference(
                  recipeUse.result_item_id,
                  recipeUse.result_item_name,
                )}
                <a
                  class="reference-link text-sm"
                  href={resolve("/recipes/[id]", { id: recipeUse.recipe_id })}
                >
                  View Recipe
                </a>
                {#if recipeUse.amount > 1}<span class="text-sm">
                    Uses {formatNumber(recipeUse.amount)}
                  </span>{/if}
              </div>
            </section>
          {/if}
          <dl
            class={compactFacts
              ? "flex flex-wrap gap-x-6 gap-y-2 border-t pt-4 first:border-0 first:pt-0 text-sm empty:hidden [&>div]:flex [&>div]:gap-2 [&>div]:border-0 [&>div]:py-0"
              : styles.factList}
          >
            {#if !compactFacts}
              <div class={styles.fact}>
                <dt class={styles.label}>Type</dt>
                <dd>{itemTypeLabel}</dd>
              </div>
            {/if}
            {#if data.item.level_required > 1}
              <div class={styles.fact}>
                <dt class={styles.label}>Req. Level</dt>
                <dd>{data.item.level_required}</dd>
              </div>
            {/if}
            {#if hasSpecificClassRestriction(computed.classRequired)}
              <div class={styles.fact}>
                <dt class={styles.label}>Class Required</dt>
                <dd>
                  {computed.classRequired.map(formatClassName).join(", ")}
                </dd>
              </div>
            {/if}
            {#if data.item.slot}
              <div class={styles.fact}>
                <dt class={styles.label}>Equipment Slot</dt>
                <dd>{formatEquipmentCategory(data.item.slot)}</dd>
              </div>
            {/if}
            {#if data.item.weapon_proc_effect_id}
              <div class={styles.fact}>
                <!-- Source: server-scripts/WeaponItem.cs:procOnSpellCast,procOnDirectHeal; Skills.cs:TrySpellCastWeaponProc — a spell-cast weapon rolls after damaging spells instead of on hits, or after direct heals when it is also flagged for them. -->
                <dt class={styles.label}>
                  {!data.item.weapon_proc_on_spell_cast
                    ? "On-Hit Effect"
                    : data.item.weapon_proc_on_direct_heal
                      ? "Heal Effect"
                      : "Spell-Cast Effect"}
                </dt>
                <dd>
                  <a
                    href="/skills/{data.item.weapon_proc_effect_id}"
                    class={styles.link}
                  >
                    {data.item.weapon_proc_effect_name ||
                      data.item.weapon_proc_effect_id}
                  </a>
                  <span class={styles.label}>
                    ({(data.item.weapon_proc_effect_probability * 100).toFixed(
                      0,
                    )}% chance)
                  </span>
                </dd>
              </div>
            {/if}
            {#if data.item.max_stack > 1}
              <div class={styles.fact}>
                <dt class={styles.label}>Max. Stack</dt>
                <dd>{formatNumber(data.item.max_stack)}</dd>
              </div>
            {/if}
            {#if data.item.backpack_slots > 0}
              <div class={styles.fact}>
                <dt class={styles.label}>Backpack Slots</dt>
                <dd>{data.item.backpack_slots}</dd>
              </div>
            {/if}
            {#if isBackpack && data.item.backpack_is_unique}
              <div class={styles.fact}>
                <!-- Source: server-scripts/BackpackItem.cs:7, server-scripts/PlayerInventory.cs:1177-1191 (IsUniqueBackpackAlreadyEquipped) — only one copy of a Unique backpack can be equipped -->
                <dt class={styles.label}>Unique</dt>
                <dd>Yes</dd>
              </div>
            {/if}
            {#if computed.maxDurability && !isAugment}
              <div class={styles.fact}>
                <dt class={styles.label}>Max. Durability</dt>
                <dd>{formatNumber(computed.maxDurability)}</dd>
              </div>
            {/if}
            {#if data.item.mount_speed > 0}
              <div class={styles.fact}>
                <dt class={styles.label}>Mount Speed</dt>
                <dd>
                  {formatNumber(data.item.mount_speed, { decimals: 20 })}
                </dd>
              </div>
            {/if}
            {#if data.item.food_type}
              <div class={styles.fact}>
                <dt class={styles.label}>Food Type</dt>
                <dd>{data.item.food_type}</dd>
              </div>
            {/if}
            {#if computed.hasSerenity}
              <div class={styles.fact}>
                <dt class={styles.label}>Special Effect</dt>
                <dd>
                  <a href="/skills/serenity" class={styles.link}>Serenity</a>
                </dd>
              </div>
            {/if}
            {#if computed.soldBy.length > 0}
              <div class={styles.fact}>
                <dt class={styles.label}>Buy Price</dt>
                <dd class="min-w-0 [&>span]:whitespace-normal">
                  {@render vendorField(computed.soldBy[0], "price")}
                </dd>
              </div>
            {/if}
            {#if data.item.sell_price > 0 && data.item.sellable}
              <div class={styles.fact}>
                <dt class={styles.label}>Sell Price</dt>
                <dd class={styles.valueCurrency}>
                  {formatNumber(data.item.sell_price)}g
                </dd>
              </div>
            {/if}
            {#if data.item.primal_essence_value}
              <!-- Like Sell Price: what a Primal Essence trader gives for the item. -->
              <div class={styles.fact}>
                <dt class={styles.label}>Essence Value</dt>
                <dd>
                  <a href="/items/primal_essence" class={styles.link}>
                    {formatNumber(data.item.primal_essence_value)} Primal Essence
                  </a>
                </dd>
              </div>
            {/if}
            {#if sacrificeItemLevel(data.item) > 0}
              {@const points = sacrificeItemPoints(
                sacrificeItemLevel(data.item),
              )}
              <!-- What the item adds to an offering at a Shrine of Sacrifice. -->
              <div class={styles.fact}>
                <dt class={styles.label}>Sacrifice Value</dt>
                <dd>
                  <a href={virtueHref("sacrifice")} class={styles.link}>
                    {formatNumber(points, { decimals: 2 })}
                    {points === 1 ? "point" : "points"}
                  </a>
                </dd>
              </div>
            {/if}
            {#if !isAugment && (data.item.tradable || !data.item.tooltip_html?.includes("No-Trade"))}
              <div class={styles.fact}>
                <dt class={styles.label}>Tradable</dt>
                <dd>{data.item.tradable ? "Yes" : "No"}</dd>
              </div>
            {/if}
            {#if data.workstation}
              <div class={styles.fact}>
                <dt class={styles.label}>Recipes</dt>
                <dd>
                  <a
                    href="/recipes?recipes.type={data.workstation.type}"
                    class={styles.link}
                  >
                    {formatNumber(data.workstation.recipeCount)}
                    {data.workstation.type.toLowerCase()}
                  </a>
                </dd>
              </div>
            {/if}
          </dl>
          {#if unlistedStats.length > 0 || unlistedAttackDelay}
            <div class="space-y-1">
              <!-- A description can state a stat in words or with a number, but only stat lines are a stat list. -->
              <h3 class="text-sm font-semibold">
                Not in the Tooltip's Stat Lines
              </h3>
              <dl class={styles.factList}>
                {#if unlistedAttackDelay}
                  <div class={styles.fact}>
                    <dt class={styles.label}>Attack Delay</dt>
                    <dd>{data.item.weapon_delay}</dd>
                  </div>
                {/if}
                {#each unlistedStats as { field, value } (field.field)}
                  <div class={styles.fact}>
                    <dt class={styles.label}>
                      {statFieldName(field, "item")}
                    </dt>
                    <dd>{formatStatField(field, value, { signed: true })}</dd>
                  </div>
                {/each}
              </dl>
            </div>
          {/if}
        </Card.Content>
      </Card.Root>
      {@render identityCards()}
    </div>
  {/snippet}

  <div
    class={data.item.tooltip_html
      ? "grid grid-cols-1 items-start gap-5 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-6"
      : "space-y-6"}
  >
    {#if materialSources}
      <div class="min-w-0 space-y-4">
        {@render gameTooltip()}
        {@render itemFacts()}
      </div>
      {@render sourceOptions()}
    {:else}
      {@render gameTooltip()}
      <div class="min-w-0 space-y-6">
        {@render itemFacts()}
        {#if recipeBesideTooltip}{@render craftingRecipe()}{/if}
        {#if singleDrop && !hasOffers}{@render sourceOptions()}{/if}
      </div>
    {/if}
  </div>
  {#if hasOffers && !materialSources}{@render sourceOptions()}{/if}
  <!-- What the item does -->
  <!-- Use Effects -->
  {#if data.item.usage_health > 0 || data.item.usage_mana > 0 || data.item.usage_energy > 0 || data.item.potion_buff_id || data.item.food_buff_id || data.item.relic_buff_id || data.item.scroll_skill_id}
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Use Effects</Card.Title>
      </Card.Header>
      <Card.Content>
        <dl class={styles.factList}>
          {#if data.item.usage_health > 0}
            <div class={styles.fact}>
              <dt class={styles.label}>
                Restores {statName("health", "item")}
              </dt>
              <dd class={styles.valuePositive}>
                +{formatNumber(data.item.usage_health)} HP
              </dd>
            </div>
          {/if}
          {#if data.item.usage_mana > 0}
            <div class={styles.fact}>
              <dt class={styles.label}>
                Restores {statName("mana", "item")}
              </dt>
              <dd class="text-blue-600 dark:text-blue-400">
                +{formatNumber(data.item.usage_mana)} MP
              </dd>
            </div>
          {/if}
          {#if data.item.usage_energy > 0}
            <div class={styles.fact}>
              <dt class={styles.label}>
                Restores {statName("rage", "item")}
              </dt>
              <dd class={styles.valueCurrency}>
                +{formatNumber(data.item.usage_energy)}
                {statName("rage", "item")}
              </dd>
            </div>
          {/if}
          {#each [[data.item.potion_buff_id, data.item.potion_buff_name], [data.item.food_buff_id, data.item.food_buff_name]] as [buffId, buffName], index (index)}
            {#if buffId && buffName}
              <div class={styles.fact}>
                <dt class={styles.label}>Grants Buff</dt>
                <dd>
                  <a href="/skills/{buffId}" class={styles.link}>{buffName}</a>
                  {#if data.consumableBuffEffect}
                    <div class="text-sm">{data.consumableBuffEffect}</div>
                  {/if}
                </dd>
              </div>
            {/if}
          {/each}
          {#if data.item.relic_buff_id}
            <div class={styles.fact}>
              <dt class={styles.label}>Activates</dt>
              <dd>
                <a href="/skills/{data.item.relic_buff_id}" class={styles.link}>
                  {data.item.relic_buff_name ||
                    data.item.relic_buff_id.replace(/_/g, " ")}
                </a>
              </dd>
            </div>
          {/if}
          {#if data.item.scroll_skill_id && data.item.scroll_skill_name}
            <div class={styles.fact}>
              <dt class={styles.label}>Casts</dt>
              <dd>
                <a
                  href="/skills/{data.item.scroll_skill_id}"
                  class={styles.link}
                >
                  {data.item.scroll_skill_name}
                </a>
              </dd>
            </div>
          {/if}
          <div class={styles.fact}>
            <dt class={styles.label}>Consumed on Use</dt>
            <dd>{data.item.infinite_charges ? "No" : "Yes"}</dd>
          </div>
          {#if data.item.cooldown > 0}
            <div class={styles.fact}>
              <dt class={styles.label}>Recharge Time</dt>
              <dd>{data.item.cooldown}s</dd>
            </div>
          {/if}
        </dl>
        <!-- Source: server-scripts/FoodItem.cs:Use; server-scripts/PassiveSkill.cs:GetFoodAndDrinkBuffDurationBonus — Tavern Spirit lengthens food and drink buffs. -->
        {#if data.foodBuffUsesTavernSpirit}
          <p class="mt-4 text-sm text-muted-foreground">
            <a href="/skills/tavern_spirit" class={styles.link}>
              Tavern Spirit
            </a>
            lengthens food and drink buffs.
          </p>
          <!-- Source: server-scripts/PotionItem.cs:GetBuffLevelWithElixirEndurance — learned Elixir Endurance sets a potion buff's rank to 1 + its own rank, except for bandages. -->
        {:else if data.item.potion_buff_id && data.item.cooldown_category !== "Bandages"}
          <p class="mt-4 text-sm text-muted-foreground">
            If you've learned <a
              href="/skills/elixir_endurance"
              class={styles.link}
            >
              Elixir Endurance
            </a>, this buff's rank equals your Elixir Endurance rank plus 1.
          </p>
        {/if}
        {#if data.blockedDuringSeasons}
          <p class="mt-2 text-sm text-muted-foreground">
            Cannot be used during <a
              href="/mechanics/seasonal-events#double-xp"
              class={styles.link}
            >
              Halloween or the Winter Festival
            </a>, when everyone already has Double XP.
          </p>
        {/if}
      </Card.Content>
    </Card.Root>
  {/if}
  <!-- Book Effects (Permanent Stat Gains) -->
  {#if data.item.book_strength_gain > 0 || data.item.book_dexterity_gain > 0 || data.item.book_constitution_gain > 0 || data.item.book_intelligence_gain > 0 || data.item.book_wisdom_gain > 0 || data.item.book_charisma_gain > 0}
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Permanent Stat Gains</Card.Title>
        <Card.Description>
          Reading this book permanently increases the attributes listed below.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <dl class={styles.factList}>
          {#each [["Strength", data.item.book_strength_gain], ["Dexterity", data.item.book_dexterity_gain], ["Constitution", data.item.book_constitution_gain], ["Intelligence", data.item.book_intelligence_gain], ["Wisdom", data.item.book_wisdom_gain], ["Charisma", data.item.book_charisma_gain]] as const as [attribute, gain] (attribute)}
            {#if gain > 0}
              <div class={styles.fact}>
                <dt class={styles.label}>{attribute}</dt>
                <dd class={styles.valuePositive}>+{gain}</dd>
              </div>
            {/if}
          {/each}
        </dl>
      </Card.Content>
    </Card.Root>
  {/if}
  {#if specialMechanics[0]}
    <Card.Root class="bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Special Use</Card.Title>
      </Card.Header>
      <Card.Content class="text-sm">
        <SpecialMechanicText parts={specialMechanics[0].summary} />
      </Card.Content>
    </Card.Root>
  {/if}
  {#if data.fishing_effect}
    <Card.Root class="bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>{data.fishing_effect.title}</Card.Title>
      </Card.Header>
      <Card.Content class="space-y-3 text-sm">
        {#each data.fishing_effect.description_paragraphs as paragraph (paragraph)}
          <p class="text-muted-foreground">
            {paragraph}
          </p>
        {/each}
        <a href={data.fishing_effect.fishing_page_href} class={styles.link}>
          Open Fishing Calculator
        </a>
      </Card.Content>
    </Card.Root>
  {/if}
  <!-- Treasure Map Location -->
  {#if data.item.item_type === "treasure_map" && data.treasureLocation}
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Treasure Location</Card.Title>
      </Card.Header>
      <Card.Content>
        <dl class={styles.factList}>
          <div class={styles.fact}>
            <dt class={styles.label}>Dig Location</dt>
            <dd
              class="flex flex-wrap items-baseline justify-end gap-x-2 @2xl:justify-start"
            >
              <a
                href="/zones/{data.treasureLocation.zone_id}"
                class={styles.link}
              >
                {data.treasureLocation.zone_name}
              </a>
              <MapLink
                entityId={data.treasureLocation.location_id}
                entityType="treasure"
                compact
                name="the dig site"
              />
            </dd>
          </div>
          <div class={styles.fact}>
            <dt class={styles.label}>Required Tool</dt>
            <dd>{@render itemReference("shovel", "Shovel")}</dd>
          </div>
          {#if data.treasureLocation.reward_id && data.treasureLocation.reward_name}
            <div class={styles.fact}>
              <dt class={styles.label}>Reward</dt>
              <dd>
                {@render itemReference(
                  data.treasureLocation.reward_id,
                  data.treasureLocation.reward_name,
                )}
              </dd>
            </div>
          {/if}
        </dl>
      </Card.Content>
    </Card.Root>
  {/if}
  {#if data.item.id === "radiant_aether"}
    <!-- Radiant Aether Effects -->
    <!-- Source: server-scripts/Player.cs:HasRadiantAether -->
    <!-- Source: server-scripts/Combat.cs:DealDamageAt -->
    <!-- Source: server-scripts/ScriptableSkill.cs:TryActivateRadiantAetherForArea -->
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Passive Effects</Card.Title>
        <Card.Description>
          Works only while it is in your main inventory, not in a backpack. Each
          activation uses one.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <dl class={styles.factList}>
          <div class={styles.proseFact}>
            <dt class={styles.label}>Your Ability Lands a Critical Hit</dt>
            <dd>
              15% chance that the hit deals
              <span class={styles.valuePositive}>×3 critical damage</span>
              instead of ×1.5, before the target's Critical Resist.
              <p class="mt-1 text-sm italic text-muted-foreground">
                "Radiant Aether surges - your strike rends the heavens!"
              </p>
            </dd>
          </div>
          <div class={styles.proseFact}>
            <dt class={styles.label}>A Hit Would Kill You</dt>
            <dd>
              15% chance to
              <span class={styles.valuePositive}>restore all HP</span> instead
              of dying.
              <p class="mt-1 text-sm italic text-muted-foreground">
                "Radiant Aether flares within you - you rise anew!"
              </p>
            </dd>
          </div>
          <div class={styles.proseFact}>
            <dt class={styles.label}>An Enemy Area Skill Targets You</dt>
            <dd>
              15% chance to
              <span class={styles.valuePositive}>
                cancel the skill for everyone it targets
              </span>. When several targets carry Radiant Aether, each has a
              smaller chance: 10% with two, 8.3% with three, 6.25% with four.
              <p class="mt-1 text-sm italic text-muted-foreground">
                "Radiant Aether flares brightly - your party withstand [skill
                name]!"
              </p>
            </dd>
          </div>
        </dl>
      </Card.Content>
    </Card.Root>
  {/if}
  {#if data.item.id === "lockpicks"}
    <!-- Source: server-scripts/GatherItem.cs:407-415,446-467 — Lockpicking skill -->
    <Card.Root class="bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Lockpicking</Card.Title>
      </Card.Header>
      <Card.Content>
        <p class="text-sm text-muted-foreground">
          Rogues with the <a href="/skills/lockpicking" class={styles.link}>
            Lockpicking
          </a> veteran skill can open locked chests without their keys. Each attempt
          uses one lockpick and has a 20% success chance.
        </p>
      </Card.Content>
    </Card.Root>
  {/if}
  {#if isAugment && !isArmorSetMetadata && data.augmenters.length > 0}
    <!-- Socketable Augment Usage -->
    <Card.Root class="bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>How to Use</Card.Title>
      </Card.Header>
      <Card.Content>
        <div class="space-y-3">
          <div>
            <div class={styles.label}>Socketing</div>
            <div class={styles.value}>
              Place the augment and an armor or weapon in a crafting station,
              then craft. Crafting uses the augment and permanently adds its
              stats to the equipment. If you have multiple copies of the
              equipment, crafting uses the first copy without an augment.
            </div>
          </div>
          <div>
            <div class={styles.label}>Removing</div>
            <!-- Source: server-scripts/UINpcTrading.cs:393-399,460-465 — quality 2 (magic) = 10,000 gold, quality 3 (epic) = 15,000 gold, quality 4 (legendary) = 20,000 gold, else 5,000 gold -->
            <div class={styles.value}>
              Visit an Augmenter to remove a socketed augment. Removal costs {formatNumber(
                5000,
              )}g for a common augment, {formatNumber(10000)}g for a magic
              augment, {formatNumber(15000)}g for an epic augment, or {formatNumber(
                20000,
              )}g for a legendary augment. The Augmenter returns it to your
              inventory.
            </div>
          </div>
          <div>
            <div class={styles.label}>Augmenter NPCs</div>
            <div class={styles.value}>
              {@render npcList(data.augmenters)}
            </div>
          </div>
          <p class={styles.label}>
            See <a href="/mechanics/crafting#augments" class={styles.link}>
              augment rules
            </a> for which equipment accepts an augment.
          </p>
        </div>
      </Card.Content>
    </Card.Root>
  {/if}
  {#if data.item.recipe_potion_learned_id && data.item.recipe_potion_learned_name && data.taughtRecipes.length === 1 && data.taughtRecipes[0].materials.every((material) => material.item_id)}
    <!-- Teaches Recipe -->
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Teaches Recipe</Card.Title>
      </Card.Header>
      <Card.Content>
        <dl class={styles.factList}>
          <div class={styles.fact}>
            <dt class={styles.label}>Potion</dt>
            <dd>
              {@render itemReference(
                data.item.recipe_potion_learned_id,
                data.item.recipe_potion_learned_name,
              )}
            </dd>
          </div>
          {#if data.item.alchemy_recipe_level_required != null}
            <div class={styles.fact}>
              <dt class={styles.label}>Recipe Tier</dt>
              <dd>{formatTier(data.taughtRecipes[0].tier)}</dd>
            </div>
          {/if}
          {#if data.recipeMaterials[data.item.recipe_potion_learned_id]?.length}
            <div class={styles.fact}>
              <dt class={styles.label}>Materials</dt>
              <dd>
                {@render materialList(
                  data.recipeMaterials[data.item.recipe_potion_learned_id],
                )}
              </dd>
            </div>
          {/if}
        </dl>
      </Card.Content>
    </Card.Root>
  {/if}
  {#if data.item.id === "pack_100_arrows"}
    <ArrowPackEvidence full />
  {:else if data.item.id === "arrow"}
    <ArrowPackEvidence />
  {/if}
  <!-- Pack Contents -->
  {#if packContentRows.length > 0}
    <RelationTable
      title="Pack Contents"
      rows={packContentRows}
      columns={contentColumns("Amount")}
      cell={renderContentCell}
      urlKey="item-{data.item.id}-contents"
      rightAligned={["value"]}
    />
  {/if}
  <!-- Possible Items (for simple random items, not chest-type items) -->
  {#if possibleItemRows.length > 0 && computed.chestRewards.length === 0}
    <RelationTable
      title="Possible Items"
      rows={possibleItemRows}
      columns={contentColumns("Chance")}
      cell={renderContentCell}
      urlKey="item-{data.item.id}-outcomes"
      initialSorting={[{ id: "value", desc: true }]}
      rightAligned={["value"]}
    />
  {/if}
  <!-- Chest Rewards -->
  {#if chestRewardRows.length > 0}
    <RelationTable
      title="Chest Rewards"
      rows={chestRewardRows}
      columns={contentColumns("Chance")}
      cell={renderContentCell}
      urlKey="item-{data.item.id}-rewards"
      initialSorting={[{ id: "value", desc: true }]}
      rightAligned={["value"]}
    >
      {#snippet description()}
        {#if hasFixedChestContents}
          Each opening gives {formatNumber(
            Math.min(data.item.chest_num_items, chestRewardRows.length),
          )} fixed {data.item.chest_num_items === 1 ? "item" : "items"}.
        {:else}
          Each opening gives up to {formatNumber(data.item.chest_num_items)}
          {data.item.chest_num_items === 1 ? "item" : "items"}. An item cannot
          appear twice in one opening.
          {#if computed.chestRewards.some((reward) => reward.scales_with_treasure_hunter)}
            Chances are at 0% Treasure Hunter. Compare them at your skill with
            the
            <a
              href="/professions/treasure_hunter#calculator"
              class={styles.link}
            >
              Treasure Hunter calculator
            </a>.
          {/if}
        {/if}
      {/snippet}
    </RelationTable>
  {/if}
  {#if hasMechanicsNotes}
    <Card.Root class="bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Mechanics</Card.Title>
      </Card.Header>
      <Card.Content class="space-y-2 text-sm">
        {#if isBackpack}
          <div class="space-y-2 text-muted-foreground">
            <p>
              Equip this backpack to add inventory slots. See
              <a href="/mechanics/inventory#backpacks" class={styles.link}>
                backpack storage rules
              </a>
              for slot counts and where each bag comes from.
            </p>
          </div>
        {/if}
        {#if isFurniture}
          <p class="text-muted-foreground">
            Place it in a house your account owns. See
            <a href="/mechanics/housing#furniture" class={styles.link}>
              what each piece of furniture does
            </a>.
          </p>
        {/if}
        {#if isHouseChestStructure}
          <div class="space-y-2 text-muted-foreground">
            <p>
              House chest use requires owning a house. See
              <a href="/mechanics/inventory#house-chests" class={styles.link}>
                house chest storage rules
              </a>
              for slot ranges, costs, and house locations.
            </p>
          </div>
        {/if}
        {#if isSetPiece}
          <p class="text-muted-foreground">
            Set bonuses count only equipped pieces with durability left. See
            <a href="/mechanics/inventory#armor-sets" class={styles.link}>
              armor set rules
            </a>
            for the piece thresholds.
          </p>
        {/if}
        {#if showsAugmentNote}
          <p class="text-muted-foreground">
            Augments attach to equipment at a Craft Station. See
            <a href="/mechanics/crafting#augments" class={styles.link}>
              augment rules
            </a>
            for compatibility and removal.
          </p>
        {/if}
        {#if isCostume}
          <p class="text-muted-foreground">
            Using a costume saves its appearance to your wardrobe. See
            <a href="/mechanics/housing#appearance" class={styles.link}>
              wardrobe and appearance rules
            </a>.
          </p>
        {/if}
        {#if isTravelItem}
          <p class="text-muted-foreground">
            See
            <a href="/mechanics/world#binding-and-travel" class={styles.link}>
              binding and travel rules
            </a>
            for bind points and where travel items cannot be used.
          </p>
        {/if}
        {#if isPet}
          <div class="space-y-2 text-muted-foreground">
            <!-- Source: server-scripts/Player.cs:4797-4827 — using the item summons the pet, or dismisses the one it already summoned. -->
            <p>
              Use the whistle to summon the pet. Using it again dismisses that
              pet. Three pets can follow you at once.
            </p>
            <!-- Source: server-scripts/FriendlyPetFollowerItem.cs:16-23,58-80 — name rules and the default name. -->
            <p>
              Right-click the whistle in your inventory to name the pet. A name
              holds up to 20 characters and accepts letters, spaces,
              apostrophes, and hyphens. Without a name the pet is called
              "&lt;your character&gt;'s pet".
            </p>
            <!-- Source: server-scripts/PetFriendly.cs:401-408 — the follower teleports to its owner past 24 units. -->
            <!-- Source: server-scripts/PetFriendly.cs:391-398,445-466 — a follower without its inventory whistle is removed. -->
            <p>
              The pet follows you and catches up when it falls far behind. It
              leaves if its whistle is not in your inventory. It is cosmetic and
              takes no part in combat. See
              <a href="/summons#how-summons-work" class={styles.link}>
                friendly follower rules
              </a>
              for how pets compare with other followers.
            </p>
          </div>
        {/if}
      </Card.Content>
    </Card.Root>
  {/if}
  {#if data.workstation}
    <RelationTable
      reflow
      title="Placed in the World"
      mapTarget={(row) => ({
        entityId: row.id,
        entityType: row.entityType,
        name: `${data.item.name} in ${row.sub_zone_name ?? row.zone_name}`,
      })}
      rows={data.workstation.worldStations}
      columns={stationColumns}
      cell={renderStationCell}
      urlKey="item-{data.item.id}-stations"
    />
  {/if}

  <!-- Where to get it -->
  {#if !isArmorSetMetadata && (data.coverage?.kind === "contents" || data.coverage?.kind === "unknown")}
    <EvidenceNote>
      {data.coverage.explanation}
      <a class="reference-link inline-block min-h-6" href="/source-coverage">
        Source coverage
      </a>
      {#if data.coverage.kind === "contents"}
        <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {#each data.coverage.chests as chest (chest.id)}
            <li>
              <a
                class="reference-link inline-flex min-h-8 items-center"
                href={`/items/${chest.id}`}
              >
                {chest.name}
              </a>
            </li>
          {/each}
        </ul>
      {/if}
    </EvidenceNote>
  {/if}
  {#if !isArmorSetMetadata && (data.coverage?.kind === "currency" || data.coverage?.kind === "unavailable" || data.acquisitionNotes.length > 0)}
    <Card.Root class="bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Sources</Card.Title>
      </Card.Header>
      <Card.Content class="space-y-2 text-sm">
        {#each data.acquisitionNotes as note (note)}
          <p>{note}</p>
        {/each}
        {#if data.coverage?.kind === "currency" || data.coverage?.kind === "unavailable"}
          <p>{data.coverage.explanation}</p>
        {/if}
      </Card.Content>
    </Card.Root>
  {/if}
  <!-- Dropped By -->
  {#if computed.droppedBy.length > 1}
    <RelationTable
      searchPlaceholder={computed.droppedBy.length > 10
        ? "Search monsters or zones"
        : undefined}
      renderToolbar={computed.droppedBy.length > 10 || canRepeat
        ? dropToolbar
        : undefined}
      reflow
      title="Dropped By"
      paginateStaticHtml={false}
      mapTarget={dropMapTarget}
      description={computed.droppedBy.some((d) => d.hunt?.boosted)
        ? huntingOdds
        : undefined}
      rows={computed.droppedBy}
      columns={dropColumns}
      cell={renderDropCell}
      urlKey="item-{data.item.id}-drops"
      initialSorting={[{ id: "chance", desc: true }]}
      rightAligned={["chance", "level"]}
    />
  {/if}
  <!-- Dropped by Altar Boss -->
  {#if computed.rewardedByAltars.length > 0}
    <RelationTable
      reflow
      title="Dropped by Altar Boss"
      mapTarget={(altar) =>
        mapTarget("altar")(altar.altar_id, altar.altar_name)}
      rows={computed.rewardedByAltars}
      columns={altarDropColumns}
      cell={renderAltarDropCell}
      urlKey="item-{data.item.id}-altar-drops"
      initialSorting={[{ id: "drop_rate", desc: true }]}
      rightAligned={["drop_rate"]}
    />
  {/if}

  <!-- Sold By -->
  {#if computed.soldBy.length > 1}
    <div class="offers">
      <RelationTable
        reflow
        title="Sold By"
        mapTarget={(vendor) => mapTarget("npc")(vendor.npc_id, vendor.npc_name)}
        rows={computed.soldBy}
        columns={vendorColumns}
        cell={renderVendorCell}
        urlKey="item-{data.item.id}-vendors"
        rightAligned={["price"]}
      />
    </div>
  {/if}
  <!-- Seasonal Shop -->
  {#if data.sources.seasonal.length > 0}
    <!-- Source: server-scripts/NpcTrading.cs:VisibleSaleItemsFor — repair merchants add the seasonal items to their stock while the season runs. -->
    <Card.Root class="bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Seasonal Shop</Card.Title>
      </Card.Header>
      <Card.Content class="space-y-3">
        <!--
              Two columns keep every price at the right edge from sm up. On
              narrow phones every row stacks its price under its season, so no
              row wraps differently from another.
            -->
        <div
          class="grid grid-cols-1 gap-y-3 sm:grid-cols-[auto_1fr] sm:items-baseline sm:gap-x-4 sm:gap-y-2"
        >
          {#each data.sources.seasonal as offer (`${offer.season}_${offer.currency_item_id}_${offer.price}`)}
            <SeasonLabel season={offer.season} variant="inline" />
            <div class="-mt-2 sm:mt-0 sm:text-right">
              <VendorPrice {offer} />
            </div>
          {/each}
        </div>
        <p class={styles.label}>
          Every <a
            href="/npcs?npcs.role_keys=can_repair_equipment"
            class={styles.link}
          >
            repair merchant
          </a> sells it while the event runs.
        </p>
      </Card.Content>
    </Card.Root>
  {/if}
  <!-- Rewarded by Quests -->
  {#if computed.rewardedBy.length > 0 && !(compactFacts && reward)}
    <RelationTable
      title="Rewarded by Quests"
      rows={computed.rewardedBy as QuestRow[]}
      columns={questColumns(computed.rewardedBy as QuestRow[])}
      reflow
      mapTarget={questMapTarget}
      cell={renderQuestCell}
      urlKey="item-{data.item.id}-quest-rewards"
      initialSorting={[{ id: "level_recommended", desc: false }]}
      rightAligned={["level_recommended"]}
    />
  {/if}
  <!-- Provided by Quests -->
  {#if computed.providedByQuests.length > 0}
    <RelationTable
      title="Provided by Quests"
      rows={computed.providedByQuests as QuestRow[]}
      columns={questColumns(computed.providedByQuests as QuestRow[])}
      reflow
      mapTarget={questMapTarget}
      cell={renderQuestCell}
      urlKey="item-{data.item.id}-quest-provided"
      initialSorting={[{ id: "level_recommended", desc: false }]}
      rightAligned={["level_recommended"]}
    />
  {/if}
  <!-- Rewarded by Treasure Maps -->
  {#if computed.rewardedByTreasureMaps.length > 0}
    <RelationTable
      reflow
      title="Rewarded by Treasure Maps"
      rows={computed.rewardedByTreasureMaps}
      columns={treasureMapColumns}
      cell={renderTreasureMapCell}
      urlKey="item-{data.item.id}-treasure-maps"
    />
  {/if}
  {#if hasCraftingRecipe && !recipeBesideTooltip}
    {@render craftingRecipe()}
  {/if}
  {#if data.redactedRecipes.result > 0 && !computed.craftedFrom?.length}
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Crafted from Recipe</Card.Title>
      </Card.Header>
      <Card.Content>
        <RedactedEntry kind="recipe" count={data.redactedRecipes.result} />
      </Card.Content>
    </Card.Root>
  {/if}
  {#if data.item.taught_by_recipe_id && data.item.taught_by_recipe_name && computed.craftedFrom.length > 0}
    <!-- Crafted by -->
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Crafted By</Card.Title>
      </Card.Header>
      <Card.Content>
        <dl class={styles.factList}>
          <div class={styles.fact}>
            <dt class={styles.label}>Recipe</dt>
            <dd>
              {@render itemReference(
                data.item.taught_by_recipe_id,
                data.item.taught_by_recipe_name,
              )}
            </dd>
          </div>
          {#if data.item.alchemy_recipe_level_required != null}
            <div class={styles.fact}>
              <dt class={styles.label}>Recipe Tier</dt>
              <dd>
                {formatTier(
                  computed.craftedFrom[0]?.tier ??
                    data.item.alchemy_recipe_level_required,
                )}
              </dd>
            </div>
          {/if}
          {#if computed.craftedFrom[0].materials.length > 0}
            <div class={styles.fact}>
              <dt class={styles.label}>Materials</dt>
              <dd>{@render materialList(computed.craftedFrom[0].materials)}</dd>
            </div>
          {/if}
        </dl>
        <a
          href={resolve("/recipes/[id]", {
            id: computed.craftedFrom[0].recipe_id,
          })}
          class="mt-4 inline-block text-sm {styles.link}"
        >
          View the Recipe
        </a>
      </Card.Content>
    </Card.Root>
  {/if}
  {#if computed.createdFromMerge && computed.createdFromMerge.length > 0}
    <!-- Created From (shown when no stats and not a merge item) -->
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Created From</Card.Title>
      </Card.Header>
      <Card.Content>
        <dl class={styles.factList}>
          <div class={styles.fact}>
            <dt class={styles.label}>Components</dt>
            <dd>
              {@render itemList(computed.createdFromMerge)}
            </dd>
          </div>
        </dl>
      </Card.Content>
    </Card.Root>
  {/if}
  {#if data.item.id === "primal_essence" && data.essenceTraders.length > 0}
    <!-- Primal Essence Acquisition -->
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>How to Acquire</Card.Title>
      </Card.Header>
      <Card.Content>
        <dl class={styles.factList}>
          <div class={styles.fact}>
            <dt class={styles.label}>Trade Equipment To</dt>
            <dd>
              {@render npcList(data.essenceTraders)}
            </dd>
          </div>
          <div class={styles.fact}>
            <dt class={styles.label}>Accepts</dt>
            <dd>Equipment of Magic quality or higher</dd>
          </div>
          <div class={styles.fact}>
            <dt class={styles.label}>Amount Received</dt>
            <!-- Source: server-scripts/Utils.cs:getPrimalEssenceAmount — ceil(sellPrice * 0.06f), rounded up to a whole essence -->
            <dd>6% of sell price, rounded up</dd>
          </div>
        </dl>
      </Card.Content>
    </Card.Root>
  {/if}
  {#if data.item.id === "blessed_rune" && data.priestesses.length > 0}
    <!-- Blessed Rune Origin -->
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Acquisition</Card.Title>
      </Card.Header>
      <Card.Content>
        <dl class={styles.factList}>
          <div class={styles.fact}>
            <dt class={styles.label}>Created From</dt>
            <dd>
              {@render itemReference("cursed_rune", "Cursed Rune")}
            </dd>
          </div>
          <div class={styles.fact}>
            <dt class={styles.label}>Blessing Cost</dt>
            <dd class={styles.valueCurrency}>{formatNumber(75)}g per rune</dd>
          </div>
          <div class={styles.fact}>
            <dt class={styles.label}>Blessed By</dt>
            <dd>
              {@render npcList(data.priestesses)}
            </dd>
          </div>
        </dl>
      </Card.Content>
    </Card.Root>
  {/if}
  <!-- Gathered From -->
  {#if computed.gatheredFrom.length > 1}
    <RelationTable
      reflow
      title="Gathered From"
      mapTarget={gatherTarget}
      rows={computed.gatheredFrom}
      columns={gatherColumns}
      cell={renderGatherCell}
      urlKey="item-{data.item.id}-gathers"
      initialSorting={[{ id: "rate", desc: true }]}
      rightAligned={["rate", "amount"]}
      description={computed.gatheredFrom.some((g) => g.is_fishing_spot)
        ? fishingAssumptions
        : computed.gatheredFrom.some((g) => g.mining)
          ? miningLink
          : undefined}
    />
  {/if}
  <!-- Found in Chests -->
  {#if computed.foundInChests.length > 0}
    <RelationTable
      reflow
      title="Found in Chests"
      mapTarget={(chest) =>
        mapTarget("chest")(chest.chest_id, chestName(chest.zone_name))}
      rows={computed.foundInChests}
      columns={chestColumns}
      cell={renderChestCell}
      urlKey="item-{data.item.id}-chests"
      initialSorting={[{ id: "rate", desc: true }]}
      rightAligned={["rate"]}
    />
  {/if}
  {#if computed.foundInPacks.length > 0}
    <RelationTable
      title="Found in Packs"
      rows={computed.foundInPacks}
      columns={packColumns}
      cell={renderPackCell}
      urlKey="item-{data.item.id}-packs"
      rightAligned={["amount"]}
    />
  {/if}
  <!-- Found in Random Loot -->
  {#if computed.foundInRandomLoot.length > 0}
    <RelationTable
      title="Found in Random Loot"
      rows={computed.foundInRandomLoot}
      columns={randomLootColumns}
      cell={renderRandomLootCell}
      urlKey="item-{data.item.id}-random-loot"
      initialSorting={[{ id: "probability", desc: true }]}
      rightAligned={["probability"]}
    />
  {/if}
  <!-- Milldenn Market -->
  {#if data.sources.market.length > 1}
    <RelationTable
      reflow
      title="Milldenn Market"
      mapTarget={marketMapTarget}
      rows={data.sources.market}
      columns={marketColumns}
      cell={renderMarketCell}
      urlKey="item-{data.item.id}-market"
      rightAligned={["stockChance", "price", "lot"]}
      description={marketNote}
      counted={data.sources.market.length > 1}
    />
  {/if}

  <!-- What it is for -->
  <!-- Used in Recipes -->
  {#if computed.usedInRecipes.length > 0 && !(compactFacts && recipeUse)}
    <RelationTable
      title="Used in Recipes"
      rows={computed.usedInRecipes}
      count={(data.usages.recipes?.length ?? 0) + data.redactedRecipes.material}
      columns={recipeUseColumns}
      cell={renderRecipeUseCell}
      urlKey="item-{data.item.id}-recipes"
      initialSorting={[{ id: "result_item_name", desc: false }]}
      rightAligned={["amount"]}
      description={data.regionalCooking.some((r) => r.role === "meat")
        ? meatRequests
        : undefined}
    />
  {/if}
  <!-- Required for Quests -->
  {#if computed.neededForQuests.length > 0}
    <RelationTable
      title="Required for Quests"
      rows={computed.neededForQuests as QuestRow[]}
      count={(data.usages.quests?.length ?? 0) + data.redactedQuests}
      columns={questColumns(computed.neededForQuests as QuestRow[])}
      reflow
      mapTarget={questMapTarget}
      cell={renderQuestCell}
      urlKey="item-{data.item.id}-quest-needs"
      initialSorting={[{ id: "level_recommended", desc: false }]}
      rightAligned={["level_recommended"]}
    />
  {/if}
  {#if data.usages.merges.length > 0 && data.usages.merges[0].all_components.every((component) => component.item_id)}
    <!-- Combine To Create -->
    {@const mergeTarget = data.usages.merges[0]}
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Combine to Create</Card.Title>
      </Card.Header>
      <Card.Content>
        <dl class={styles.factList}>
          <div class={styles.fact}>
            <dt class={styles.label}>Components</dt>
            <dd>
              {@render itemList(mergeTarget.all_components)}
            </dd>
          </div>
          <div class={styles.fact}>
            <dt class={styles.label}>Creates</dt>
            <dd>
              {@render itemReference(
                mergeTarget.result_item_id,
                mergeTarget.result_item_name,
              )}
            </dd>
          </div>
        </dl>
      </Card.Content>
    </Card.Root>
  {/if}
  <!-- Currency For -->
  {#if computed.usedAsCurrencyFor.length > 0}
    <RelationTable
      title="Currency For"
      rows={computed.usedAsCurrencyFor}
      columns={currencyColumns}
      cell={renderCurrencyCell}
      urlKey="item-{data.item.id}-currency"
      rightAligned={["price"]}
    />
  {/if}
  {#if data.item.id === "token_of_redemption" && data.veteranMasters.length > 0}
    <!-- Token of Redemption Usage -->
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Usage</Card.Title>
      </Card.Header>
      <Card.Content class="space-y-3">
        <dl class={styles.factList}>
          <div class={styles.fact}>
            <dt class={styles.label}>Purpose</dt>
            <dd>Reset your veteran skills</dd>
          </div>
          <div class={styles.fact}>
            <dt class={styles.label}>Cost</dt>
            <!-- Source: server-scripts/Utils.cs:priceResetVeteranSkills (priceResetVeteranSkills = 10000), Npc.cs:1851-1861 -->
            <dd>{formatNumber(10000)}g + Token of Redemption</dd>
          </div>
          <div class={styles.fact}>
            <dt class={styles.label}>Reset at</dt>
            <dd>
              {@render npcList(data.veteranMasters)}
            </dd>
          </div>
        </dl>
        <GameBugNote id="veteran-points" />
      </Card.Content>
    </Card.Root>
  {/if}
  {#if data.item.id === "cursed_rune" && data.priestesses.length > 0}
    <!-- Cursed Rune Blessing -->
    <Card.Root class="@container bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>Blessing</Card.Title>
      </Card.Header>
      <Card.Content>
        <dl class={styles.factList}>
          <div class={styles.fact}>
            <dt class={styles.label}>Converts To</dt>
            <dd>
              {@render itemReference("blessed_rune", "Blessed Rune")}
            </dd>
          </div>
          <div class={styles.fact}>
            <dt class={styles.label}>Cost</dt>
            <dd class={styles.valueCurrency}>{formatNumber(75)}g per rune</dd>
          </div>
          <div class={styles.fact}>
            <dt class={styles.label}>Available From</dt>
            <dd>
              {@render npcList(data.priestesses)}
            </dd>
          </div>
        </dl>
      </Card.Content>
    </Card.Root>
  {/if}
  <!-- Required to Activate Altars -->
  {#if computed.requiredForAltars.length > 0}
    <RelationTable
      title="Required to Activate Altars"
      mapTarget={(altar) =>
        mapTarget("altar")(altar.altar_id, altar.altar_name)}
      rows={computed.requiredForAltars}
      columns={altarUseColumns}
      cell={renderAltarUseCell}
      urlKey="item-{data.item.id}-altars"
    />
  {/if}
  <!-- Required for Portals -->
  {#if computed.requiredForPortals.length > 0}
    <RelationTable
      title="Required for Portals"
      mapTarget={(portal) =>
        mapTarget("portal")(
          portal.portal_id,
          `Portal in ${portal.from_zone_name}`,
        )}
      rows={computed.requiredForPortals}
      columns={portalColumns}
      cell={renderPortalCell}
      urlKey="item-{data.item.id}-portals"
    />
  {/if}
  <!-- Opens Chests -->
  {#if computed.opensChests.length > 0}
    <RelationTable
      title="Opens Chests"
      mapTarget={(chest) =>
        mapTarget("chest")(chest.chest_id, chestName(chest.zone_name))}
      rows={computed.opensChests}
      columns={opensChestColumns}
      cell={renderOpensChestCell}
      urlKey="item-{data.item.id}-opens-chests"
      initialSorting={[{ id: "gold_min", desc: true }]}
      rightAligned={["gold_min"]}
    />
  {/if}
  {#if data.augmentChains}
    <Card.Root class="bg-muted/30">
      <Card.Header>
        <Card.Title level={2}>
          {data.augmentChains.currentId
            ? "Augment Upgrades"
            : "Augment Upgrade Uses"}
        </Card.Title>
      </Card.Header>
      <Card.Content>
        <AugmentUpgradeChains
          catalyst={data.augmentChains.catalyst}
          families={data.augmentChains.families}
          currentId={data.augmentChains.currentId}
        />
      </Card.Content>
    </Card.Root>
  {/if}
</div>

<style>
  @container relation (width < 55rem) {
    .offers :global(tbody tr:nth-child(even)) {
      background: transparent;
    }
    /* Vendor, location and cost form one offer. The icon is 28px with an 8px gap. */
    .offers :global(tbody tr) {
      row-gap: 0.25rem;
      padding-block: 1rem;
    }
    .offers :global(tbody tr td[data-field="npc_name"]) {
      font-weight: 600;
    }
    .offers :global(tbody tr td[data-field="map"]) {
      grid-row: 1 / 3;
    }
    .offers :global(tbody tr td[data-field="zone"]) {
      grid-column: 1 / 3;
      grid-row: 2;
    }
    .offers :global(tbody tr td[data-field="zone"] a) {
      color: var(--muted-foreground);
    }
    .offers :global(td[data-field="price"] .ml-auto) {
      margin-inline-start: 0;
      text-align: left;
    }
    .offers :global(tbody tr td:has(.field-label)) {
      justify-content: flex-start;
      padding-inline-start: 2.25rem;
      gap: 0.375rem;
      text-align: left;
      font-size: 0.875rem;
    }
    .offers
      :global(td:is([data-field="zone"], [data-field="price"]) .field-label) {
      display: none;
    }
  }
</style>
