import {
  columnFacetingFeature,
  columnFilteringFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  constructTable,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_arrIncludes,
  filterFn_equals,
  filterFn_inDateRange,
  filterFn_inNumberRange,
  filterFn_includesString,
  filterFn_weakEquals,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  createColumnHelper as createCoreColumnHelper,
  type Cell as CoreCell,
  type CellContext as CoreCellContext,
  type Column as CoreColumn,
  type ColumnDef as CoreColumnDef,
  type Header as CoreHeader,
  type HeaderContext as CoreHeaderContext,
  type Row as CoreRow,
  type RowData,
  type SortingState,
  type Table,
  type TableOptions,
} from "@tanstack/table-core";
import { storeReactivityBindings } from "@tanstack/table-core/store-reactivity-bindings";
import { formatNumber } from "#lib/utils/format.ts";

/**
 * The features every site table uses. Columns name filter and sort functions
 * as strings, and `auto` picks among these, so the registries list each
 * function that a column or `auto` can choose.
 */
export const siteTableFeatures = tableFeatures({
  columnMeta: {} as {
    /** Wrap content at the available cell width, including in reflowed rows. */
    wrap?: boolean;
    /** Let multi-word headings break in dense comparison tables. */
    wrapHeader?: boolean;
    /** Align the value and the sortable or static header together. */
    numeric?: boolean;
    /** Place a second, independently sortable field below the leading name on phones. */
    stackUnderName?: boolean;
    /** Compact fixed width for short values with wrapping headings. */
    phoneWidth?: number;
  },
  coreReactivityFeature: storeReactivityBindings(),
  columnFacetingFeature,
  columnFilteringFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: {
    arrIncludes: filterFn_arrIncludes,
    equals: filterFn_equals,
    inDateRange: filterFn_inDateRange,
    inNumberRange: filterFn_inNumberRange,
    includesString: filterFn_includesString,
    weakEquals: filterFn_weakEquals,
  },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
});

export type SiteTableFeatures = typeof siteTableFeatures;

// The site's tables share one feature set, so these types bind it.
export type ColumnDef<TData extends RowData, TValue = unknown> = CoreColumnDef<
  SiteTableFeatures,
  TData,
  TValue
>;
export type Column<TData extends RowData, TValue = unknown> = CoreColumn<
  SiteTableFeatures,
  TData,
  TValue
>;
export type Row<TData extends RowData> = CoreRow<SiteTableFeatures, TData>;
export type Cell<TData extends RowData, TValue = unknown> = CoreCell<
  SiteTableFeatures,
  TData,
  TValue
>;
export type Header<TData extends RowData, TValue = unknown> = CoreHeader<
  SiteTableFeatures,
  TData,
  TValue
>;
export type TanstackTable<TData extends RowData> = Table<
  SiteTableFeatures,
  TData
>;
export type CellContext<
  TData extends RowData,
  TValue = unknown,
> = CoreCellContext<SiteTableFeatures, TData, TValue>;
export type HeaderContext<
  TData extends RowData,
  TValue = unknown,
> = CoreHeaderContext<SiteTableFeatures, TData, TValue>;

export function createColumnHelper<TData extends RowData>() {
  return createCoreColumnHelper<SiteTableFeatures, TData>();
}

export type SiteTableOptions<TData extends RowData> = Omit<
  TableOptions<SiteTableFeatures, TData>,
  "features"
>;

/** Creates a table with the site's features and number formatting. */
export function createSvelteTable<TData extends RowData>(
  options: SiteTableOptions<TData>,
): Table<SiteTableFeatures, TData> {
  return constructTable<SiteTableFeatures, TData>({
    ...options,
    features: siteTableFeatures,
    defaultColumn: {
      cell: ({ getValue }) => {
        const value = getValue();
        return typeof value === "number"
          ? formatNumber(value, { decimals: 20 })
          : value == null
            ? null
            : String(value);
      },
      ...options.defaultColumn,
    },
  });
}

/**
 * Whether a header click sorts the column descending. Clicking the primary
 * sort column reverses it. Any other column starts in its natural direction:
 * text ascending, numbers descending.
 */
export function nextSortDescending<TData extends RowData>(
  table: Table<SiteTableFeatures, TData>,
  columnId: string,
): boolean {
  const primary = table.atoms.sorting.get()[0];
  if (primary?.id === columnId) return !primary.desc;
  return table.getColumn(columnId)?.getFirstSortDir() === "desc";
}

/** Sort by this column alone, as a header click does. */
export function toggleSingleColumnSorting<TData extends RowData>(
  table: Table<SiteTableFeatures, TData>,
  columnId: string,
): void {
  if (!table.getColumn(columnId)?.getCanSort()) return;
  const sorting: SortingState = [
    { id: columnId, desc: nextSortDescending(table, columnId) },
  ];
  table.setSorting(sorting);
}
