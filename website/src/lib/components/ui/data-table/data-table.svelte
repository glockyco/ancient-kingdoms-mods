<script lang="ts" generics="TData extends RowData">
  import type { RowData } from "@tanstack/table-core";
  import { onMount, tick, untrack } from "svelte";
  import { afterNavigate } from "$app/navigation";
  import { getNormalizedUrlSearch, replacePageUrl } from "#lib/utils/url.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import { readStored, writeStored } from "#lib/utils/storage.ts";
  import { parseTableUrlState } from "./url-state";
  import {
    isDefaultPaginationState,
    listPageNumber,
    listPageUrl,
    tablePageUrl,
    type CrawlablePagination,
  } from "./crawlable-pagination";
  import type {
    SortingState,
    PaginationState,
    ColumnFiltersState,
    ColumnVisibilityState as VisibilityState,
  } from "@tanstack/table-core";
  import {
    createSvelteTable,
    nextSortDescending,
    toggleSingleColumnSorting,
    type Cell,
    type ColumnDef,
    type Header,
    type Row,
    type TanstackTable,
  } from "./create-table.js";
  import FlexRender from "./flex-render.svelte";
  import {
    FADE_WIDTH,
    fadeHiddenOverflow,
  } from "#lib/actions/fade-hidden-overflow.ts";
  import * as Table from "#lib/components/ui/table/index.ts";
  import * as DropdownMenu from "#lib/components/ui/dropdown-menu/index.ts";
  import * as Pagination from "#lib/components/ui/pagination/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import ChevronUp from "@lucide/svelte/icons/chevron-up";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import ChevronsUpDown from "@lucide/svelte/icons/chevrons-up-down";
  import Settings2 from "@lucide/svelte/icons/settings-2";
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
  import type { Snippet } from "svelte";

  type Props = {
    data: TData[];
    columns: ColumnDef<TData, unknown>[];
    pageSize?: number;
    initialSorting?: SortingState;
    initialColumnVisibility?: VisibilityState;
    urlKey?: string;
    showPagination?: boolean;
    showSearch?: boolean;
    showColumnToggle?: boolean;
    searchPlaceholder?: string;
    columnLabels?: Record<string, string>;
    reflow?: boolean;
    zebraStripe?: boolean;
    paginateStaticHtml?: boolean;
    /** A list page with its own URL, and the list's total while only that page's rows are loaded. */
    crawlable?: CrawlablePagination;
    /** Only enhance the server page once the full list arrives. */
    loadState?: "loading" | "failed" | "ready";
    persistentScrollbar?: boolean;
    /** Id of the heading that names the table for assistive technology. */
    labelledBy?: string;
    class?: string;
    renderCell?: Snippet<[{ cell: Cell<TData, unknown>; row: Row<TData> }]>;
    renderHeader?: Snippet<[{ header: Header<TData, unknown> }]>;
    renderToolbar?: Snippet<[{ table: TanstackTable<TData> }]>;
    onVisibleRowsChange?: (rows: TData[], adjacentRows: TData[]) => void;
    restoreFilters?: (filters: ColumnFiltersState) => ColumnFiltersState;
    onColumnFiltersChange?: (filters: ColumnFiltersState) => void;
  };

  let {
    data,
    columns,
    pageSize = 10,
    initialSorting = [],
    initialColumnVisibility = {},
    urlKey,
    showPagination = true,
    showSearch = false,
    showColumnToggle = false,
    searchPlaceholder = "Search...",
    columnLabels = {},
    reflow = false,
    zebraStripe = false,
    paginateStaticHtml = false,
    crawlable,
    loadState = "ready",
    persistentScrollbar = false,
    labelledBy,
    class: className,
    renderCell,
    renderHeader,
    renderToolbar,
    onVisibleRowsChange,
    restoreFilters = (filters) => filters,
    onColumnFiltersChange,
  }: Props = $props();

  function getColumnLabel(columnId: string): string {
    if (columnLabels[columnId]) return columnLabels[columnId];

    const col = columns.find(
      (c) =>
        c.id === columnId || ("accessorKey" in c && c.accessorKey === columnId),
    );

    if (col && typeof col.header === "string" && col.header.trim()) {
      return col.header;
    }
    const label = columnId.replaceAll("_", " ");
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  // Capture initial prop values (won't react to prop changes after mount)
  let sorting = $state<SortingState>(untrack(() => initialSorting));
  let pagination = $state<PaginationState>(
    untrack(() => ({
      pageIndex: (crawlable?.page ?? 1) - 1,
      pageSize,
    })),
  );
  let columnFilters = $state<ColumnFiltersState>([]);
  let columnVisibility = $state<VisibilityState>(
    untrack(() => initialColumnVisibility),
  );
  let globalFilter = $state("");
  let isHydrated = $state(false);

  $effect(() => {
    if (isHydrated && onColumnFiltersChange) {
      const filters = columnFilters;
      untrack(() => onColumnFiltersChange(filters));
    }
  });
  let tableContainer: HTMLDivElement;
  let overflowing = $state(true);

  // The browser's scrollIntoView doesn't account for an overlapping sticky
  // column. Keep it pinned unless the focused control needs the whole viewport.
  function revealCell(event: FocusEvent) {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.matches(":focus-visible"))
      return;
    const cell = target.closest("th, td");
    const name = cell?.parentElement?.querySelector(".identifier-cell");
    if (
      !cell ||
      !name ||
      cell.matches(".stacked-name > :nth-child(2)") ||
      !(
        name.compareDocumentPosition(cell) & Node.DOCUMENT_POSITION_FOLLOWING
      ) ||
      getComputedStyle(name).position !== "sticky"
    )
      return;
    const bounds = target.getBoundingClientRect();
    const pinned = name.getBoundingClientRect();
    const outline = 4;
    if (
      bounds.width + pinned.width + 2 * outline >
      tableContainer.clientWidth
    ) {
      tableContainer.classList.add("unpin");
      return;
    }
    const overlap = pinned.right + outline - bounds.left;
    if (overlap > 0) tableContainer.scrollLeft -= overlap;
  }

  async function changePage(page: number) {
    table.setPageIndex(page - 1);
    await tick();
    if (tableContainer.getBoundingClientRect().top < 0) {
      tableContainer.scrollIntoView({ block: "start" });
    }
  }

  // Track previous data reference to detect actual data changes
  let previousData: TData[] | null = null;

  // Reset pagination when data changes (e.g., navigating to a different detail page)
  // Skip on initial mount to allow URL restoration to set the page
  $effect(() => {
    if (data && previousData !== null && data !== previousData && !crawlable) {
      pagination = { pageIndex: 0, pageSize };
    }
    previousData = data;
  });

  // Storage key for localStorage persistence (derived from urlKey prop)
  const storageKey = $derived(urlKey ? `table-state-${urlKey}` : null);
  const STORAGE_PREFIX = "table-state-";
  const MAX_AGE_DAYS = 30;
  const MAX_ENTRIES = 100;

  // State shape for localStorage
  interface StoredState {
    search?: string;
    filters?: ColumnFiltersState;
    visibility?: VisibilityState;
    page?: number;
    sorting?: SortingState;
    ts?: number; // timestamp for cleanup
  }

  // Clean up old table state entries from localStorage
  function cleanupOldEntries() {
    try {
      const now = Date.now();
      const maxAge = MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
      const entries: Array<{ key: string; ts: number }> = [];

      // Collect all table-state entries. Object.keys copies the key list, so
      // removing an entry does not shift the ones that follow.
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(STORAGE_PREFIX)) {
          try {
            const data = JSON.parse(
              localStorage.getItem(key) || "{}",
            ) as StoredState;
            const ts = data.ts || 0;
            entries.push({ key, ts });

            // Remove entries older than MAX_AGE_DAYS
            if (now - ts > maxAge) {
              localStorage.removeItem(key);
            }
          } catch {
            // Remove corrupted entries
            localStorage.removeItem(key);
          }
        }
      }

      // If still too many entries, remove oldest ones
      if (entries.length > MAX_ENTRIES) {
        entries.sort((a, b) => a.ts - b.ts);
        const toRemove = entries.slice(0, entries.length - MAX_ENTRIES);
        for (const entry of toRemove) {
          localStorage.removeItem(entry.key);
        }
      }
    } catch {
      // localStorage may be unavailable
    }
  }

  // Save state to localStorage
  function saveToStorage() {
    if (!storageKey) return;
    try {
      const state: StoredState = {};
      if (globalFilter) state.search = globalFilter;
      if (columnFilters.length > 0) state.filters = columnFilters;

      // Only store visibility diffs from initial
      const visibilityDiff: VisibilityState = {};
      for (const [id, visible] of Object.entries(columnVisibility)) {
        if (visible !== (initialColumnVisibility[id] ?? true)) {
          visibilityDiff[id] = visible;
        }
      }
      if (Object.keys(visibilityDiff).length > 0)
        state.visibility = visibilityDiff;

      if (pagination.pageIndex > 0) state.page = pagination.pageIndex;

      // Only store sorting if different from initial
      const sortingChanged =
        JSON.stringify(sorting) !== JSON.stringify(initialSorting);
      if (sortingChanged && sorting.length > 0) state.sorting = sorting;

      if (Object.keys(state).length > 0) {
        state.ts = Date.now();
        localStorage.setItem(storageKey, JSON.stringify(state));
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // localStorage may be unavailable
    }
  }

  // Touch timestamp to keep entry alive on revisit
  function touchStorage(state: StoredState) {
    if (!storageKey) return;
    try {
      state.ts = Date.now();
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // localStorage may be unavailable
    }
  }

  // Load state from localStorage
  function loadFromStorage(): StoredState | null {
    if (!storageKey) return null;
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const state = JSON.parse(stored) as StoredState;
        // Touch timestamp to keep entry alive
        touchStorage(state);
        return state;
      }
    } catch {
      // localStorage may be unavailable or corrupted
    }
    return null;
  }

  // Keep the requested filters in memory and in the URL, but never apply them
  // to a partial page. A successful retry restores the complete table state.
  const complete = $derived(loadState === "ready");
  const displaySorting = $derived(complete ? sorting : initialSorting);
  const displayPage = $derived(
    complete ? pagination.pageIndex + 1 : (crawlable?.page ?? 1),
  );
  const defaultPagination = $derived(
    !complete ||
      isDefaultPaginationState(
        { search: globalFilter, filters: columnFilters, sorting, pagination },
        initialSorting,
        pageSize,
      ),
  );

  // URL-based state persistence using {urlKey}.{key} format
  function syncStateToUrl() {
    if (!urlKey || !isHydrated) return;

    // Also save to localStorage
    saveToStorage();

    replacePageUrl((url) => {
      const newUrl = tablePageUrl(
        url,
        urlKey,
        {
          search: globalFilter,
          filters: columnFilters,
          visibility: columnVisibility,
          pagination,
          sorting,
        },
        {
          visibility: initialColumnVisibility,
          sorting: initialSorting,
          pageSize,
        },
        crawlable,
      );
      url.href = new URL(newUrl, url).href;
    });
  }

  function readUrlState() {
    return parseTableUrlState(
      new URLSearchParams(getNormalizedUrlSearch()),
      urlKey!,
    );
  }

  // A link to the same page with other filters, such as a search result that
  // opens a filtered list, keeps this component mounted. Apply the new URL
  // state, and reset what the URL no longer sets.
  afterNavigate(({ type, shallow }) => {
    if (shallow && type === "goto") return;
    if (!urlKey || !isHydrated || type === "enter") return;
    const state = readUrlState();
    globalFilter = state.search ?? "";
    columnFilters = restoreFilters(state.filters);
    columnVisibility = { ...initialColumnVisibility, ...state.visibility };
    pagination = {
      ...pagination,
      pageIndex:
        state.page ??
        (crawlable
          ? listPageNumber(crawlable.basePath, window.location.pathname) - 1
          : 0),
    };
    sorting = state.sorting ?? initialSorting;
  });

  // Saved choices restore only where the URL names no page of its own.
  const restoresSavedState = $derived(!crawlable || crawlable.page === 1);

  onMount(() => {
    // Every table on the page restores its state in this same flush, before
    // the next paint, so the page-wide flag set in app.html can go now.
    document.documentElement.classList.remove("table-state-pending");
    if (urlKey) {
      const {
        hasUrlState,
        search: restoredSearch,
        filters: restoredFilters,
        visibility: restoredVisibility,
        page: restoredPage,
        sorting: restoredSorting,
      } = readUrlState();
      if (restoredSearch !== null) globalFilter = restoredSearch;

      // Track if we restored from localStorage (need to sync URL after hydration)
      let restoredFromStorage = false;

      // If URL has state, use it; otherwise fall back to localStorage
      if (hasUrlState) {
        if (restoredFilters.length > 0) {
          columnFilters = restoreFilters(restoredFilters);
        }
        if (Object.keys(restoredVisibility).length > 0) {
          columnVisibility = {
            ...initialColumnVisibility,
            ...restoredVisibility,
          };
        }
        if (restoredPage !== null) {
          pagination = { ...pagination, pageIndex: restoredPage };
        }
        if (restoredSorting !== null) {
          sorting = restoredSorting;
        }
        if (crawlable && restoredPage === null && !defaultPagination) {
          pagination = { ...pagination, pageIndex: 0 };
        }
      } else if (restoresSavedState) {
        // Numbered routes take precedence over saved filters and pages.
        const stored = loadFromStorage();
        if (stored) {
          restoredFromStorage = true;
          if (stored.search) globalFilter = stored.search;
          if (stored.filters && stored.filters.length > 0) {
            columnFilters = restoreFilters(stored.filters);
          }
          if (stored.visibility && Object.keys(stored.visibility).length > 0) {
            columnVisibility = {
              ...initialColumnVisibility,
              ...stored.visibility,
            };
          }
          if (stored.page !== undefined && stored.page > 0) {
            pagination = { ...pagination, pageIndex: stored.page };
          }
          if (stored.sorting && stored.sorting.length > 0) {
            sorting = stored.sorting;
          }
        }
      }

      // Periodically clean up old entries (roughly once per session)
      const lastCleanup = readStored("table-state-last-cleanup");
      const now = Date.now();
      if (
        !lastCleanup ||
        now - parseInt(lastCleanup, 10) > 24 * 60 * 60 * 1000
      ) {
        cleanupOldEntries();
        writeStored("table-state-last-cleanup", String(now));
      }

      // Normalize numbered routes and restored preferences after hydration.
      if (restoredFromStorage || crawlable) {
        isHydrated = true;
        syncStateToUrl();
        return;
      }
    }
    isHydrated = true;
  });

  const table = $derived(
    createSvelteTable({
      data,
      enableSorting: (crawlable?.total ?? data.length) > 1,
      columns,
      state: {
        sorting: displaySorting,
        pagination,
        columnFilters: complete ? columnFilters : [],
        columnVisibility: complete ? columnVisibility : initialColumnVisibility,
        globalFilter: complete ? globalFilter : "",
      },
      onSortingChange: (updater) => {
        sorting = typeof updater === "function" ? updater(sorting) : updater;
        // Reset to first page when sorting changes
        pagination = { ...pagination, pageIndex: 0 };
        syncStateToUrl();
      },
      onPaginationChange: (updater) => {
        pagination =
          typeof updater === "function" ? updater(pagination) : updater;
        syncStateToUrl();
      },
      onColumnFiltersChange: (updater) => {
        columnFilters =
          typeof updater === "function" ? updater(columnFilters) : updater;
        // Reset to first page when filters change to avoid being on an invalid page
        pagination = { ...pagination, pageIndex: 0 };
        syncStateToUrl();
      },
      onColumnVisibilityChange: (updater) => {
        columnVisibility =
          typeof updater === "function" ? updater(columnVisibility) : updater;
        syncStateToUrl();
      },
      onGlobalFilterChange: (updater) => {
        globalFilter =
          typeof updater === "function" ? updater(globalFilter) : updater;
        // Reset to first page when search changes
        pagination = { ...pagination, pageIndex: 0 };
        syncStateToUrl();
      },
    }),
  );

  const headerGroups = $derived(table.getHeaderGroups());
  const rowModel = $derived(table.getRowModel());
  const allRowModel = $derived(table.getPrePaginatedRowModel());
  const paginationCount = $derived(
    crawlable && defaultPagination
      ? crawlable.total
      : table.getFilteredRowModel().rows.length,
  );
  const pageCount = $derived(Math.ceil(paginationCount / pagination.pageSize));
  const allColumns = $derived(table.getAllColumns());
  const identifierColumnId = $derived(
    table
      .getVisibleLeafColumns()
      .find((column) => column.id === "name" || column.id.endsWith("_name"))
      ?.id ?? table.getVisibleLeafColumns()[0]?.id,
  );
  const toggleableColumns = $derived(
    allColumns.filter((col) => col.getCanHide()),
  );

  // Check if any filters/search/visibility/sorting have been modified from defaults
  const hasModifiedVisibility = $derived(
    Object.entries(columnVisibility).some(
      ([key, value]) => value !== (initialColumnVisibility[key] ?? true),
    ),
  );
  const hasModifiedSorting = $derived(
    JSON.stringify(sorting) !== JSON.stringify(initialSorting),
  );
  const hasActiveFilters = $derived(
    globalFilter !== "" ||
      columnFilters.some((filter) => {
        // An empty stat selection does not change the rows.
        if (
          typeof filter.value === "object" &&
          filter.value !== null &&
          !Array.isArray(filter.value) &&
          "stats" in filter.value &&
          Array.isArray((filter.value as { stats: unknown[] }).stats) &&
          (filter.value as { stats: unknown[] }).stats.length === 0
        ) {
          return false;
        }
        return true;
      }) ||
      hasModifiedVisibility ||
      hasModifiedSorting,
  );

  // Reset all filters, search, sorting, and column visibility to defaults
  function resetFilters() {
    globalFilter = "";
    columnFilters = [];
    columnVisibility = { ...initialColumnVisibility };
    sorting = [...initialSorting];
    pagination = { pageIndex: 0, pageSize };
    // Clear localStorage
    if (storageKey) {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // localStorage may be unavailable
      }
    }
    syncStateToUrl();
  }

  // Controls can enhance links once every row is available.
  const ready = $derived(isHydrated && complete);
  const waitingForRows = $derived(
    loadState === "loading" &&
      (hasActiveFilters || pagination.pageIndex !== (crawlable?.page ?? 1) - 1),
  );

  // Until the complete list arrives, `data` is the requested page. Detail
  // tables render every row without JS, and list pages render their page.
  const displayRows = $derived(
    ready
      ? rowModel.rows
      : !complete
        ? allRowModel.rows
        : paginateStaticHtml
          ? allRowModel.rows.slice(
              ((crawlable?.page ?? 1) - 1) * pageSize,
              (crawlable?.page ?? 1) * pageSize,
            )
          : allRowModel.rows,
  );

  // Notify parent when visible rows change (for lazy loading)
  // Track pagination, filter, and sorting changes to trigger re-fetching
  $effect(() => {
    if (!isHydrated || !onVisibleRowsChange) return;

    // These reads establish reactive dependencies - the effect re-runs when they change
    const currentPageIndex = pagination.pageIndex;
    void globalFilter;
    void columnFilters;
    void sorting;

    // Compute and call without creating additional reactive dependencies
    untrack(() => {
      // Use getSortedRowModel to get rows after both filtering AND sorting
      const allSortedRows = table.getSortedRowModel().rows;

      // Guard against table not being fully initialized yet
      if (allSortedRows.length === 0 && data.length > 0) return;

      const start = currentPageIndex * pageSize;
      const end = start + pageSize;
      const visibleRows = allSortedRows
        .slice(start, end)
        .map((r) => r.original);

      // Get adjacent page rows (prev + next page) for prefetching
      const prevPageStart = Math.max(0, (currentPageIndex - 1) * pageSize);
      const prevPageEnd = currentPageIndex * pageSize;
      const nextPageStart = (currentPageIndex + 1) * pageSize;
      const nextPageEnd = (currentPageIndex + 2) * pageSize;

      const adjacentRows = [
        ...allSortedRows.slice(prevPageStart, prevPageEnd),
        ...allSortedRows.slice(nextPageStart, nextPageEnd),
      ].map((r) => r.original);

      onVisibleRowsChange(visibleRows, adjacentRows);
    });
  });

  // Target height for placeholder rows: the smaller of total data or page size
  // This maintains consistent table height when filtering or on partial last pages
  const targetTableHeight = $derived(Math.min(paginationCount, pageSize));

  // Calculate grid template columns for visible columns
  const visibleColumnIds = $derived(
    new Set(table.getVisibleLeafColumns().map((c) => c.id)),
  );
  const gridTemplateColumns = $derived(
    columns
      .filter((col) => {
        const id = "accessorKey" in col ? col.accessorKey : col.id;
        return visibleColumnIds.has(id as string);
      }) // A minSize column grows to its content. Equal 1fr shares would widen every
      // flexible column to the widest one's content. Its cells carry the minimum width,
      // so the track never shrinks below a cell that cannot wrap and the table scrolls
      // instead of letting text run into the next column.
      .map((col) => {
        if (col.size) return `${col.size}px`;
        if (col.minSize) return "minmax(min-content, auto)";
        return "auto";
      })
      .join(" "),
  );
  // TanStack fills a default size into every column, so the declared columns say
  // which ones are flexible.
  const cellMinWidths = $derived(
    new Map(
      columns.flatMap((col) =>
        col.minSize && !col.size
          ? [
              [
                String("accessorKey" in col ? col.accessorKey : col.id),
                `--cell-min: ${col.minSize}px`,
              ],
            ]
          : [],
      ),
    ),
  );
  const cellMinWidth = (column: { id: string }) => cellMinWidths.get(column.id);

  // On phones a leading name column followed by a fixed-width value column takes
  // the width the value leaves, so each row shows its name and value before any
  // sideways scrolling. When more columns follow, the overflow fade covers the
  // start of the third column, not the value. Other name columns keep a share of
  // the screen.
  const stacked = $derived.by(() => {
    const visible = table.getVisibleLeafColumns();
    return (
      visible[0]?.id === identifierColumnId &&
      visible[1]?.columnDef.meta?.stackUnderName === true
    );
  });
  const mobileGridTemplateColumns = $derived.by(() => {
    const visible = columns.filter((col) => {
      const id = "accessorKey" in col ? col.accessorKey : col.id;
      return visibleColumnIds.has(id as string);
    });

    if (stacked) visible.splice(1, 1);
    const identifierIndex = visible.findIndex(
      (col) =>
        ("accessorKey" in col ? col.accessorKey : col.id) ===
        identifierColumnId,
    );
    const valueWidth =
      identifierIndex === 0
        ? (visible[1]?.meta?.phoneWidth ?? visible[1]?.size ?? Infinity)
        : Infinity;
    const fade = visible.length > 2 ? FADE_WIDTH : "0px";
    const identifierWidth =
      valueWidth <= 160
        ? `max(${visible[1]?.meta?.phoneWidth ? "7rem" : "8rem"}, calc(100cqw - ${valueWidth}px - ${fade}))`
        : "min(16rem, 50cqw)";
    return visible
      .map((col, index) => {
        if (index === identifierIndex && !col.size) return identifierWidth;
        if (col.meta?.phoneWidth) return `${col.meta.phoneWidth}px`;
        if (col.size) return `${col.size}px`;
        if (col.minSize) return "minmax(min-content, auto)";
        return "auto";
      })
      .join(" ");
  });
