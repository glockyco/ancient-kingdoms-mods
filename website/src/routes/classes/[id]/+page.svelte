<script lang="ts">
  import { rageCostLabel } from "#lib/skills/skill-scaling.ts";
  import { detailTitle } from "#lib/seo/title.ts";
  import { restoreItemFilters } from "#lib/components/ui/data-table/item-filters.ts";
  import {
    compareRecommendedLevels,
    formatRecommendedLevel,
  } from "#lib/utils/quests.ts";
  import RoundingDefinition from "#lib/components/RoundingDefinition.svelte";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import { untrack } from "svelte";
  import {
    DataTable,
    DataTableFacetedFilter,
    DataTableRangeFilter,
    DataTableStatPanel,
    DataTableStatToggle,
    type ColumnDef,
    type Cell,
    type Row,
    type Header,
    type TanstackTable,
  } from "#lib/components/ui/data-table/index.ts";
  import { createStatPanelState } from "#lib/utils/stat-panel-state.svelte.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import QuestTypeBadge from "#lib/components/QuestTypeBadge.svelte";
  import QuestFlagBadges from "#lib/components/QuestFlagBadges.svelte";
  import {
    SOURCE_TYPE_CONFIG,
    type ItemSourceType,
  } from "#lib/constants/source-types.ts";

  import {
    getClassConfig,
    getRaceDisplayName,
    getResourceDisplayName,
    ALL_CLASS_IDS,
  } from "#lib/utils/classes.ts";
  import { QUALITY_NAMES } from "#lib/constants/quality.ts";
  import Seo from "#lib/components/Seo.svelte";
  import {
    formatEquipmentCategory,
    formatSkillType,
    formatNumber,
    getQualityTextColorClass,
  } from "#lib/utils/format.ts";
  import {
    formatLinearDuration,
    formatLinearValue,
  } from "#lib/utils/formatSkillEffect.ts";
  import { getSkillCategoryKey } from "#lib/utils/skill-category.ts";
  import { getItemTooltips } from "#lib/queries/items.ts";
  import type {
    ClassSkill,
    ClassItem,
    ClassQuest,
  } from "#lib/queries/classes.server.ts";
  import Zap from "@lucide/svelte/icons/zap";
  import Package from "@lucide/svelte/icons/package";
  import Gem from "@lucide/svelte/icons/gem";
  import Scroll from "@lucide/svelte/icons/scroll";
  import EntityLink from "#lib/components/EntityLink.svelte";

  let { data } = $props();

  // Stat filter state - precomputed at build time
  const itemStatKeys = untrack(() => data.itemStatKeys);
  const statPanel = createStatPanelState("class-stats-panel-open");

  // Parse compatible races from JSON string (sorted alphabetically)
  const races = $derived(
    (JSON.parse(data.class.compatible_races) as string[])
      .map(getRaceDisplayName)
      .sort(),
  );

  const lightWeaponSkills = untrack(() =>
    data.skills.filter(
      (skill) => skill.required_weapon_category === "WeaponDagger",
    ),
  );
  // Sorted class IDs for sibling nav (alphabetical)
  const sortedClassIds = [...ALL_CLASS_IDS].sort();

  function getDifficultyLabel(difficulty: number): string {
    if (difficulty === 1) return "Easy";
    if (difficulty === 2) return "Medium";
    return "Hard";
  }

  function getDifficultyColor(difficulty: number): string {
    if (difficulty === 1) return "text-green-700 dark:text-green-400";
    if (difficulty === 2) return "text-yellow-700 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  }

  // --- Tooltip loading (async, client-side) ---
  let tooltips = $state<Map<string, string>>(new Map());
  let tooltipFetchController: AbortController | null = null;

  async function fetchTooltipsForRows(
    visibleRows: ClassItem[],
    adjacentRows: ClassItem[],
  ) {
    tooltipFetchController?.abort();
    tooltipFetchController = new AbortController();
    const signal = tooltipFetchController.signal;

    const allIds = [...visibleRows, ...adjacentRows].map((r) => r.id);
    const uniqueIds = [...new Set(allIds)];
    const missingIds = uniqueIds.filter((id) => !tooltips.has(id));

    if (missingIds.length === 0) return;

    try {
      const newTooltips = await getItemTooltips(missingIds);
      if (signal.aborted) return;
      tooltips = new Map([...tooltips, ...newTooltips]);
    } catch {
      // DB not loaded yet on initial page load
    }
  }

  function handleVisibleRowsChange(
    visibleRows: ClassItem[],
    adjacentRows: ClassItem[],
  ) {
    fetchTooltipsForRows(visibleRows, adjacentRows);
  }

  // --- Quality display ---
  const qualities = QUALITY_NAMES.map((name, value) => ({ name, value }));

  // --- Skills Table ---

  // Format a LinearValue JSON string as a cost display.
  function formatSkillCost(
    raw: string | null,
    reduction?: number,
    max = 1,
  ): string {
    if (!raw) return "—";
    const lv = JSON.parse(raw) as {
      base_value: number;
      bonus_per_level: number;
    };
    if (lv.base_value === 0 && lv.bonus_per_level === 0) return "—";
    return reduction
      ? rageCostLabel(lv, reduction, max)
      : formatLinearValue(lv, undefined);
  }

  // Format a LinearValue JSON string as a cooldown display (e.g. "8s", "—")
  function formatSkillCooldown(raw: string | null): string {
    if (!raw) return "—";
    const lv = JSON.parse(raw) as {
      base_value: number;
      bonus_per_level: number;
    };
    if (lv.base_value === 0 && lv.bonus_per_level === 0) return "—";
    return formatLinearDuration(lv.base_value, lv.bonus_per_level);
  }

  // untrack: resource_type is static (prerendered), never changes at runtime
  const costColumnHeader = untrack(() =>
    data.class.resource_type === "energy" ? "Rage Cost" : "Mana Cost",
  );
  const showSkillCost = untrack(() => data.class.resource_type !== "songs");

  // Which consumable cost field to use.
  const costField = untrack(() =>
    data.class.resource_type === "energy" ? "energy_cost" : "mana_cost",
  );

  // Tier exclusion limits from game rules (PlayerSkills.cs)
  const TIER_MAX_PICKS: Record<number, number> = { 1: 2, 2: 1, 3: 2, 4: 1 };

  // Count available skills per tier for this class (for annotations)
  const tierSkillCounts = $derived(
    (() => {
      const counts: Record<number, number> = {};
      for (const skill of data.skills) {
        if (skill.tier > 0 && !skill.base_skill && !skill.is_veteran) {
          counts[skill.tier] = (counts[skill.tier] ?? 0) + 1;
        }
      }
      return counts;
    })(),
  );

  const skillProgressionBounds = $derived(
    (() => {
      const tierPositions = data.skills
        .filter((skill) => skill.tier > 0 && !skill.is_veteran)
        .map((skill) => skill.class_skill_position);

      if (tierPositions.length === 0) {
        throw new Error(
          `Class ${data.class.id} has no tiered skill progression`,
        );
      }

      return {
        lastTierPosition: Math.max(...tierPositions),
      };
    })(),
  );

  function getSkillCategoryDisplay(skill: ClassSkill): string {
    const key = getSkillCategoryKey(
      skill,
      skillProgressionBounds.lastTierPosition,
    );
    if (skill.tier > 0 && !skill.base_skill && !skill.is_veteran) {
      const maxPicks = TIER_MAX_PICKS[skill.tier];
      const available = tierSkillCounts[skill.tier] ?? 0;
      if (maxPicks && available > 0) {
        return `${key} (${maxPicks} of ${available})`;
      }
    }
    return key;
  }

  // Unique skill types for filter (player skills)
  const uniqueSkillTypes = $derived(
    Array.from(new Set(data.skills.map((s) => s.skill_type))).sort(),
  );

  // Unique categories for filter (in logical order, using keys without annotations)
  const uniqueSkillCategories = $derived(
    (() => {
      const cats = new Set(
        data.skills.map((skill) =>
          getSkillCategoryKey(skill, skillProgressionBounds.lastTierPosition),
        ),
      );
      const order = [
        "Base",
        "Core",
        "Tier 1",
        "Tier 2",
        "Tier 3",
        "Tier 4",
        "Mastery",
        "Utility",
        "Veteran",
      ];
      return order.filter((c) => cats.has(c));
    })(),
  );

  const skillColumns: ColumnDef<ClassSkill>[] = [
    {
      accessorKey: "name",
      meta: { wrap: true },
      header: "Skill",
      enableHiding: false,
    },
    {
      id: "category",
      meta: { wrap: true },
      header: "Category",
      accessorFn: (row) =>
        getSkillCategoryKey(row, skillProgressionBounds.lastTierPosition),
      sortFn: (rowA, rowB) => {
        const categoryOrder = [
          "Base",
          "Core",
          "Tier 1",
          "Tier 2",
          "Tier 3",
          "Tier 4",
          "Mastery",
          "Utility",
          "Veteran",
        ];

        const categoryDifference =
          categoryOrder.indexOf(
            getSkillCategoryKey(
              rowA.original,
              skillProgressionBounds.lastTierPosition,
            ),
          ) -
          categoryOrder.indexOf(
            getSkillCategoryKey(
              rowB.original,
              skillProgressionBounds.lastTierPosition,
            ),
          );

        return (
          categoryDifference ||
          rowA.original.class_skill_position -
            rowB.original.class_skill_position
        );
      },
      filterFn: (row, _columnId, filterValue: string[]) => {
        if (!filterValue || filterValue.length === 0) return true;
        return filterValue.includes(
          getSkillCategoryKey(
            row.original,
            skillProgressionBounds.lastTierPosition,
          ),
        );
      },
    },
    {
      accessorKey: "skill_type",
      header: "Type",
      filterFn: (row, columnId, filterValue: string[]) => {
        const value = row.getValue(columnId) as string;
        if (!filterValue || filterValue.length === 0) return true;
        return filterValue.includes(value);
      },
    },
    {
      accessorKey: "required_spent_points",
      meta: { wrapHeader: true },
      header: "Req. Points",
    },
    {
      accessorKey: "level_required",
      meta: { wrapHeader: true },
      header: "Req. Level",
    },
    {
      id: "prerequisites",
      meta: { wrap: true },
      header: "Prerequisites",
      enableSorting: false,
      accessorFn: (row) =>
        [row.prerequisite_skill_name, row.prerequisite2_skill_name]
          .filter(Boolean)
          .join(", "),
    },
    {
      accessorKey: "max_level",
      meta: { wrapHeader: true },
      header: "Max. Rank",
    },
    {
      accessorKey: "effect",
      minSize: 192,
      meta: { wrap: true },
      header: "Effect",
      enableSorting: false,
    },
    ...(!showSkillCost
      ? []
      : [
          {
            id: "cost",
            header: costColumnHeader,
            enableSorting: false,
            accessorFn: (row: ClassSkill) =>
              formatSkillCost(
                costField === "energy_cost" ? row.energy_cost : row.mana_cost,
                costField === "energy_cost"
                  ? row.energy_cost_reduction
                  : undefined,
                row.max_level,
              ),
          },
        ]),

    {
      id: "cooldown",
      header: "Cooldown",
      enableSorting: false,
      accessorFn: (row) => formatSkillCooldown(row.cooldown),
    },
    {
      id: "cast_time",
      header: "Cast Time",
      enableSorting: false,
      accessorFn: (row) => formatSkillCooldown(row.cast_time),
    },
  ];

  // --- Items Table ---

  // Unique slots for filter
  const uniqueSlots = $derived(
    Array.from(
      new Set(data.items.map((i) => i.slot).filter(Boolean)),
    ).sort() as string[],
  );

  const itemColumns: ColumnDef<ClassItem>[] = [
    { accessorKey: "name", header: "Name", meta: { wrap: true } },
    {
      accessorKey: "item_level",
      header: "Item Level",
      meta: { phoneWidth: 102, wrapHeader: true },
    },
    {
      accessorKey: "level_required",
      header: "Level",
      filterFn: (
        row,
        columnId,
        filterValue: [number | null, number | null],
      ) => {
        const value = row.getValue(columnId) as number | null;
        if (!filterValue) return true;
        const [min, max] = filterValue;
        if (min === null && max === null) return true;
        if (value === null || value === 0) return min === null || min === 0;
        if (min !== null && value < min) return false;
        if (max !== null && value > max) return false;
        return true;
      },
    },
    {
      accessorKey: "slot",
      header: "Slot",
      filterFn: (row, columnId, filterValue: string[]) => {
        const value = row.getValue(columnId) as string | null;
        if (!filterValue || filterValue.length === 0) return true;
        return value != null && filterValue.includes(value);
      },
    },
    {
      id: "sources",
      header: "Sources",
      enableSorting: false,
      accessorFn: (row) => row.sources.length,
    },
    {
      id: "min_source_level",
      header: "Source Level",
      accessorFn: (row) => row.min_source_level,
      filterFn: (
        row,
        _columnId,
        filterValue: [number | null, number | null],
      ) => {
        const value = row.original.min_source_level;
        if (!filterValue) return true;
        const [min, max] = filterValue;
        if (min === null && max === null) return true;
        if (value === null) return true;
        if (min !== null && value < min) return false;
        if (max !== null && value > max) return false;
        return true;
      },
    },
    // Hidden — for filtering only
    {
      id: "quality",
      header: "Quality",
      enableHiding: false,
      accessorFn: (row) => row.quality,
      filterFn: (row, _columnId, filterValue: string[]) => {
        if (!filterValue || filterValue.length === 0) return true;
        return filterValue.includes(String(row.original.quality));
      },
    },
    // Hidden — stats filter column
    {
      id: "stats",
      header: "Stats",
      enableHiding: false,
      enableSorting: false,
      filterFn: (
        row: Row<ClassItem>,
        _columnId: string,
        filterValue: { stats: string[]; mode: "any" | "all" },
      ) => {
        if (!filterValue || filterValue.stats.length === 0) return true;
        const rowStatKeys = itemStatKeys[row.original.id] ?? [];
        const { stats, mode } = filterValue;
        if (mode === "all") {
          return stats.every((stat) => rowStatKeys.includes(stat));
        } else {
          return stats.some((stat) => rowStatKeys.includes(stat));
        }
      },
    },
  ];

  // --- Quests Table ---

  // Unique quest types for filter
  const uniqueQuestTypes = $derived(
    Array.from(new Set(data.quests.map((q) => q.display_type))).sort(),
  );

  const hasQuestFlags = $derived(
    data.quests.some(
      (q) =>
        q.is_main_quest ||
        q.is_epic_quest ||
        q.is_adventurer_quest ||
        q.is_repeatable,
    ),
  );

  const questColumns = $derived.by(() => {
    const cols: ColumnDef<ClassQuest>[] = [
      {
        accessorKey: "name",
        header: "Name",
        minSize: 200,
        meta: { wrap: true },
      },
      {
        id: "type",
        header: "Type",
        accessorFn: (row) => row.display_type,
        filterFn: (row, _columnId, filterValue: string[]) => {
          if (!filterValue || filterValue.length === 0) return true;
          return filterValue.includes(row.original.display_type);
        },
      },
    ];

    if (hasQuestFlags) {
      cols.push({
        id: "flags",
        header: "Quest Labels",
        enableSorting: false,
        accessorFn: (row) => {
          const flags: string[] = [];
          if (row.is_main_quest) flags.push("Main");
          if (row.is_epic_quest) flags.push("Epic");
          if (row.is_adventurer_quest) flags.push("Adventurer");
          if (row.is_repeatable) flags.push("Repeatable");
          return flags.join(" ");
        },
      });
    }

    cols.push(
      {
        accessorKey: "level_required",
        header: "Req. Level",
        filterFn: (
          row,
          columnId,
          filterValue: [number | null, number | null],
        ) => {
          const value = row.getValue(columnId) as number | null;
          if (!filterValue) return true;
          const [min, max] = filterValue;
          if (min === null && max === null) return true;
          if (value === null || value === 0) return min === null || min === 0;
          if (min !== null && value < min) return false;
          if (max !== null && value > max) return false;
          return true;
        },
      },
      {
        accessorKey: "level_recommended",
        header: "Rec. Level",
        sortFn: (a, b) => compareRecommendedLevels(a.original, b.original),
      },
    );

    return cols;
  });

  // --- Source display helpers ---

  function getSourceTypeCounts(
    sources: ClassItem["sources"],
  ): [string, number][] {
    const counts: Record<string, number> = {};
    for (const s of sources) {
      counts[s.type] = (counts[s.type] ?? 0) + 1;
    }
    return Object.entries(counts);
  }

  function getDistinctTypeCount(sources: ClassItem["sources"]): number {
    const types: Record<string, boolean> = {};
    for (const s of sources) {
      types[s.type] = true;
    }
    return Object.keys(types).length;
  }
  let focusId = $state("shadowstrike");
  let rank = $state(1);
  const progression = $derived(
    data.progression.find((p) => p.id === focusId) ?? data.progression[0],
  );
  const focused = $derived(data.skills.find((s) => s.id === progression?.id));
</script>

{#snippet renderSkillCell({
  cell,
  row,
}: {
  cell: Cell<ClassSkill, unknown>;
  row: Row<ClassSkill>;
})}
  {#if cell.column.id === "name"}
    <EntityLink
      href="/skills/{row.original.id}"
      name={row.original.name}
      domain="skill"
      entityId={row.original.id}
      imageKind="icon"
      imageAvailable={row.original.visual_public_path}
      fallback={Zap}
      variant="reference"
      size={28}
    />
  {:else if cell.column.id === "category"}
    <span class="text-muted-foreground">
      {getSkillCategoryDisplay(row.original)}
    </span>
  {:else if cell.column.id === "level_required"}
    <span class="ml-auto">
      {#if row.original.level_required > 0}
        {row.original.level_required}
      {:else}
        <span class="text-muted-foreground">—</span>
      {/if}
    </span>
  {:else if cell.column.id === "prerequisites"}
    <span class="space-y-1">
      {#if row.original.prerequisite_skill_id}
        <a
          href="/skills/{row.original.prerequisite_skill_id}"
          class="reference-link"
        >
          {row.original.prerequisite_skill_name ??
            row.original.prerequisite_skill_id}
        </a>
        <span class="text-muted-foreground">
          rank {row.original.prerequisite_level}
        </span>
      {/if}
      {#if row.original.prerequisite2_skill_id}
        {#if row.original.prerequisite_skill_id}<span
            class="text-muted-foreground"
          >
            ,
          </span>{/if}
        <a
          href="/skills/{row.original.prerequisite2_skill_id}"
          class="reference-link"
        >
          {row.original.prerequisite2_skill_name ??
            row.original.prerequisite2_skill_id}
        </a>
        <span class="text-muted-foreground">
          rank {row.original.prerequisite2_level}
        </span>
      {/if}
      {#if !row.original.prerequisite_skill_id && !row.original.prerequisite2_skill_id}
        <span class="text-muted-foreground">—</span>
      {/if}
    </span>
  {:else if cell.column.id === "required_spent_points"}
    <span class="ml-auto">
      {#if row.original.required_spent_points}
        {formatNumber(row.original.required_spent_points)}
      {:else}
        <span class="text-muted-foreground">—</span>
      {/if}
    </span>
  {:else if cell.column.id === "skill_type"}
    <span class="text-muted-foreground">
      {formatSkillType(String(cell.getValue()))}
    </span>
  {:else if cell.column.id === "cost"}
    <span class="ml-auto">
      {#if cell.getValue() === "—"}
        <span class="text-muted-foreground">—</span>
      {:else}
        {cell.getValue()}
      {/if}
    </span>
  {:else if cell.column.id === "cooldown" || cell.column.id === "cast_time"}
    <span class="ml-auto">
      {#if cell.getValue() === "—"}
        <span class="text-muted-foreground">—</span>
      {:else}
        {cell.getValue()}
      {/if}
    </span>
  {:else if cell.column.id === "max_level"}
    <span class="ml-auto">
      {#if (cell.getValue() as number) < 1}
        <span class="text-muted-foreground">—</span>
      {:else}
        {formatNumber(cell.getValue() as number)}
      {/if}
    </span>
  {:else if cell.column.id === "effect"}
    <span class="text-sm">{cell.getValue()}</span>
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderSkillHeader({
  header,
}: {
  header: Header<ClassSkill, unknown>;
})}
  {#if ["level_required", "required_spent_points", "max_level", "cost", "cooldown", "cast_time"].includes(header.id)}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderSkillToolbar({ table }: { table: TanstackTable<ClassSkill> })}
  {@const categoryCol = table.getColumn("category")}
  {@const typeCol = table.getColumn("skill_type")}
  {#if categoryCol}
    <DataTableFacetedFilter
      column={categoryCol}
      title="Category"
      options={uniqueSkillCategories.map((c) => ({ label: c, value: c }))}
    />
  {/if}
  {#if typeCol}
    <DataTableFacetedFilter
      column={typeCol}
      title="Type"
      options={uniqueSkillTypes.map((t) => ({
        label: formatSkillType(t),
        value: t,
      }))}
    />
  {/if}
{/snippet}

{#snippet renderItemCell({
  cell,
  row,
}: {
  cell: Cell<ClassItem, unknown>;
  row: Row<ClassItem>;
})}
  {#if cell.column.id === "name"}
    <ItemLink
      itemId={row.original.id}
      itemName={row.original.name}
      quality={row.original.quality}
      tooltipHtml={tooltips.get(row.original.id)}
      colorClass={getQualityTextColorClass(row.original.quality)}
      imageAvailable={row.original.visual_public_path}
      fallback={Package}
      variant="reference"
    />
  {:else if cell.column.id === "sources"}
    {@const sources = row.original.sources}
    {#if sources.length === 0}
      <span class="text-muted-foreground">—</span>
    {:else if sources.length === 1}
      {@const source = sources[0]}
      {@const sourceConfig = SOURCE_TYPE_CONFIG[source.type as ItemSourceType]}
      {#if sourceConfig}
        <div class="flex items-center gap-1.5 max-w-[185px]">
          <sourceConfig.icon class="h-4 w-4 shrink-0 {sourceConfig.color}" />
          <a
            href="{sourceConfig.linkPrefix}{source.id}"
            class="truncate reference-link"
          >
            {source.name}
          </a>
        </div>
      {/if}
    {:else if getDistinctTypeCount(sources) === 1}
      {@const source = sources[0]}
      {@const sourceConfig = SOURCE_TYPE_CONFIG[source.type as ItemSourceType]}
      {#if sourceConfig}
        <div class="flex items-center gap-1.5 max-w-[185px]">
          <sourceConfig.icon class="h-4 w-4 shrink-0 {sourceConfig.color}" />
          <a
            href="{sourceConfig.linkPrefix}{source.id}"
            class="truncate reference-link"
          >
            {source.name}
          </a>
          <a
            href="/items/{row.original.id}"
            class="shrink-0 text-muted-foreground hover:underline text-sm"
          >
            +{sources.length - 1} more
          </a>
        </div>
      {/if}
    {:else}
      {@const typeCounts = getSourceTypeCounts(sources)}
      <div class="flex items-center gap-2 flex-wrap">
        {#each [...typeCounts] as [type, count] (type)}
          {@const sourceConfig = SOURCE_TYPE_CONFIG[type as ItemSourceType]}
          {#if sourceConfig}
            <span class="flex items-center gap-0.5 text-sm">
              <sourceConfig.icon
                class="h-4 w-4 shrink-0 {sourceConfig.color}"
              />
              <span class="text-muted-foreground">×{formatNumber(count)}</span>
            </span>
          {/if}
        {/each}
      </div>
    {/if}
  {:else if cell.column.id === "item_level"}
    <span class="ml-auto">
      {#if row.original.item_level}
        {row.original.item_level}
      {:else}
        <span class="text-muted-foreground">—</span>
      {/if}
    </span>
  {:else if cell.column.id === "level_required"}
    <span class="ml-auto">
      {#if row.original.level_required}
        {row.original.level_required}
      {:else}
        <span class="text-muted-foreground">—</span>
      {/if}
    </span>
  {:else if cell.column.id === "slot"}
    {row.original.slot ? formatEquipmentCategory(row.original.slot) : "—"}
  {:else if cell.column.id === "min_source_level"}
    <span class="ml-auto">
      {#if row.original.min_source_level !== null}
        {row.original.min_source_level}
      {:else}
        <span class="text-muted-foreground">—</span>
      {/if}
    </span>
  {:else if cell.column.id === "quality" || cell.column.id === "stats"}
    <!-- Hidden filter columns -->
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderItemHeader({ header }: { header: Header<ClassItem, unknown> })}
  {#if header.id === "item_level" || header.id === "level_required" || header.id === "min_source_level"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderItemToolbar({ table }: { table: TanstackTable<ClassItem> })}
  {@const qualityCol = table.getColumn("quality")}
  {@const levelCol = table.getColumn("level_required")}
  {@const slotCol = table.getColumn("slot")}
  {@const statsCol = table.getColumn("stats")}
  {@const facetedItemIds = (() => {
    const facetedRows = statsCol?.getFacetedRowModel()?.rows ?? [];
    return facetedRows.map((row) => row.original.id);
  })()}
  {#if qualityCol}
    <DataTableFacetedFilter
      column={qualityCol}
      title="Quality"
      options={qualities.map((q) => ({
        label: q.name,
        value: String(q.value),
      }))}
    />
  {/if}
  {#if levelCol}
    <DataTableRangeFilter column={levelCol} title="Level" />
  {/if}
  {#if slotCol}
    <DataTableFacetedFilter
      column={slotCol}
      title="Slot"
      options={uniqueSlots.map((s) => ({
        label: formatEquipmentCategory(s),
        value: s,
      }))}
    />
  {/if}
  {@const srcLevelCol = table.getColumn("min_source_level")}
  {#if srcLevelCol}
    <DataTableRangeFilter column={srcLevelCol} title="Source Level" />
  {/if}
  {#if statsCol}
    {@const statsFilterValue = statsCol.getFilterValue() as
      { stats: string[]; mode: "any" | "all" } | undefined}
    <DataTableStatToggle
      bind:open={statPanel.open}
      selectedCount={statsFilterValue?.stats.length ?? 0}
      mode={statsFilterValue?.mode ?? "all"}
    />
  {/if}
  <div class="order-last w-full" class:hidden={!statPanel.open}>
    {#if statsCol}
      <DataTableStatPanel
        column={statsCol}
        bind:open={statPanel.open}
        totalRows={data.items.length}
        filteredRows={table.getFilteredRowModel().rows.length}
        {facetedItemIds}
        showDeltas={false}
      />
    {/if}
  </div>
{/snippet}

{#snippet renderQuestCell({
  cell,
  row,
}: {
  cell: Cell<ClassQuest, unknown>;
  row: Row<ClassQuest>;
})}
  {#if cell.column.id === "type"}
    <QuestTypeBadge type={row.original.display_type} />
  {:else if cell.column.id === "flags"}
    <QuestFlagBadges quest={row.original} />
  {:else if cell.column.id === "name"}
    <a
      href="/quests/{row.original.id}"
      class="reference-link whitespace-nowrap"
    >
      {row.original.name}
    </a>
  {:else if cell.column.id === "level_recommended"}
    <span class="ml-auto">
      {formatRecommendedLevel(
        row.original.level_recommended,
        row.original.veteran_level_recommended,
      )}
    </span>
  {:else if cell.column.id === "level_required"}
    <span class="ml-auto">{cell.getValue()}</span>
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderQuestHeader({
  header,
}: {
  header: Header<ClassQuest, unknown>;
})}
  {#if header.id === "level_required" || header.id === "level_recommended"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderQuestToolbar({ table }: { table: TanstackTable<ClassQuest> })}
  {@const typeCol = table.getColumn("type")}
  {@const levelCol = table.getColumn("level_required")}
  {#if typeCol}
    <DataTableFacetedFilter
      column={typeCol}
      title="Type"
      options={uniqueQuestTypes.map((t) => ({ label: t, value: t }))}
    />
  {/if}
  {#if levelCol}
    <DataTableRangeFilter column={levelCol} title="Level" />
  {/if}
{/snippet}

<Seo
  title={detailTitle(data.class.name, { family: "Class" })}
  description={data.description}
  path={`/classes/${data.class.id}`}
/>

<div class="container mx-auto p-4 md:p-8 space-y-6 max-w-6xl">
  <!-- Breadcrumb -->
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Classes", href: "/classes" },
      { label: data.class.name },
    ]}
  />

  <!-- Identity Header -->
  <div>
    <h1 class="text-3xl font-bold">{data.class.name}</h1>

    <div class="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
      <span>
        Roles:
        <span class="text-foreground">
          {data.class.primary_role}{#if data.class.secondary_role}, {data.class
              .secondary_role}{/if}
        </span>
      </span>
      <span>
        Difficulty:
        <span class="font-medium {getDifficultyColor(data.class.difficulty)}">
          {getDifficultyLabel(data.class.difficulty)}
        </span>
      </span>
      <span>
        Resource:
        <span class="font-medium text-foreground">
          {getResourceDisplayName(data.class.resource_type)}
        </span>
      </span>
      <span>
        Starting Races: <span class="text-foreground">{races.join(", ")}</span>
      </span>
    </div>

    <p class="mt-4 text-muted-foreground leading-relaxed">
      {data.class.description}
    </p>

    {#if ["warrior", "rogue", "cleric", "druid", "ranger", "wizard", "bard", "necromancer"].includes(data.class.id)}
      <p class="mt-3 text-muted-foreground">
        See the
        <a href="/mercenaries/{data.class.id}_mercenary" class="reference-link">
          {data.class.name} Mercenary
        </a> page.
      </p>
    {/if}
  </div>

  <!-- Sibling Navigation Bar -->
  <nav class="flex flex-wrap gap-2" aria-label="Class navigation">
    {#each sortedClassIds as classId (classId)}
      {@const classConfig = getClassConfig(classId)}
      {@const isCurrent = classId === data.class.id}
      {#if isCurrent}
        <span
          class="rounded-md px-3 py-1.5 text-sm font-medium bg-accent text-accent-foreground"
          aria-current="page"
        >
          {classConfig.name}
        </span>
      {:else}
        <a
          href="/classes/{classId}"
          class="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {classConfig.name}
        </a>
      {/if}
    {/each}
  </nav>

  <section id="class-guide" class="scroll-mt-24">
    <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
      <EntityIcon
        src={data.classIcon
          ? generatedImageAsset(data.classIcon.public_path)
          : null}
        alt=""
        size={24}
        bordered={false}
      />
      {data.class.name} Guide
    </h2>

    <div class="grid gap-4 md:grid-cols-2">
      <div class="rounded-lg border bg-muted/30 p-4">
        <h3 class="font-semibold">Attributes</h3>
        <p class="mt-2 text-muted-foreground">{data.guide.attributes.text}</p>
        {#if /\brounded\b/.test(data.guide.attributes.text)}
          <div class="mt-2"><RoundingDefinition /></div>
        {/if}
        <a
          href="/mechanics/character#attributes"
          class="mt-3 inline-block reference-link"
        >
          Attribute Rules
        </a>
      </div>
      <div class="rounded-lg border bg-muted/30 p-4">
        <h3 class="font-semibold">Off-Hand</h3>
        <p class="mt-2 text-muted-foreground">{data.guide.equipment.text}</p>
      </div>
    </div>

    {#if data.guide.rules.length > 0}
      <div class="mt-4 rounded-lg border bg-muted/30 p-4">
        <h3 class="font-semibold">Playing a {data.class.name}</h3>
        <ul class="mt-2 list-disc space-y-3 pl-5 text-muted-foreground">
          {#each data.guide.rules as rule, index (rule.text)}
            <li>
              {#if data.class.id === "rogue" && index === 0}
                {lightWeaponSkills.length} skills need a light one-handed weapon,
                such as a dagger or spear, in your main hand.
              {:else}
                {rule.text}
              {/if}
              {#if rule.href && rule.linkText}
                <a href={rule.href} class="mt-1 block w-fit reference-link">
                  {rule.linkText}
                </a>
              {/if}
            </li>
          {/each}
        </ul>
      </div>
    {/if}
  </section>

  {#if focused && progression}
    {@const purchase = progression.ranks.find((r) => r.rank === rank)}
    {@const pool = focused.is_veteran ? "veteran" : "skill"}
    <section id="progression" class="space-y-4">
      <h2 class="text-xl font-semibold">Skill progression</h2>
      <div
        class="grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] rounded-xl border bg-card text-sm"
      >
        <div class="p-5 space-y-4 border-b md:border-b-0 md:border-r">
          <label class="block font-medium">
            Skill
            <select
              class="mt-2 block w-full min-h-11 rounded-lg border bg-background px-3"
              value={focused.id}
              onchange={(event) => {
                focusId = event.currentTarget.value;
                rank = 1;
              }}
            >
              {#each data.progression as entry (entry.id)}<option
                  value={entry.id}
                >
                  {data.skills.find((s) => s.id === entry.id)?.name}
                </option>{/each}
            </select>
          </label>
          <label class="flex items-center justify-between gap-2 font-medium">
            Rank
            <select
              class="min-h-11 rounded-lg border bg-background px-3"
              bind:value={rank}
            >
              {#each Array(focused.max_level).keys() as index (index)}<option
                  value={index + 1}
                >
                  {index + 1} of {focused.max_level}
                </option>{/each}
            </select>
          </label>
          <div class="space-y-2">
            {#if purchase}
              <p class="font-medium">
                Rank {rank} costs {purchase.pointCost}
                {pool}
                {purchase.pointCost === 1 ? "point" : "points"}
              </p>
            {:else if rank === 1 && progression.learned}<p>
                Learned at character creation
              </p>{/if}
            <p class="text-muted-foreground">
              {getSkillCategoryDisplay(
                focused,
              )}{#if purchase && purchase.requiredLevel > 1}{" · Level " +
                  purchase.requiredLevel +
                  " required"}{/if}
            </p>
            {#if focused.required_spent_points}<p>
                Requires {focused.required_spent_points}
                {pool} points already spent.
              </p>{/if}
            {#if focused.prerequisite_skill_id}<p>
                Requires <a
                  class="reference-link"
                  href="/skills/{focused.prerequisite_skill_id}"
                >
                  {focused.prerequisite_skill_name}
                </a>
                rank {focused.prerequisite_level}
              </p>{/if}
            {#if focused.prerequisite2_skill_id}<p>
                Requires <a
                  class="reference-link"
                  href="/skills/{focused.prerequisite2_skill_id}"
                >
                  {focused.prerequisite2_skill_name}
                </a>
                rank {focused.prerequisite2_level}
              </p>{/if}
            {#if focused.required_weapon_category && focused.required_weapon_category !== "Weapon"}<p>
                Weapon · {focused.required_weapon_category === "WeaponDagger"
                  ? "Light one-handed weapon in your main hand"
                  : formatEquipmentCategory(focused.required_weapon_category)}
              </p>{/if}
          </div>
        </div>
        <div class="p-5 space-y-4" aria-live="polite">
          <h3 class="font-semibold text-base">
            <a class="reference-link" href="/skills/{focused.id}">
              {focused.name}
            </a>
          </h3>
          <p class="text-muted-foreground">{focused.effect}</p>
          {#if progression.changes.length && focused.max_level > 1}
            {@const start = rank === 1 ? 1 : rank - 1}
            <table class="w-full text-right tabular-nums">
              <thead class="text-muted-foreground">
                <tr>
                  <th class="text-left font-medium">Effect</th><th
                    class="font-medium"
                  >
                    Rank {start}
                  </th><th>Rank {start + 1}</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                {#each progression.changes as change, i (i)}
                  <tr>
                    <th class="py-2 text-left font-medium">
                      {change.label}
                    </th><td
                      class={rank === start
                        ? "font-semibold"
                        : "text-muted-foreground"}
                    >
                      {change.values[start - 1]}
                    </td><td
                      class={rank === start
                        ? "text-muted-foreground"
                        : "font-semibold"}
                    >
                      {change.values[start]}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          {:else if focused.max_level === 1}<p>Single rank</p>{/if}
        </div>
      </div>
    </section>
  {/if}
  <!-- Equipment & Weapons Section -->
  {#if data.items.length > 0}
    <section id="equipment" class="scroll-mt-4">
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Gem class="h-5 w-5 text-amber-500" />
        Armor & Weapons ({formatNumber(data.items.length)})
      </h2>

      <DataTable
        data={data.items}
        columns={itemColumns}
        renderCell={renderItemCell}
        renderHeader={renderItemHeader}
        renderToolbar={renderItemToolbar}
        initialSorting={[
          { id: "item_level", desc: false },
          { id: "name", desc: false },
        ]}
        initialColumnVisibility={{ quality: false, stats: false }}
        urlKey="class-{data.class.id}-items"
        restoreFilters={restoreItemFilters}
        pageSize={10}
        zebraStripe={true}
        showSearch={true}
        searchPlaceholder="Search items..."
        paginateStaticHtml={true}
        class="bg-muted/30"
        onVisibleRowsChange={handleVisibleRowsChange}
      />
    </section>
  {/if}

  <!-- Skills Section -->
  {#if data.skills.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Zap class="h-5 w-5 text-purple-500" />
        Skills ({formatNumber(data.skills.length)})
      </h2>
      <DataTable
        data={data.skills}
        columns={skillColumns}
        renderCell={renderSkillCell}
        renderHeader={renderSkillHeader}
        renderToolbar={renderSkillToolbar}
        initialSorting={[
          { id: "category", desc: false },
          { id: "required_spent_points", desc: false },
          { id: "name", desc: false },
        ]}
        initialColumnVisibility={{ skill_type: false, cast_time: false }}
        columnLabels={{
          category: "Category",
          cost: costColumnHeader,
          cooldown: "Cooldown",
          cast_time: "Cast Time",
          effect: "Effect",
          max_level: "Max. Rank",
        }}
        urlKey="class-{data.class.id}-skills"
        pageSize={10}
        zebraStripe={true}
        showSearch={true}
        showColumnToggle={true}
        searchPlaceholder="Search skills..."
        paginateStaticHtml={true}
        persistentScrollbar={true}
        class="bg-muted/30 [&_th]:px-2 [&_td]:px-2"
      />
    </section>
  {/if}

  <!-- Quests Section -->
  {#if data.quests.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Scroll class="h-5 w-5 text-orange-500" />
        Quests ({data.quests.length})
      </h2>

      <DataTable
        data={data.quests}
        columns={questColumns}
        renderCell={renderQuestCell}
        renderHeader={renderQuestHeader}
        renderToolbar={renderQuestToolbar}
        initialSorting={[
          { id: "level_required", desc: false },
          { id: "name", desc: false },
        ]}
        urlKey="class-{data.class.id}-quests"
        pageSize={10}
        zebraStripe={true}
        showSearch={true}
        searchPlaceholder="Search quests..."
        paginateStaticHtml={true}
        class="bg-muted/30"
      />
    </section>
  {/if}
</div>
