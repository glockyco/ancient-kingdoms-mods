<script lang="ts">
  import RowMap, { mapColumn } from "#lib/components/RowMap.svelte";
  import { formatNumber } from "#lib/utils/format.ts";
  import {
    DataTable,
    DataTableFacetedFilter,
    type ColumnDef,
    type Cell,
    type Row,
    type Header,
    type TanstackTable,
  } from "#lib/components/ui/data-table/index.ts";
  import { IconBadge } from "#lib/components/ui/icon-badge/index.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import { buildCollectionPage } from "#lib/seo/jsonld.ts";
  import Trees from "@lucide/svelte/icons/trees";
  import Check from "@lucide/svelte/icons/check";
  import Skull from "@lucide/svelte/icons/skull";

  let { data } = $props();

  const collectionNode = $derived(
    buildCollectionPage({
      path: "/altars",
      name: "Altars — Ancient Kingdoms Compendium",
      description: `Find ${formatNumber(data.altars.length)} Forgotten and Avatar altars by zone, boss, and level.`,
      items: data.altars.map((altar) => ({
        name: altar.name,
        path: `/altars/${altar.id}`,
      })),
    }),
  );

  const PAGE_SIZE = 20;

  // Get unique types for filter options
  const uniqueTypes = $derived(
    Array.from(new Set(data.altars.map((a) => a.type))).sort(),
  );

  // Get unique zones for filter options
  const uniqueZones = $derived(
    Array.from(new Map(data.altars.map((a) => [a.zoneId, a])).values()).sort(
      (a, b) => a.zoneName.localeCompare(b.zoneName),
    ),
  );

  type AltarRow = (typeof data.altars)[number];

  const columns: ColumnDef<AltarRow>[] = [
    {
      accessorKey: "name",
      enableHiding: false,
      minSize: 200,
    },
    {
      // Hidden by default, but needed for type filter
      accessorKey: "type",
      size: 120,
      filterFn: (row, columnId, values: string[]) =>
        !values?.length || values.includes(row.getValue(columnId)),
    },
    {
      id: "boss",
      size: 200,
      accessorFn: (row) => row.bossNames.join(", "),
    },
    {
      accessorKey: "totalEnemies",
      size: 120,
    },
    {
      accessorKey: "totalWaves",
      size: 110,
    },
    {
      accessorKey: "minLevelRequired",
      size: 100,
    },
    {
      id: "scaling",
      size: 150,
      accessorFn: (row) => row.usesVeteranScaling,
    },
    {
      id: "zone",
      size: 180,
      accessorFn: (row) => row.zoneName,
      filterFn: (row, columnId, values: string[]) =>
        !values?.length || values.includes(row.getValue(columnId)),
    },
    mapColumn,
  ];

  const columnLabels: Record<string, string> = {
    map: "Map",
    name: "Name",
    type: "Type",
    zone: "Zone",
    minLevelRequired: "Req. Level",
    boss: "Boss",
    totalEnemies: "Enemies",
    totalWaves: "Waves",
    scaling: "Level Scaling",
  };
</script>

{#snippet renderHeader({ header }: { header: Header<AltarRow, unknown> })}
  {columnLabels[header.id] ?? header.id}
{/snippet}

{#snippet renderCell({
  cell,
  row,
}: {
  cell: Cell<AltarRow, unknown>;
  row: Row<AltarRow>;
})}
  {#if cell.column.id === "map"}
    <RowMap entityType="altar" row={row.original} />
  {:else if cell.column.id === "name"}
    <a
      href="/altars/{row.original.id}"
      class="reference-link whitespace-nowrap"
    >
      {row.original.name}
    </a>
  {:else if cell.column.id === "type"}
    <span class="capitalize">{row.original.type}</span>
  {:else if cell.column.id === "zone"}
    <IconBadge
      href="/zones/{row.original.zoneId}"
      icon={Trees}
      iconClass="text-green-500"
    >
      {row.original.zoneName}
    </IconBadge>
  {:else if cell.column.id === "minLevelRequired"}
    {#if row.original.minLevelRequired > 0}
      {row.original.minLevelRequired}+
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "boss"}
    {#if row.original.bossIds.length === 1}
      {@const bossId = row.original.bossIds[0]}
      <EntityLink
        href="/monsters/{bossId}"
        name={row.original.bossNames[0]}
        domain="monster"
        entityId={bossId}
        imageKind="primary"
        imageAvailable={data.monsterImagePaths[bossId]}
        variant="reference"
        fallback={Skull}
        size={28}
      />
    {:else if row.original.bossIds.length > 1}
      {#each row.original.bossIds as bossId, i (bossId)}
        <a href="/monsters/{bossId}" class="reference-link whitespace-nowrap">
          {row.original.bossNames[i]}
        </a>{#if i < row.original.bossIds.length - 1},
        {/if}
      {/each}
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "scaling"}
    {#if row.original.usesVeteranScaling}
      <Check class="h-4 w-4 text-green-500" />
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderToolbar({ table }: { table: TanstackTable<AltarRow> })}
  {@const typeCol = table.getColumn("type")}
  {@const zoneCol = table.getColumn("zone")}
  {#if typeCol}
    <DataTableFacetedFilter
      column={typeCol}
      title="Type"
      options={uniqueTypes.map((t) => ({
        label: t.charAt(0).toUpperCase() + t.slice(1),
        value: t,
      }))}
    />
  {/if}
  {#if zoneCol}
    <DataTableFacetedFilter
      column={zoneCol}
      title="Zone"
      options={uniqueZones.map((z) => ({
        label: z.zoneName,
        value: z.zoneName,
      }))}
    />
  {/if}
{/snippet}

<Seo
  title="Altars - Ancient Kingdoms"
  pagination={data.crawlable}
  description={`Find ${formatNumber(data.altars.length)} Forgotten and Avatar altars with wave counts, bosses, level requirements, and rewards from common to legendary.`}
  path="/altars"
/>

{#if data.crawlable.page === 1}
  <JsonLd node={collectionNode} />
{/if}

<div class="container mx-auto px-4 py-6 sm:px-8 sm:py-8 space-y-6">
  <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Altars" }]} />

  <h1 class="text-3xl font-bold">Altars</h1>
  <DataTable
    crawlable={data.crawlable}
    data={data.altars}
    {columns}
    {columnLabels}
    {renderCell}
    {renderHeader}
    {renderToolbar}
    pageSize={PAGE_SIZE}
    initialSorting={[
      { id: "type", desc: false },
      { id: "zone", desc: false },
    ]}
    initialColumnVisibility={{ type: false }}
    urlKey="altars"
    showPagination={true}
    showSearch={true}
    showColumnToggle={true}
    zebraStripe={true}
    paginateStaticHtml={true}
    searchPlaceholder="Search altars..."
    class="bg-muted/30"
  />
</div>