</script>

<svelte:head>
  {#if urlKey}
    <!-- Read by app.html before the first paint. -->
    <meta
      name="table-state"
      content={urlKey}
      data-restores-saved={restoresSavedState ? "" : undefined}
    />
  {/if}
</svelte:head>

<div class="reference-table" class:zebra-stripe={zebraStripe}>
  {#if !isHydrated || waitingForRows}
    <div
      class="loading-overlay fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm"
      class:prehydration={!isHydrated}
    >
      <div class="text-center">
        <div
          class="inline-block h-8 w-8 animate-spin rounded-full border-b-2 border-primary"
        ></div>
        <p class="mt-2 text-sm text-muted-foreground">Loading...</p>
      </div>
    </div>
  {/if}

  <!-- The toolbar appears at hydration so the page does not shift; it stays inert until every row is present. -->
  {#if isHydrated && loadState !== "failed" && (renderToolbar || showSearch || showColumnToggle)}
    <div
      class="flex flex-wrap items-stretch gap-2 pb-4"
      inert={!complete}
      aria-busy={!complete}
    >
      {#if showSearch}
        <Input
          placeholder={searchPlaceholder}
          value={globalFilter}
          oninput={(e) => table.setGlobalFilter(e.currentTarget.value)}
          class="min-w-[150px] max-w-full flex-1 sm:max-w-sm"
        />
      {/if}
      {#if renderToolbar}
        {@render renderToolbar({ table })}
      {/if}
      <div class="flex items-center gap-2 flex-wrap">
        {#if showColumnToggle}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger>
              {#snippet child({ props })}
                <Button variant="outline" size="sm" class="h-8" {...props}>
                  <Settings2 class="mr-2 h-4 w-4" />
                  Columns
                </Button>
              {/snippet}
            </DropdownMenu.Trigger>
            <DropdownMenu.Content align="end">
              {#each toggleableColumns as column (column.id)}
                <DropdownMenu.CheckboxItem
                  checked={column.getIsVisible()}
                  onCheckedChange={(value) => column.toggleVisibility(!!value)}
                >
                  {getColumnLabel(column.id)}
                </DropdownMenu.CheckboxItem>
              {/each}
            </DropdownMenu.Content>
          </DropdownMenu.Root>
        {/if}
        {#if hasActiveFilters}
          <Button
            variant="ghost"
            onclick={resetFilters}
            class="h-8 px-2 lg:px-3"
          >
            Reset
            <RotateCcw class="ml-2 h-4 w-4" />
          </Button>
        {/if}
      </div>
    </div>
  {/if}

  {#if ready && allRowModel.rows.length < data.length}
    <p role="status" class="pb-3 text-sm text-muted-foreground">
      {formatNumber(allRowModel.rows.length)} of {formatNumber(data.length)}
      results
    </p>
  {/if}

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    class:reflow
    bind:this={tableContainer}
    onfocusin={revealCell}
    onfocusout={() => tableContainer.classList.remove("unpin")}
    use:fadeHiddenOverflow={(value) => {
      overflowing = value;
    }}
    tabindex={overflowing ? 0 : undefined}
    role="group"
    aria-labelledby={labelledBy}
    aria-label={labelledBy ? undefined : "Table"}
    class="data-table-container rounded-md border {persistentScrollbar
      ? 'overflow-x-scroll'
      : 'overflow-x-auto'} {className}"
  >
    <!-- Full width, but never narrower than its content: columns that can wrap give up width before the table scrolls. -->
    <Table.Root
      class="data-table-grid grid w-full min-w-min"
      aria-labelledby={labelledBy}
      style="grid-template-columns: {gridTemplateColumns}; --mobile-grid-template-columns: {mobileGridTemplateColumns}"
    >
      <Table.Header class="contents">
        {#each headerGroups as headerGroup (headerGroup.id)}
          <Table.Row class={stacked ? "stacked-name" : "contents"}>
            {#each headerGroup.headers as header (header.id)}
              <Table.Head
                class="{header.column.columnDef.meta?.wrapHeader
                  ? 'h-auto min-h-10 whitespace-normal py-1 leading-tight'
                  : 'whitespace-nowrap'} {header.column.columnDef.meta?.numeric
                  ? 'justify-end text-right'
                  : ''} {header.column.id === identifierColumnId
                  ? 'identifier-cell'
                  : ''}"
                data-sortable={reflow && complete && header.column.getCanSort()
                  ? ""
                  : undefined}
                data-compact={header.column.columnDef.meta?.phoneWidth
                  ? ""
                  : undefined}
                style={cellMinWidth(header.column)}
                aria-sort={displaySorting[0]?.id === header.column.id
                  ? displaySorting[0].desc
                    ? "descending"
                    : "ascending"
                  : undefined}
              >
                {#if !header.isPlaceholder}
                  {#if complete && header.column.getCanSort()}
                    <button
                      type="button"
                      class="flex w-full items-center gap-1 hover:text-foreground {header
                        .column.columnDef.meta?.numeric
                        ? 'justify-end text-right'
                        : ''}"
                      aria-label="Sort by {getColumnLabel(
                        header.column.id,
                      )}, {nextSortDescending(table, header.column.id)
                        ? 'descending'
                        : 'ascending'}"
                      onclick={() =>
                        toggleSingleColumnSorting(table, header.column.id)}
                    >
                      {#if renderHeader}
                        {@render renderHeader({ header })}
                      {:else}
                        <FlexRender
                          content={header.column.columnDef.header}
                          props={header.getContext()}
                        />
                      {/if}
                      {#if header.column.getIsSorted() === "asc"}
                        <ChevronUp class="h-4 w-4 shrink-0" />
                      {:else if header.column.getIsSorted() === "desc"}
                        <ChevronDown class="h-4 w-4 shrink-0" />
                      {:else}
                        <ChevronsUpDown class="h-4 w-4 shrink-0 opacity-50" />
                      {/if}
                    </button>
                  {:else if renderHeader}
                    {@render renderHeader({ header })}
                  {:else}
                    <FlexRender
                      content={header.column.columnDef.header}
                      props={header.getContext()}
                    />
                  {/if}
                {/if}
              </Table.Head>
            {/each}
          </Table.Row>
        {/each}
      </Table.Header>
      <Table.Body class="contents">
        {#if displayRows.length > 0}
          {#each displayRows as row, i (row.id)}
            <Table.Row
              class="{stacked ? 'stacked-name' : 'contents'} {zebraStripe &&
              i % 2 === 1
                ? '[&>td]:bg-muted/30'
                : ''}"
            >
              {#each row.getVisibleCells() as cell (cell.id)}
                {#snippet content()}
                  {#if renderCell}
                    {@render renderCell({ cell, row })}
                  {:else}
                    <FlexRender
                      content={cell.column.columnDef.cell}
                      props={cell.getContext()}
                    />
                  {/if}
                {/snippet}
                <Table.Cell
                  class="{cell.column.columnDef.meta?.wrap
                    ? 'whitespace-normal'
                    : 'whitespace-nowrap'} {cell.column.columnDef.meta?.numeric
                    ? 'justify-end text-right tabular-nums'
                    : ''} {cell.column.id === identifierColumnId
                    ? 'identifier-cell'
                    : ''}"
                  data-field={reflow ? cell.column.id : undefined}
                  data-compact={cell.column.columnDef.meta?.phoneWidth
                    ? ""
                    : undefined}
                  style={cellMinWidth(cell.column)}
                >
                  {#if reflow && cell.column.id !== identifierColumnId && cell.column.id !== "map" && cell.column.id !== "type"}
                    <span class="field-label" aria-hidden="true">
                      {getColumnLabel(cell.column.id)}
                    </span>
                  {/if}
                  {#if cell.column.columnDef.meta?.wrap}
                    <div class="min-w-0 whitespace-normal wrap-break-word">
                      {@render content()}
                    </div>
                  {:else}
                    {@render content()}
                  {/if}
                </Table.Cell>
              {/each}
            </Table.Row>
          {/each}
          {#if ready && displayRows.length < targetTableHeight && displayRows.length < data.length}
            {#each Array.from({ length: targetTableHeight - displayRows.length }, (_, i) => i) as i (i)}
              <Table.Row
                class="{stacked
                  ? 'stacked-name'
                  : 'contents'} pointer-events-none"
              >
                {#each table.getVisibleLeafColumns() as col (col.id)}
                  <Table.Cell>&nbsp;</Table.Cell>
                {/each}
              </Table.Row>
            {/each}
          {/if}
        {:else}
          <Table.Row class={stacked ? "stacked-name" : "contents"}>
            <Table.Cell style="grid-column: 1 / -1" class="text-center">
              No results.
            </Table.Cell>
          </Table.Row>
          {#if ready && targetTableHeight > 1}
            {#each Array.from({ length: targetTableHeight - 1 }, (_, i) => i) as i (i)}
              <Table.Row
                class="{stacked
                  ? 'stacked-name'
                  : 'contents'} pointer-events-none"
              >
                {#each table.getVisibleLeafColumns() as col (col.id)}
                  <Table.Cell>&nbsp;</Table.Cell>
                {/each}
              </Table.Row>
            {/each}
          {/if}
        {/if}
      </Table.Body>
    </Table.Root>
  </div>

  {#if showPagination && (crawlable ? crawlable.total > pageSize : isHydrated && (!complete || data.length > pageSize))}
    <!-- Keep the controls' existing 16px gap and 36px height. -->
    <div class="h-13 pt-4">
      {#if (ready || (crawlable && defaultPagination)) && pageCount > 1}
        <Pagination.Root
          count={paginationCount}
          perPage={pagination.pageSize}
          bind:page={() => displayPage, changePage}
        >
          {#snippet children({ pages })}
            <!-- The full row needs 324px, which the list's column only has
                 from a 388px screen. Narrower, 28px controls make it 238px,
                 which fits the 256px column of a 320px screen. -->
            <Pagination.Content
              class="max-[24.25rem]:gap-0.5 max-[24.25rem]:*:*:size-7 max-[24.25rem]:*:*:px-0"
            >
              <Pagination.Item>
                <Pagination.PrevButton
                  href={crawlable && defaultPagination
                    ? listPageUrl(
                        crawlable.basePath,
                        Math.max(1, displayPage - 1),
                      )
                    : undefined}
                  enhanced={ready}
                />
              </Pagination.Item>
              {#each pages as page (page.key)}
                {#if page.type === "ellipsis"}
                  <Pagination.Item>
                    <Pagination.Ellipsis />
                  </Pagination.Item>
                {:else}
                  <Pagination.Item>
                    <Pagination.Link
                      {page}
                      href={crawlable && defaultPagination
                        ? listPageUrl(crawlable.basePath, page.value)
                        : undefined}
                      enhanced={ready}
                      isActive={displayPage === page.value}
                    />
                  </Pagination.Item>
                {/if}
              {/each}
              <Pagination.Item>
                <Pagination.NextButton
                  href={crawlable && defaultPagination
                    ? listPageUrl(crawlable.basePath, displayPage + 1)
                    : undefined}
                  enhanced={ready}
                />
              </Pagination.Item>
            </Pagination.Content>
          {/snippet}
        </Pagination.Root>
      {/if}
    </div>
  {/if}
</div>

<style>
  /* Before the scripts run, the cover shows only when the URL or saved
     choices are about to replace the prerendered rows (see app.html). */
  .loading-overlay.prehydration {
    display: none;
  }
  :global(html.table-state-pending) .loading-overlay.prehydration {
    display: flex;
  }
  .reference-table :global(:is(button, a, input):focus-visible),
  .data-table-container:focus-visible {
    outline: 2px solid var(--focus-visible);
    outline-offset: 2px;
  }

  /* The button primitive transitions every property. Keep the table outline
     at full contrast from the first focused frame, including on paging links. */
  .reference-table
    :global([data-slot="pagination"] :is(button, a):focus-visible) {
    transition-property: background-color, color;
    box-shadow: none;
  }

  .data-table-container:focus-visible {
    outline-offset: -2px;
  }

  .data-table-container {
    scroll-margin-top: 6rem;
    /* Keep boundary scrolling inside the table so the page does not shift sideways. */
    overscroll-behavior-x: none;
  }

  .data-table-container :global([data-slot="table-head"]),
  .data-table-container :global([data-slot="table-cell"]) {
    min-width: var(--cell-min, auto);
  }

  .data-table-container :global(.stacked-name) {
    display: contents;
  }

  @media (max-width: 639px) {
    /* Each row shares the parent tracks. Keep real cells and sort buttons in
       document order even before hydration and while resizing. */
    .data-table-container :global(.stacked-name) {
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      grid-auto-flow: dense;
    }
    .data-table-container :global(.stacked-name > :nth-child(-n + 2)) {
      grid-column: 1;
      padding-inline: 0.5rem;
    }
    .data-table-container :global(.stacked-name > :nth-child(n + 3)) {
      grid-row: span 2;
      height: auto;
    }
    .data-table-container :global(.stacked-name > td:first-child) {
      padding-bottom: 0;
    }
    .data-table-container:not(.reflow) :global(.identifier-cell) {
      padding-inline: 0.5rem;
    }
    .data-table-container :global([data-compact]) {
      padding-inline: 0.5rem;
      white-space: normal;
      overflow-wrap: anywhere;
      height: auto;
      min-height: 2.5rem;
    }
    .data-table-container {
      /* Lets the name column size itself against the visible table width. */
      container-type: inline-size;
      --sticky-tint: transparent;
    }

    .data-table-container :global(.data-table-grid) {
      grid-template-columns: var(--mobile-grid-template-columns) !important;
    }

    /* The sticky name cell is opaque, so it repaints the container's tint and the row's stripe. */
    .data-table-container:global(.bg-muted\/30) {
      --sticky-tint: color-mix(in oklab, var(--muted) 30%, transparent);
    }

    .data-table-container :global(tr) {
      --sticky-stripe: transparent;
    }

    .zebra-stripe .data-table-container :global(tr:nth-child(even)) {
      --sticky-stripe: color-mix(in oklab, var(--muted) 30%, transparent);
    }

    .data-table-container:not(.reflow):not(:global(.unpin))
      :global(.stacked-name > :nth-child(2)),
    .data-table-container:not(.reflow):not(:global(.unpin))
      :global(.identifier-cell) {
      position: sticky;
      left: 0;
      z-index: 1;
      min-width: 0;
      white-space: normal;
      /* break-word, unlike anywhere, keeps flex children at least one word wide. */
      overflow-wrap: break-word;
      background-color: var(--background);
      background-image:
        linear-gradient(var(--sticky-stripe), var(--sticky-stripe)),
        linear-gradient(var(--sticky-tint), var(--sticky-tint));
      box-shadow: 1px 0 var(--border);
    }

    .data-table-container :global(.identifier-cell .whitespace-nowrap) {
      white-space: normal;
    }
  }
  /* The same cells stay in reading order. Group fields by source only when
     the table's own available width is too small for comparison columns. */
  .field-label {
    display: none;
  }
  .data-table-container.reflow {
    container: relation / inline-size;
  }
  @container relation (width < 55rem) {
    .reflow :global(.data-table-grid) {
      display: block;
      min-width: 0;
    }
    .reflow :global(thead tr) {
      display: flex;
      flex-wrap: wrap;
      padding-inline: 0.5rem;
    }
    .reflow :global(th[data-sortable]) {
      position: static;
      min-width: 0;
      padding-inline: 0.5rem;
      box-shadow: none;
    }
    .reflow :global(th:not([data-sortable])) {
      position: absolute;
      width: 1px;
      height: 1px;
      min-width: 0;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .reflow :global(tbody tr) {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 0.375rem;
      padding: 0.875rem;
    }
    .reflow :global(tbody tr.pointer-events-none) {
      display: none;
    }
    .reflow :global(tbody tr:nth-child(even)) {
      background: color-mix(in oklab, var(--muted) 30%, transparent);
    }
    .reflow :global(tbody tr td[data-field]) {
      position: static;
      min-width: 0;
      grid-column: 1 / -1;
      padding: 0;
      white-space: normal;
      overflow-wrap: anywhere;
      box-shadow: none;
      background: transparent;
    }
    .reflow :global(td .whitespace-nowrap) {
      white-space: normal;
    }
    .reflow :global(tbody tr td[data-field="type"]) {
      grid-column: 1;
      grid-row: 1;
    }
    .reflow :global(tbody tr td.identifier-cell[data-field]) {
      grid-column: 1 / 3;
      grid-row: 1;
    }
    .reflow :global(tbody tr td[data-field="type"] + td.identifier-cell) {
      grid-column: 2;
    }
    .reflow :global(tbody tr td[data-field="map"]) {
      grid-column: 3;
      grid-row: 1;
    }
    .reflow :global(td[data-field="map"] a) {
      min-height: 2.5rem;
    }
    .reflow :global(td):has(.field-label) {
      justify-content: space-between;
      gap: 0.75rem;
      text-align: right;
    }
    .reflow .field-label {
      display: block;
      flex-shrink: 0;
      color: var(--muted-foreground);
    }
  }
</style>
