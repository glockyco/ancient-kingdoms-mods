<script lang="ts">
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
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import { buildCollectionPage } from "#lib/seo/jsonld.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import ExternalLink from "@lucide/svelte/icons/external-link";
  import Package from "@lucide/svelte/icons/package";
  import { getItemTooltips } from "#lib/queries/items.ts";

  let { data } = $props();

  const collectionNode = $derived(
    buildCollectionPage({
      path: "/recipes",
      name: "Recipes — Ancient Kingdoms Compendium",
      description: `Find ${formatNumber(data.recipes.length)} recipes for crafting, alchemy, cooking, and scribing.`,
      items: data.recipes.map((recipe) => ({
        name: recipe.result_item_name,
        path: `/recipes/${recipe.id}`,
      })),
    }),
  );

  // Tooltip state - loaded lazily from client-side DB
  let tooltips = $state<Map<string, string>>(new Map());
  let tooltipFetchController: AbortController | null = null;

  async function fetchTooltipsForRows(
    visibleRows: RecipeRow[],
    adjacentRows: RecipeRow[],
  ) {
    // Cancel any in-flight fetch
    tooltipFetchController?.abort();
    tooltipFetchController = new AbortController();
    const signal = tooltipFetchController.signal;

    // Combine visible and adjacent rows, filter out already-loaded tooltips
    const allIds = [...visibleRows, ...adjacentRows].flatMap((row) => [
      row.result_item_id,
      ...row.ingredients
        .map((ingredient) => ingredient.item_id)
        .filter(Boolean),
    ]);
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
    visibleRows: RecipeRow[],
    adjacentRows: RecipeRow[],
  ) {
    fetchTooltipsForRows(visibleRows, adjacentRows);
  }

  const PAGE_SIZE = 20;

  // Tier rendering: Crafting/Cooking/Alchemy use Roman numerals (I-V).
  // Scribing 'tier' is a Scroll Mastery % threshold, so render it as 'N%'
  // when set and '-' when the scroll has no mastery requirement.
  const romanNumerals = ["I", "II", "III", "IV", "V"];

  function formatTier(
    type: "Alchemy" | "Cooking" | "Crafting" | "Scribing",
    tier: number,
  ): string {
    if (type === "Scribing") {
      return tier > 0 ? `${tier}%` : "-";
    }
    return romanNumerals[tier] ?? "-";
  }

  // Add virtual column for type sorting (numeric for stable sort order)
  const dataWithVirtual = $derived(
    data.recipes.map((r) => ({
      ...r,
      type_order:
        r.type === "Alchemy"
          ? 1
          : r.type === "Cooking"
            ? 2
            : r.type === "Scribing"
              ? 4
              : 3,
    })),
  );

  type RecipeRow = (typeof dataWithVirtual)[number];

  const columns: ColumnDef<RecipeRow>[] = [
    {
      id: "details",
      size: 32,
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "type",
      size: 90,
      filterFn: (row, columnId, filterValue: string[]) => {
        const value = row.getValue(columnId) as string;
        if (!filterValue || filterValue.length === 0) return true;
        return filterValue.includes(value);
      },
      sortingFn: (rowA, rowB) => {
        return rowA.original.type_order - rowB.original.type_order;
      },
    },
    {
      accessorKey: "tier",
      size: 80,
    },
    {
      accessorKey: "result_item_name",
      minSize: 220,
      enableHiding: false,
    },
    {
      id: "ingredient1",
      size: 270,
      enableSorting: false,
      accessorFn: (row) => row.ingredients[0]?.item_name ?? "",
    },
    {
      id: "ingredient2",
      size: 220,
      enableSorting: false,
      accessorFn: (row) => row.ingredients[1]?.item_name ?? "",
    },
    {
      id: "ingredient3",
      minSize: 220,
      enableSorting: false,
      accessorFn: (row) => row.ingredients[2]?.item_name ?? "",
    },
  ];

  const columnLabels: Record<string, string> = {
    details: "",
    type: "Type",
    tier: "Tier",
    result_item_name: "Output",
    ingredient1: "Ingredient 1",
    ingredient2: "Ingredient 2",
    ingredient3: "Ingredient 3",
  };
</script>

