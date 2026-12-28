<script lang="ts">
  import { SvelteMap } from "svelte/reactivity";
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
  import Seo from "#lib/components/Seo.svelte";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import { buildCollectionPage } from "#lib/seo/jsonld.ts";
  import MapLink from "#lib/components/MapLink.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import type {
    ChestListView,
    ChestDropListView,
  } from "#lib/queries/gather-items.server.ts";
  import Box from "@lucide/svelte/icons/box";
  import Package from "@lucide/svelte/icons/package";
  import Trees from "@lucide/svelte/icons/trees";
  import Castle from "@lucide/svelte/icons/castle";
  import {
    formatDuration,
    formatNumber,
    formatPercent as formatFraction,
    formatRange,
  } from "#lib/utils/format.ts";
  import { chestRewardChance } from "#lib/utils/chest-reward.ts";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";

  let { data } = $props();

  const collectionNode = $derived(
    buildCollectionPage({
      path: "/chests",
      name: "Chests — Ancient Kingdoms Compendium",
      description: `Find ${formatNumber(data.chests.length)} chests by zone, key, reward, and respawn time.`,
      items: data.chests.map((chest) => ({
        name: chest.name,
        path: `/chests/${chest.id}`,
      })),
    }),
  );

  const PAGE_SIZE = 20;

  // Build a map of chest_id -> drops
  const chestDropsMap = $derived.by(() => {
    const map = new SvelteMap<string, ChestDropListView[]>();
    for (const drop of data.chestDrops) {
      const existing = map.get(drop.chest_id) || [];
      existing.push(drop);
      map.set(drop.chest_id, existing);
    }
    return map;
  });

  // Extend chests with drops array
  type ChestWithDrops = ChestListView & { drops: ChestDropListView[] };
  const chestsWithDrops = $derived(
    data.chests.map((c) => ({
      ...c,
      drops: chestDropsMap.get(c.id) || [],
    })),
  );

  // Get unique zones for filter
  const uniqueZones = $derived(
    Array.from(new Map(data.chests.map((c) => [c.zone_id, c])).values()).sort(
      (a, b) => a.zone_name.localeCompare(b.zone_name),
    ),
  );

  // Get unique keys for filter
  const uniqueKeys = $derived(
    Array.from(
      new Map(
        data.chests
          .filter((c) => c.tool_or_key_id && c.tool_or_key_name)
          .map((c) => [c.tool_or_key_id, c.tool_or_key_name] as const),
      ).entries(),
    ).sort((a, b) => a[1]!.localeCompare(b[1]!)),
  );

  const columns: ColumnDef<ChestWithDrops>[] = [
    { id: "name", enableHiding: false, size: 80 },
    {
      id: "key",
      meta: { wrap: true },
      minSize: 180,
      accessorFn: (row) => row.tool_or_key_name || "",
      getUniqueValues: (row) =>
        row.tool_or_key_id ? [row.tool_or_key_id] : [],
      filterFn: (row, columnId, filterValue: string[]) => {
        const keyId = row.original.tool_or_key_id;
        if (!filterValue || filterValue.length === 0) return true;
        return keyId != null && filterValue.includes(keyId);
      },
    },
    {
      id: "gold",
      meta: { numeric: true },
      size: 112,
      accessorFn: (row) => {
        if (row.gold_min > 0 || row.gold_max > 0) {
          return row.gold_min === row.gold_max
            ? row.gold_min
            : (row.gold_min + row.gold_max) / 2;
        }
        return 0;
      },
      sortFn: "basic",
    },
    {
      id: "item",
      meta: { wrap: true },
      minSize: 200,
      accessorFn: (row) => row.item_reward_name || "",
    },
    {
      id: "chance",
      meta: { numeric: true },
      size: 150,
      accessorFn: (row) => chestRewardChance(row),
      sortFn: "basic",
    },
    {
      id: "drops",
      size: 150,
      accessorFn: (row) => row.drops.length,
    },
    { accessorKey: "respawn_time", size: 100 },
    {
      id: "zone",
      meta: { wrap: true },
      minSize: 150,
      accessorFn: (row) => row.zone_name,
      getUniqueValues: (row) => [row.zone_id],
      filterFn: (row, columnId, filterValue: string[]) => {
        const zoneId = row.original.zone_id;
        if (!filterValue || filterValue.length === 0) return true;
        return filterValue.includes(zoneId);
      },
    },
    {
      id: "location",
      size: 100,
    },
  ];

  const columnLabels: Record<string, string> = {
    zone: "Zone",
    location: "Map",
    name: "Icon",
    respawn_time: "Respawn",
    key: "Key",
    gold: "Gold",
    item: "Item",
    drops: "Random Drops",
    chance: "Reward Chance",
  };
  function formatPercent(
    value: number,
    options: Parameters<typeof formatFraction>[1] = {
      decimals: 1,
      trailingZeros: true,
    },
  ): string {
    return formatFraction(value, options);
  }
