<script lang="ts">
  import RowMap, { mapColumn } from "#lib/components/RowMap.svelte";
  import { SvelteMap } from "svelte/reactivity";
  import {
    DataTable,
    DataTableFacetedFilter,
    DataTableRangeFilter,
    type ColumnDef,
    type Cell,
    type Row,
    type Header,
    type TanstackTable,
  } from "#lib/components/ui/data-table/index.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import Seo from "#lib/components/Seo.svelte";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import { buildCollectionPage } from "#lib/seo/jsonld.ts";
  import type {
    GatherItemListView,
    ResourceDropListView,
  } from "#lib/types/gather-items.ts";
  import type { ResourceZoneInfo } from "#lib/queries/gather-items.server.ts";
  import {
    formatGatheringRespawn,
    formatNumber,
    formatRange,
  } from "#lib/utils/format.ts";

  let { data } = $props();

  const collectionNode = $derived(
    buildCollectionPage({
      path: "/gather-items",
      name: "Gathering Resources — Ancient Kingdoms Compendium",
      description: `Find ${formatNumber(data.resources.length)} plants, minerals, fishing spots, and radiant sparks by tier and zone.`,
      items: data.resources.map((resource) => ({
        name: resource.name,
        path: `/gather-items/${resource.id}`,
      })),
    }),
  );

  // Build a map of resource_id -> zones
  const resourceZoneMap = $derived.by(() => {
    const map = new SvelteMap<string, ResourceZoneInfo[]>();
    for (const rz of data.resourceZones) {
      const existing = map.get(rz.resource_id) || [];
      existing.push(rz);
      map.set(rz.resource_id, existing);
    }
    return map;
  });

  // Build a map of resource_id -> drops
  const resourceDropsMap = $derived.by(() => {
    const map = new SvelteMap<string, ResourceDropListView[]>();
    for (const drop of data.resourceDrops) {
      const existing = map.get(drop.resource_id) || [];
      existing.push(drop);
      map.set(drop.resource_id, existing);
    }
    return map;
  });

  // Extend resources with zones and drops arrays
  type ResourceWithZonesAndDrops = GatherItemListView & {
    hasMap: boolean;
    zones: ResourceZoneInfo[];
    drops: ResourceDropListView[];
  };
  const resourcesWithZonesAndDrops = $derived(
    data.resources.map((r) => ({
      ...r,
      zones: resourceZoneMap.get(r.id) || [],
      drops: resourceDropsMap.get(r.id) || [],
    })),
  );

  const PAGE_SIZE = 20;

  // Roman numerals for tier display
  const romanNumerals = ["I", "II", "III", "IV", "V"];

  // Type colors for badges
  const typeColors: Record<string, string> = {
    Plant: "bg-green-700",
    Mineral: "bg-gray-700",
    "Radiant Spark": "bg-purple-700",
    "Fishing Spot": "bg-sky-700",
    Resource: "bg-gray-700",
  };

  // Get unique types for filter
  const uniqueTypes = $derived(
    Array.from(new Set(data.resources.map((item) => item.type))).sort(),
  );

  // Get unique zones for filter
  const uniqueZones = $derived(
    Array.from(
      new Map(data.resourceZones.map((rz) => [rz.zone_id, rz])).values(),
    ).sort((a, b) => a.zone_name.localeCompare(b.zone_name)),
  );

  const columns: ColumnDef<ResourceWithZonesAndDrops>[] = [
    {
      accessorKey: "type",
      size: 120,
      filterFn: (row, columnId, filterValue: string[]) => {
        const value = row.getValue(columnId) as string;
        if (!filterValue || filterValue.length === 0) return true;
        return filterValue.includes(value);
      },
    },
    {
      accessorKey: "level",
      size: 80,
      filterFn: (
        row,
        columnId,
        filterValue: [number | null, number | null],
      ) => {
        const value = row.getValue(columnId) as number | null;
        if (!filterValue) return true;
        const [min, max] = filterValue;
        if (min === null && max === null) return true;
        if (value === null) return min === null || min === 0;
        if (min !== null && value < min) return false;
        if (max !== null && value > max) return false;
        return true;
      },
    },
    {
      accessorKey: "name",
      enableHiding: false,
      size: 180,
      meta: { wrap: true },
    },
    {
      id: "item",
      minSize: 180,
      meta: { wrap: true },
      accessorFn: (row) => row.item_reward_name || "",
    },
    {
      id: "drops",
      size: 170,
      accessorFn: (row) => row.drops.map((d) => d.item_name).join(" "),
    },
    {
      accessorKey: "respawn_time",
      size: 120,
      sortFn: (rowA, rowB) => {
        // Radiant sparks have random 100-3600s respawn regardless of database value
        // Use midpoint (1850s) for sorting
        const getEffectiveRespawn = (row: Row<ResourceWithZonesAndDrops>) => {
          if (row.original.type === "Radiant Spark") return 1850;
          return row.original.respawn_time;
        };
        return getEffectiveRespawn(rowA) - getEffectiveRespawn(rowB);
      },
    },
    {
      id: "zones",
      size: 230,
      enableSorting: false,
      accessorFn: (row) => row.zones.map((z) => z.zone_name).join(" "),
      getUniqueValues: (row) => row.zones.map((z) => z.zone_id),
      filterFn: (row, columnId, filterValue: string[]) => {
        const zones = row.original.zones;
        if (!filterValue || filterValue.length === 0) return true;
        return zones.some((z) => filterValue.includes(z.zone_id));
      },
    },
    mapColumn,
  ];

  const columnLabels: Record<string, string> = {
    map: "Map",
    type: "Type",
    name: "Name",
    level: "Tier",
    item: "Item",
    drops: "Random Drops",
    respawn_time: "Respawn",
    zones: "Zones",
  };