{#snippet renderHeader({ header }: { header: Header<RecipeRow, unknown> })}
  {columnLabels[header.id] ?? header.id}
{/snippet}

{#snippet renderCell({
  cell,
  row,
}: {
  cell: Cell<RecipeRow, unknown>;
  row: Row<RecipeRow>;
})}
  {#if cell.column.id === "details"}
    <a
      href="/recipes/{row.original.id}"
      class="inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
      title="View recipe details"
      aria-label="{row.original.result_item_name} recipe details"
    >
      <ExternalLink class="h-4 w-4" />
    </a>
  {:else if cell.column.id === "type"}
    {row.original.type}
  {:else if cell.column.id === "tier"}
    <span class="font-medium">
      {row.original.arrow_batch
        ? "-"
        : formatTier(row.original.type, row.original.tier)}
    </span>
  {:else if cell.column.id === "result_item_name"}
    <ItemLink
      itemId={row.original.result_item_id}
      itemName={row.original.result_item_name}
      tooltipHtml={tooltips.get(row.original.result_item_id) ?? null}
      imageAvailable={row.original.result_visual_public_path}
      quality={row.original.result_quality}
      fallback={Package}
      variant="reference"
    />
    {#if row.original.result_amount > 1}
      <span class="text-muted-foreground ml-1">
        x{formatNumber(row.original.result_amount)}
      </span>
    {/if}
  {:else if cell.column.id === "ingredient1"}
    {#if row.original.ingredients[0]}
      <span class="whitespace-nowrap">
        {#if row.original.ingredients[0].item_id}
          <ItemLink
            itemId={row.original.ingredients[0].item_id}
            itemName={row.original.ingredients[0].item_name}
            imageAvailable={row.original.ingredients[0].visual_public_path}
            quality={row.original.ingredients[0].quality}
            tooltipHtml={tooltips.get(row.original.ingredients[0].item_id) ??
              null}
            fallback={Package}
            variant="reference"
          />
        {:else}
          <span>{row.original.ingredients[0].item_name}</span>
        {/if}
        <span class="text-muted-foreground">
          x{formatNumber(row.original.ingredients[0].amount)}
        </span>
      </span>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "ingredient2"}
    {#if row.original.ingredients[1]}
      <span class="whitespace-nowrap">
        {#if row.original.ingredients[1].item_id}
          <ItemLink
            itemId={row.original.ingredients[1].item_id}
            itemName={row.original.ingredients[1].item_name}
            imageAvailable={row.original.ingredients[1].visual_public_path}
            quality={row.original.ingredients[1].quality}
            tooltipHtml={tooltips.get(row.original.ingredients[1].item_id) ??
              null}
            fallback={Package}
            variant="reference"
          />
        {:else}
          <span>{row.original.ingredients[1].item_name}</span>
        {/if}
        <span class="text-muted-foreground">
          x{formatNumber(row.original.ingredients[1].amount)}
        </span>
      </span>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "ingredient3"}
    {#if row.original.ingredients[2]}
      <span class="whitespace-nowrap">
        {#if row.original.ingredients[2].item_id}
          <ItemLink
            itemId={row.original.ingredients[2].item_id}
            itemName={row.original.ingredients[2].item_name}
            imageAvailable={row.original.ingredients[2].visual_public_path}
            quality={row.original.ingredients[2].quality}
            tooltipHtml={tooltips.get(row.original.ingredients[2].item_id) ??
              null}
            fallback={Package}
            variant="reference"
          />
        {:else}
          <span>{row.original.ingredients[2].item_name}</span>
        {/if}
        <span class="text-muted-foreground">
          x{formatNumber(row.original.ingredients[2].amount)}
        </span>
      </span>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderToolbar({ table }: { table: TanstackTable<RecipeRow> })}
  {@const typeCol = table.getColumn("type")}
  {#if typeCol}
    <DataTableFacetedFilter
      column={typeCol}
      title="Type"
      options={[
        { label: "Alchemy", value: "Alchemy" },
        { label: "Cooking", value: "Cooking" },
        { label: "Crafting", value: "Crafting" },
        { label: "Scribing", value: "Scribing" },
      ]}
    />
  {/if}
{/snippet}

<Seo
  title="Crafting Recipes - Ancient Kingdoms"
  pagination={data.crawlable}
  description={`Find ${formatNumber(data.recipes.length)} crafting, alchemy, cooking, and scribing recipes with ingredients, stations, tiers, and results.`}
  path="/recipes"
/>

{#if data.crawlable.page === 1}
  <JsonLd node={collectionNode} />
{/if}

<div class="container mx-auto p-8 space-y-6">
  <Breadcrumb
    items={[{ label: "Home", href: "/" }, { label: "Crafting Recipes" }]}
  />

  <h1 class="text-3xl font-bold">Crafting Recipes</h1>

  <DataTable
    crawlable={data.crawlable}
    data={dataWithVirtual}
    {columns}
    {columnLabels}
    {renderCell}
    {renderHeader}
    {renderToolbar}
    pageSize={PAGE_SIZE}
    initialSorting={[
      { id: "type", desc: false },
      { id: "tier", desc: false },
      { id: "result_item_name", desc: false },
    ]}
    urlKey="recipes"
    showPagination={true}
    showSearch={true}
    showColumnToggle={false}
    zebraStripe={true}
    paginateStaticHtml={true}
    searchPlaceholder="Search recipes..."
    class="bg-muted/30"
    onVisibleRowsChange={handleVisibleRowsChange}
  />
</div>