</script>

{#snippet renderToolbar({ table }: { table: TanstackTable<ChestWithDrops> })}
  {@const zoneCol = table.getColumn("zone")}
  {@const keyCol = table.getColumn("key")}
  {#if zoneCol}
    <DataTableFacetedFilter
      column={zoneCol}
      title="Zone"
      options={uniqueZones.map((c) => ({
        label: c.zone_name,
        value: c.zone_id,
      }))}
    />
  {/if}
  {#if keyCol}
    <DataTableFacetedFilter
      column={keyCol}
      title="Key"
      options={uniqueKeys.map(([id, name]) => ({
        label: name!,
        value: id!,
      }))}
    />
  {/if}
{/snippet}

{#snippet renderHeader({ header }: { header: Header<ChestWithDrops, unknown> })}
  {columnLabels[header.id] ?? header.id}
{/snippet}

{#snippet renderCell({
  cell,
  row,
}: {
  cell: Cell<ChestWithDrops, unknown>;
  row: Row<ChestWithDrops>;
})}
  {#if cell.column.id === "zone"}
    <IconBadge
      href="/zones/{row.original.zone_id}"
      icon={row.original.is_dungeon ? Castle : Trees}
      iconClass={row.original.is_dungeon ? "text-purple-500" : "text-green-500"}
    >
      {row.original.zone_name}
    </IconBadge>
  {:else if cell.column.id === "location"}
    {#if row.original.position_x != null && row.original.position_y != null}
      <MapLink
        entityId={row.original.id}
        entityType="chest"
        name={`Chest in ${row.original.zone_name}`}
        compact
      />
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "name"}
    <a
      href="/chests/{row.original.id}"
      aria-label={`Chest in ${row.original.zone_name}`}
      title={`Chest in ${row.original.zone_name}`}
      class="inline-flex"
    >
      <EntityIcon
        src={row.original.visual_public_path
          ? generatedImageAsset(row.original.visual_public_path)
          : null}
        alt=""
        fallback={Box}
        size={32}
      />
    </a>
  {:else if cell.column.id === "respawn_time"}
    {formatDuration(row.original.respawn_time)}
  {:else if cell.column.id === "key"}
    {#if row.original.tool_or_key_id && row.original.tool_or_key_name}
      {@const key = data.itemLinks[row.original.tool_or_key_id]}
      <ItemLink
        itemId={row.original.tool_or_key_id}
        itemName={row.original.tool_or_key_name}
        quality={key.quality}
        tooltipHtml={key.tooltipHtml}
        imageAvailable={key.imagePath}
        variant="reference"
        fallback={Package}
      />
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "gold"}
    {#if row.original.gold_min > 0 || row.original.gold_max > 0}
      <span class="text-currency">
        {row.original.gold_min === row.original.gold_max
          ? formatNumber(row.original.gold_min)
          : formatRange(row.original.gold_min, row.original.gold_max)}
      </span>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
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
        <span class="text-muted-foreground">
          ×{row.original.item_reward_amount > 1
            ? formatRange(1, row.original.item_reward_amount)
            : 1}
        </span>
      </div>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "chance"}
    {formatPercent(chestRewardChance(row.original))}
  {:else if cell.column.id === "drops"}
    {@const drops = row.original.drops}
    {#if drops.length > 0}
      <span class="text-muted-foreground">{drops.length} items</span>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

<Seo
  title="Chests - Ancient Kingdoms"
  pagination={data.crawlable}
  description={`Find ${formatNumber(data.chests.length)} chests on the world map, with required keys, gold ranges, item rewards, and respawn times.`}
  path="/chests"
/>

{#if data.crawlable.page === 1}
  <JsonLd node={collectionNode} />
{/if}

<div class="container mx-auto px-4 py-6 sm:px-8 sm:py-8 space-y-8">
  <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Chests" }]} />

  <h1 class="text-3xl font-bold flex items-center gap-3">
    <Box class="h-8 w-8 text-sky-500" />
    Chests ({formatNumber(data.chests.length)})
  </h1>

  <DataTable
    crawlable={data.crawlable}
    data={chestsWithDrops}
    {columns}
    {columnLabels}
    {renderCell}
    {renderHeader}
    {renderToolbar}
    pageSize={PAGE_SIZE}
    initialSorting={[{ id: "zone", desc: false }]}
    initialColumnVisibility={{ respawn_time: false }}
    urlKey="chests"
    showPagination={true}
    showSearch={true}
    showColumnToggle={true}
    zebraStripe={true}
    paginateStaticHtml={true}
    searchPlaceholder="Search chests..."
    class="bg-muted/30"
  />
</div>
