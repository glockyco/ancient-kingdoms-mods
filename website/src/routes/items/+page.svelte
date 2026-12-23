<script lang="ts">
  import { restoreItemFilters } from "#lib/components/ui/data-table/item-filters.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import Package from "@lucide/svelte/icons/package";
  import { onMount, tick } from "svelte";
  import { browser } from "$app/env";
  import { createStatPanelState } from "#lib/utils/stat-panel-state.svelte.ts";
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
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import { buildCollectionPage } from "#lib/seo/jsonld.ts";
  import ClassPills from "#lib/components/ClassPills.svelte";
  import {
    formatEquipmentCategory,
    formatItemType,
    formatNumber,
  } from "#lib/utils/format.ts";
  import { formatClassName } from "#lib/utils/classes.ts";
  import type { ItemListViewClient } from "#lib/types/items.ts";
  import {
    ITEMS_INITIAL_SORTING,
    ITEMS_NAME_SORTING_FN,
    ITEMS_PAGE_SIZE,
    type ItemListPayload,
  } from "#lib/utils/item-list.ts";
  import { getItemTooltips } from "#lib/queries/items.ts";
  import {
    ITEM_LIST_URL,
    loadItemList,
    loadedItemList,
  } from "#lib/utils/item-list-client.ts";
  import { formatStatField, statField, statFieldName } from "#lib/stats.ts";
  import SeasonIcons from "#lib/components/SeasonIcons.svelte";
  import { SEASONS } from "#lib/data/seasonal-events.ts";

  let { data } = $props();

  // The page ships only its own rows. The complete list follows after first
  // paint, or is already in memory from a hovered link or an earlier visit.
  // It stays raw because a deep reactive proxy over every item made reading
  // the rows, which every column, filter and sort does, slow.
  let full = $state.raw<ItemListPayload | null>(loadedItemList);
  let status = $state<"loading" | "failed" | "ready">(
    loadedItemList ? "ready" : "loading",
  );
  let listRegion: HTMLDivElement;
  async function fetchCatalog(retry = false) {
    status = "loading";
    try {
      full = await loadItemList();
      status = "ready";
    } catch {
      status = "failed";
    }
    if (retry) {
      await tick();
      if (!listRegion?.isConnected) return;
      listRegion
        .querySelector<HTMLElement>(status === "failed" ? "button" : "input")
        ?.focus();
    }
  }
  onMount(() => {
    if (!full) void fetchCatalog();
  });
  const list = $derived(full ?? data.initial);

  const collectionNode = $derived(
    buildCollectionPage({
      path: "/items",
      name: "Items — Ancient Kingdoms Compendium",
      description: `Find ${formatNumber(data.total)} items by quality, level, slot, class, and zone.`,
      items: data.collection.map((item) => ({
        name: item.name,
        path: `/items/${item.id}`,
      })),
    }),
  );

  // Tooltip state - loaded lazily from client-side DB
  let tooltips = $state<Map<string, string>>(new Map());
  let tooltipFetchController: AbortController | null = null;

  async function fetchTooltipsForRows(
    visibleRows: ItemListViewClient[],
    adjacentRows: ItemListViewClient[],
  ) {
    // Cancel any in-flight fetch
    tooltipFetchController?.abort();
    tooltipFetchController = new AbortController();
    const signal = tooltipFetchController.signal;

    // Combine visible and adjacent rows, filter out already-loaded tooltips
    const allIds = [...visibleRows, ...adjacentRows].map((r) => r.id);
    const uniqueIds = [...new Set(allIds)];
    const missingIds = uniqueIds.filter((id) => !tooltips.has(id));

    if (missingIds.length === 0) return;

    try {
      const newTooltips = await getItemTooltips(missingIds);

      // Check if aborted before updating state
      if (signal.aborted) return;

      // Merge new tooltips into existing map
      tooltips = new Map([...tooltips, ...newTooltips]);
    } catch {
      // Query failed (e.g., DB not loaded yet) - items will just not have tooltips
    }
  }

  function handleVisibleRowsChange(
    visibleRows: ItemListViewClient[],
    adjacentRows: ItemListViewClient[],
  ) {
    fetchTooltipsForRows(visibleRows, adjacentRows);
  }

  const statPanel = createStatPanelState("items-stats-panel-open");

  const itemStatKeys = $derived(list.itemStatKeys);

  import { QUALITY_NAMES, QUALITY_IDS } from "#lib/constants/quality.ts";

  // Quality display names and colors (derive from central constant)
  const qualities = QUALITY_NAMES.map((name, value) => ({ name, value }));

  // Generate notes for an item based on its type
  function getNotes(item: ItemListViewClient): string {
    const type = item.item_type;

    // Equipment/weapons: show stat count (pre-computed in SQL)
    if (type === "equipment" || type === "weapon") {
      if (item.stat_count > 0) return `${formatNumber(item.stat_count)} stats`;
      return "-";
    }

    // Mounts: show movement speed
    if (type === "mount" && item.mount_speed > 0) {
      return `${formatNumber(item.mount_speed, { decimals: 20 })} speed`;
    }

    // Potions: show tier from alchemy recipe level
    if (type === "potion" && item.alchemy_recipe_level_required != null) {
      return `Tier ${item.alchemy_recipe_level_required + 1}`;
    }

    // Backpacks: show capacity
    if (type === "backpack" && item.backpack_slots > 0) {
      return `${formatNumber(item.backpack_slots)} slots`;
    }

    if (type === "augment") {
      if (item.augment_is_defensive !== null) {
        return item.augment_is_defensive ? "Defensive" : "Offensive";
      }
    }

    return "-";
  }

  // Get unique item types for filter
  const uniqueTypes = $derived(
    Array.from(new Set(list.items.map((item) => item.item_type))).sort(),
  );

  // Get unique slots for filter
  const uniqueSlots = $derived(
    Array.from(
      new Set(list.items.map((item) => item.slot).filter((s) => Boolean(s))),
    ).sort() as string[],
  );

  // Every class the complete list restricts to is sent with the initial payload.
  // Items with no restriction are stored as ["all"] and expand to every class.
  const allClasses = $derived(data.allClasses);
  const itemClassKeys = $derived.by(() => {
    const expanded: Record<string, string[]> = {};
    for (const [id, classes] of Object.entries(list.itemClassKeys)) {
      expanded[id] =
        classes.length === 0 || (classes.length === 1 && classes[0] === "all")
          ? allClasses
          : classes;
    }
    return expanded;
  });

  // Each item's zones, deduplicated, for the zone filter.
  const itemZoneIds = $derived.by(() => {
    const zoneIds: Record<string, string[]> = {};
    for (const { item_id, zone_id } of list.itemZones) {
      const ids = (zoneIds[item_id] ??= []);
      if (!ids.includes(zone_id)) ids.push(zone_id);
    }
    return zoneIds;
  });

  // Get unique zones for filter options
  const uniqueZones = $derived(
    Array.from(
      new Map(list.itemZones.map((iz) => [iz.zone_id, iz])).values(),
    ).sort((a, b) => a.zone_name.localeCompare(b.zone_name)),
  );

  // Add virtual columns for zone filtering
  const dataWithVirtual = $derived(
    list.items.map((item) => ({
      ...item,
      seasons: list.itemSeasons[item.id] ?? [],
      zone_ids: itemZoneIds[item.id] ?? [],
    })),
  );

  type ItemRow = (typeof dataWithVirtual)[number];
  let selectedStats = $state<string[]>([]);
  const statColumns = $derived<ColumnDef<ItemRow>[]>(
    selectedStats.map((stat) => ({
      id: `stat_${stat}`,
      accessorFn: (row) => list.itemStatValues[row.id]?.[stat] ?? 0,
      sortDescFirst: true,
      meta: { phoneWidth: 102, wrapHeader: true },
      size: 120,
    })),
  );

  const columns = $derived<ColumnDef<ItemRow>[]>([
    {
      accessorKey: "name",
      meta: { wrap: true },
      enableHiding: false,
      sortFn: ITEMS_NAME_SORTING_FN,
      minSize: 256,
    },
    {
      accessorKey: "quality",
      meta: { stackUnderName: true },
      size: 120,
      filterFn: (row, columnId, filterValue: string[]) => {
        const value = row.getValue(columnId) as number;
        if (!filterValue || filterValue.length === 0) return true;
        return filterValue.includes(String(value));
      },
    },
    // Each stat chosen in the Stats filter shows its values beside the name.
    ...statColumns,
    {
      accessorKey: "level_required",
      meta: { phoneWidth: 102 },
      size: 132,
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
    { accessorKey: "item_level", size: 150 },
    {
      accessorKey: "slot",
      meta: { wrap: true },
      size: 160,
      filterFn: (row, columnId, filterValue: string[]) => {
        const value = row.getValue(columnId) as string | null;
        if (!filterValue || filterValue.length === 0) return true;
        return value != null && filterValue.includes(value);
      },
    },
    {
      id: "class",
      size: 216,
      enableSorting: false,
      accessorFn: (row) => (itemClassKeys[row.id] ?? []).join(", "),
      getUniqueValues: (row) => itemClassKeys[row.id] ?? [],
      filterFn: (row, _columnId, filterValue: string[]) => {
        const classes = itemClassKeys[row.original.id] ?? [];
        if (!filterValue || filterValue.length === 0) return true;
        return classes.some((c) => filterValue.includes(c));
      },
    },
    {
      id: "notes",
      meta: { wrap: true },
      size: 150,
      enableSorting: false,
      accessorFn: (row) => getNotes(row),
    },
    // Hidden - for filtering only
    {
      accessorKey: "item_type",
      enableHiding: false,
      filterFn: (row, columnId, filterValue: string[]) => {
        const value = row.getValue(columnId) as string;
        if (!filterValue || filterValue.length === 0) return true;
        return filterValue.includes(value);
      },
    },
    // Hidden - stats filter column
    {
      id: "stats",
      accessorKey: "stats",
      enableHiding: false,
      enableSorting: false,
      filterFn: (
        row,
        _columnId,
        filterValue: { stats: string[]; mode: "any" | "all" },
      ) => {
        if (!filterValue || filterValue.stats.length === 0) return true;

        // Use precomputed stat keys (no JSON parsing)
        const rowStatKeys = itemStatKeys[row.original.id] ?? [];
        const { stats, mode } = filterValue;

        if (mode === "all") {
          return stats.every((stat) => rowStatKeys.includes(stat));
        } else {
          return stats.some((stat) => rowStatKeys.includes(stat));
        }
      },
    },
    // Hidden - zone filter column
    {
      id: "zone_ids",
      accessorKey: "zone_ids",
      enableHiding: false,
      getUniqueValues: (row) => row.zone_ids,
      filterFn: (row, columnId, filterValue: string[]) => {
        const zoneIds = row.getValue(columnId) as string[];
        if (!filterValue || filterValue.length === 0) return true;
        return zoneIds.some((z) => filterValue.includes(z));
      },
    },
    {
      id: "season",
      accessorFn: (row) => row.seasons,
      enableHiding: false,
      getUniqueValues: (row) => [...row.seasons],
      filterFn: (row, _columnId, values: string[]) =>
        !values?.length ||
        row.original.seasons.some((season) => values.includes(season)),
    },
  ]);

  const columnLabels = $derived<Record<string, string>>({
    quality: "Quality",
    name: "Name",
    item_level: "Item Level",
    level_required: "Req. Level",
    slot: "Slot",
    class: "Class",
    notes: "Notes",
    item_type: "Type",
    stats: "Stats",
    zone_ids: "Zone Filter",
    season: "Season",
    ...Object.fromEntries(
      selectedStats.map((stat) => [
        `stat_${stat}`,
        statFieldName(statField("item", stat), "item"),
      ]),
    ),
  });
</script>

{#snippet renderHeader({ header }: { header: Header<ItemRow, unknown> })}
  {#if header.id === "item_level" || header.id === "level_required"}
    <span class="ml-auto">{columnLabels[header.id] ?? header.id}</span>
  {:else if header.id === "item_type" || header.id === "zone_ids"}
    <span></span>
  {:else}
    {columnLabels[header.id] ?? header.id}
  {/if}
{/snippet}

{#snippet renderCell({
  cell,
  row,
}: {
  cell: Cell<ItemRow, unknown>;
  row: Row<ItemRow>;
})}
  {#if cell.column.id === "quality"}
    {@const q = row.original.quality}
    <span
      class="px-2 py-0.5 rounded text-sm font-medium text-white bg-quality-{QUALITY_IDS[
        q
      ]}"
    >
      {qualities[q]?.name ?? `Q${q}`}
    </span>
  {:else if cell.column.id === "name"}
    <div class="flex items-center gap-1.5">
      <ItemLink
        itemId={row.original.id}
        itemName={row.original.name}
        quality={row.original.quality}
        tooltipHtml={tooltips.get(row.original.id)}
        imageAvailable={row.original.visual_public_path}
        fallback={Package}
        variant="reference"
        imageKind="icon"
      />
      <SeasonIcons seasons={row.original.seasons} />
    </div>
    {@const wearableBy = itemClassKeys[row.original.id] ?? []}
    {#if row.original.slot}
      <div
        class="mt-1 whitespace-normal text-sm text-muted-foreground md:hidden"
      >
        {formatEquipmentCategory(row.original.slot)}{wearableBy.length &&
        wearableBy.length < allClasses.length
          ? " · " + wearableBy.map((c) => formatClassName(c)).join(", ")
          : ""}
      </div>
    {/if}
  {:else if cell.column.id === "item_level"}
    <span class="ml-auto">{row.original.item_level || "-"}</span>
  {:else if cell.column.id === "level_required"}
    <span class="ml-auto">{row.original.level_required || "-"}</span>
  {:else if cell.column.id === "slot"}
    <span class={row.original.slot ? "" : "text-muted-foreground"}>
      {row.original.slot ? formatEquipmentCategory(row.original.slot) : "-"}
    </span>
  {:else if cell.column.id === "class"}
    {@const classes = itemClassKeys[row.original.id] ?? []}
    {#if classes.length === allClasses.length}
      <span class="text-muted-foreground">-</span>
    {:else}
      <ClassPills classes={classes.map((c) => c.toLowerCase())} />
    {/if}
  {:else if cell.column.id === "notes"}
    {@const notes = getNotes(row.original)}
    <span class={notes === "-" ? "text-muted-foreground" : ""}>{notes}</span>
  {:else if cell.column.id === "item_type" || cell.column.id === "stats" || cell.column.id === "zone_ids"}
    <!-- Hidden filter columns -->
  {:else if cell.column.id.startsWith("stat_")}
    {formatStatField(
      statField("item", cell.column.id.slice("stat_".length)),
      Number(cell.getValue()),
    )}
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderToolbar({ table }: { table: TanstackTable<ItemRow> })}
  {@const qualityCol = table.getColumn("quality")}
  {@const typeCol = table.getColumn("item_type")}
  {@const slotCol = table.getColumn("slot")}
  {@const classCol = table.getColumn("class")}
  {@const zoneIdsCol = table.getColumn("zone_ids")}
  {@const levelCol = table.getColumn("level_required")}
  {@const statsCol = table.getColumn("stats")}
  {@const seasonCol = table.getColumn("season")}
  {@const facetedItemIds = (() => {
    // Get item IDs from faceted rows (filtered by everything except stats filter)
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
  {#if typeCol}
    <DataTableFacetedFilter
      column={typeCol}
      title="Type"
      options={uniqueTypes.map((t) => ({
        label: formatItemType(t),
        value: t,
      }))}
    />
  {/if}
  {#if levelCol}
    <DataTableRangeFilter column={levelCol} title="Req. Level" />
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
  {#if classCol}
    <DataTableFacetedFilter
      column={classCol}
      title="Class"
      options={allClasses.map((c) => ({
        label: formatClassName(c),
        value: c,
      }))}
    />
  {/if}
  {#if zoneIdsCol}
    <DataTableFacetedFilter
      column={zoneIdsCol}
      title="Zone"
      options={uniqueZones.map((z) => ({
        label: z.zone_name,
        value: z.zone_id,
      }))}
    />
  {/if}
  {#if seasonCol}
    <DataTableFacetedFilter
      column={seasonCol}
      title="Season"
      options={Object.entries(SEASONS)
        .filter(([value]) => data.seasons.some((season) => season === value))
        .map(([value, season]) => ({ value, label: season.name }))}
    />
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
  <!-- Stat panel: order-last ensures it appears after Columns button, w-full makes it wrap to new line -->
  <div class="order-last w-full" class:hidden={!statPanel.open}>
    {#if statsCol}
      <DataTableStatPanel
        column={statsCol}
        bind:open={statPanel.open}
        totalRows={dataWithVirtual.length}
        filteredRows={table.getFilteredRowModel().rows.length}
        {facetedItemIds}
      />
    {/if}
  </div>
{/snippet}

<svelte:head>
  <!-- Start the complete list while the page's scripts load. Only the
       prerendered HTML carries it: in the browser the load function has
       already fetched the list, and a later preload would fetch it again. -->
  {#if !browser}
    <link
      rel="preload"
      href={ITEM_LIST_URL}
      as="fetch"
      crossorigin="anonymous"
    />
  {/if}
</svelte:head>

<Seo
  title="Items - Ancient Kingdoms"
  pagination={data.crawlable}
  description={`Browse ${formatNumber(data.total)} weapons, armor, consumables, and quest items by quality and level. Check each item's drop sources, vendors, and recipes.`}
  path="/items"
/>

{#if data.crawlable.page === 1}
  <JsonLd node={collectionNode} />
{/if}

<div
  class="container mx-auto px-4 py-8 sm:px-8 space-y-6"
  bind:this={listRegion}
>
  <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Items" }]} />

  <h1 class="text-3xl font-bold">Items</h1>

  <p role="status" class="sr-only js-only">
    {#if status === "loading"}Loading item filters…{:else if status === "ready"}Item
      filters ready.{/if}
  </p>
  {#if status === "failed"}
    <div class="space-y-2">
      <p role="alert">
        The full item list couldn't load. You can browse this page, but search,
        filters and sorting are unavailable.
      </p>
      <Button onclick={() => fetchCatalog(true)}>Retry</Button>
    </div>
  {/if}
  <DataTable
    crawlable={data.crawlable}
    data={dataWithVirtual}
    {columns}
    onColumnFiltersChange={(filters) => {
      const value = filters.find((filter) => filter.id === "stats")?.value as
        { stats: string[] } | undefined;
      const next = value?.stats ?? [];
      if (next.join(",") !== selectedStats.join(",")) selectedStats = next;
    }}
    {columnLabels}
    {renderCell}
    {renderHeader}
    {renderToolbar}
    pageSize={ITEMS_PAGE_SIZE}
    initialSorting={ITEMS_INITIAL_SORTING}
    initialColumnVisibility={{
      item_type: false,
      stats: false,
      zone_ids: false,
      season: false,
    }}
    urlKey="items"
    restoreFilters={restoreItemFilters}
    showPagination={true}
    showSearch={true}
    showColumnToggle={true}
    zebraStripe={true}
    paginateStaticHtml={true}
    loadState={status}
    searchPlaceholder="Search items..."
    class="bg-muted/30"
    onVisibleRowsChange={handleVisibleRowsChange}
  />
</div>
