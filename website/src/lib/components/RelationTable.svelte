<script lang="ts" generics="TData extends RowData">
  import type { RowData } from "@tanstack/table-core";
  import type { Snippet } from "svelte";
  import {
    DataTable,
    type Cell,
    type ColumnDef,
    type Header,
    type Row,
    type SortingState,
    type TanstackTable,
    type VisibilityState,
  } from "#lib/components/ui/data-table/index.ts";
  import MapLink, { type MapTarget } from "#lib/components/MapLink.svelte";
  import PageSection from "#lib/components/page/PageSection.svelte";
  import type { SectionTopic } from "#lib/components/page/section-topics.ts";
  import { formatNumber } from "#lib/utils/format.ts";

  /**
   * A full-width section listing one relation of an entity, such as the
   * monsters that drop an item. The title states how many entries the
   * relation has, and long relations page ten rows at a time.
   */
  let {
    reflow = false,
    searchPlaceholder,
    renderToolbar,
    title,
    labelledBy,
    initialColumnVisibility,
    paginateStaticHtml = true,
    rows,
    columns,
    cell,
    urlKey,
    initialSorting = [],
    rightAligned = [],
    description,
    mapTarget,
    count,
    counted = true,
    topic,
  }: {
    /** Keep source fields together on narrow screens while retaining sortable headers. */
    reflow?: boolean;
    searchPlaceholder?: string;
    renderToolbar?: Snippet<[{ table: TanstackTable<TData> }]>;
    initialColumnVisibility?: VisibilityState;
    /** Disable for relations whose full link set must be available before hydration. */
    paginateStaticHtml?: boolean;
    rows: TData[];
    columns: ColumnDef<TData>[];
    cell: Snippet<[{ cell: Cell<TData, unknown>; row: Row<TData> }]>;
    /** Unique per page, so each table keeps its own page in the URL. */
    urlKey: string;
    initialSorting?: SortingState;
    /** Column ids holding numbers, whose headers align right with their values. */
    rightAligned?: string[];
    /** Text that explains what the rows mean, shown between the title and the table. */
    description?: Snippet;
    /** Where a row's entity is on the map, or null when the map cannot show it. */
    mapTarget?: (row: TData) => MapTarget | null;
    /** How many entries the relation has, when one row stands for several. */
    count?: number;
    /** False for a relation that holds one entry by nature, where a count tells the reader nothing. */
    counted?: boolean;
    /** Makes the relation a section of its own. Most relations are a part of one. */
    topic?: SectionTopic;
  } & (
    | { title: string; labelledBy?: never }
    | { labelledBy: string; title?: never }
  ) = $props();

  // The Map column closes each row, and appears only when some row has a place on the map.
  const allColumns = $derived(
    mapTarget && rows.some((row) => mapTarget(row))
      ? [
          ...columns,
          {
            id: "map",
            header: "Map",
            size: 88,
            enableSorting: false,
          } satisfies ColumnDef<TData>,
        ]
      : columns,
  );
</script>

{#snippet header({ header }: { header: Header<TData, unknown> })}
  {#if rightAligned.includes(header.id)}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderCell(context: { cell: Cell<TData, unknown>; row: Row<TData> })}
  {#if context.cell.column.id === "map"}
    {@const target = mapTarget?.(context.row.original)}
    {#if target}
      <MapLink {...target} compact />
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else}
    {@render cell(context)}
  {/if}
{/snippet}

{#snippet table(label: string)}
  <DataTable
    {reflow}
    data={rows}
    showSearch={!!searchPlaceholder}
    {searchPlaceholder}
    {renderToolbar}
    columns={allColumns}
    {renderCell}
    renderHeader={header}
    {initialSorting}
    {urlKey}
    pageSize={10}
    zebraStripe={true}
    {paginateStaticHtml}
    {initialColumnVisibility}
    class="bg-muted/30"
    labelledBy={label}
  />
{/snippet}

{#if labelledBy !== undefined}
  {@render table(labelledBy)}
{:else}
  <PageSection
    {...topic ? { level: 2, topic } : { level: 3 }}
    {description}
    id="{urlKey}-title"
    title={title +
      (counted && (count ?? rows.length) > 1
        ? ` (${formatNumber(count ?? rows.length)})`
        : "")}
  >
    {@render table(urlKey + "-title")}
  </PageSection>
{/if}