</script>

{#snippet renderHeader({
  header,
}: {
  header: Header<ResourceWithZonesAndDrops, unknown>;
})}
  {#if header.id === "level"}
    <span class="ml-auto">{columnLabels[header.id] ?? header.id}</span>
  {:else}
    {columnLabels[header.id] ?? header.id}
  {/if}
{/snippet}

{#snippet renderCell({
  cell,
  row,
}: {
  cell: Cell<ResourceWithZonesAndDrops, unknown>;
  row: Row<ResourceWithZonesAndDrops>;
})}
  {#if cell.column.id === "map"}
    <RowMap entityType="resource" row={row.original} />
  {:else if cell.column.id === "type"}
    {@const t = row.original.type}
    <span
      class="px-2 py-0.5 rounded text-sm font-medium text-white {typeColors[
        t
      ] ?? 'bg-gray-600'}"
    >
      {t}
    </span>
  {:else if cell.column.id === "name"}
    <a href="/gather-items/{row.original.id}" class="reference-link">
      {row.original.name}
    </a>
  {:else if cell.column.id === "level"}
    {@const level = row.original.level}
    <span class="ml-auto">
      {#if level != null && level >= 0 && level < romanNumerals.length}
        {romanNumerals[level]}
      {:else if level != null}
        {level}
      {:else}
        -
      {/if}
    </span>
  {:else if cell.column.id === "item"}
    {#if row.original.item_reward_id && row.original.item_reward_name}
      {@const reward = data.itemLinks[row.original.item_reward_id]}
      <div class="flex items-center gap-1">
        <ItemLink
          itemId={row.original.item_reward_id}
          itemName={row.original.item_reward_name}
          quality={reward.quality}
          tooltipHtml={reward.tooltipHtml}
          imageAvailable={reward.imagePath}
          variant="reference"
          fallback={Package}
        />
        {#if row.original.item_reward_amount > 1}
          <span class="text-muted-foreground">
            ×{formatRange(1, row.original.item_reward_amount)}
          </span>
        {:else}
          <span class="text-muted-foreground">×1</span>
        {/if}
      </div>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "drops"}
    {@const drops = row.original.drops}
    {#if drops.length > 0}
      <span class="text-muted-foreground">
        {formatNumber(drops.length)} items
      </span>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "respawn_time"}
    {formatGatheringRespawn(row.original.type, row.original.respawn_time)}
  {:else if cell.column.id === "zones"}
    {@const zones = row.original.zones}
    <div class="flex gap-1 whitespace-nowrap">
      {#if zones.length > 0}
        <a href="/zones/{zones[0].zone_id}" class="reference-link">
          {zones[0].zone_name}
        </a>
        {#if zones.length > 1}
          <span class="text-muted-foreground text-sm self-center">
            +{formatNumber(zones.length - 1)}
          </span>
        {/if}
      {:else}
        <span class="text-muted-foreground">-</span>
      {/if}
    </div>
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderToolbar({
  table,
}: {
  table: TanstackTable<ResourceWithZonesAndDrops>;
})}
  {@const typeCol = table.getColumn("type")}
  {@const levelCol = table.getColumn("level")}
  {@const zonesCol = table.getColumn("zones")}
  {#if levelCol}
    <DataTableRangeFilter column={levelCol} title="Tier" />
  {/if}
  {#if typeCol}
    <DataTableFacetedFilter
      column={typeCol}
      title="Type"
      options={uniqueTypes.map((t) => ({
        label: t,
        value: t,
      }))}
    />
  {/if}
  {#if zonesCol}
    <DataTableFacetedFilter
      column={zonesCol}
      title="Zone"
      options={uniqueZones.map((z) => ({
        label: z.zone_name,
        value: z.zone_id,
      }))}
    />
  {/if}
{/snippet}

<Seo
  title="Gathering Resources - Ancient Kingdoms"
  pagination={data.crawlable}
  description="Find plants, minerals, fishing spots, and radiant sparks across Eratiath by tier, gathering XP, spawn zone, and rewards."
  path="/gather-items"
/>

{#if data.crawlable.page === 1}
  <JsonLd node={collectionNode} />
{/if}

<div class="container mx-auto px-4 py-6 sm:px-8 sm:py-8 space-y-8">
  <Breadcrumb
    items={[{ label: "Home", href: "/" }, { label: "Gathering Resources" }]}
  />

  <h1 class="text-3xl font-bold">
    Gathering Resources ({formatNumber(data.resources.length)})
  </h1>

  <DataTable
    crawlable={data.crawlable}
    data={resourcesWithZonesAndDrops}
    {columns}
    {columnLabels}
    {renderCell}
    {renderHeader}
    {renderToolbar}
    pageSize={PAGE_SIZE}
    initialSorting={[
      { id: "type", desc: false },
      { id: "level", desc: false },
    ]}
    urlKey="resources"
    showPagination={true}
    showSearch={true}
    showColumnToggle={true}
    zebraStripe={true}
    paginateStaticHtml={true}
    searchPlaceholder="Search resources..."
    class="bg-muted/30"
  />
</div>
