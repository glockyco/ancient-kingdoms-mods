<script lang="ts">
  import { formatNumber } from "#lib/utils/format.ts";
  import Plus from "@lucide/svelte/icons/plus";
  import Minus from "@lucide/svelte/icons/minus";
  import { tick } from "svelte";
  import { browser } from "$app/env";
  import {
    MapSidebar,
    SIDEBAR_WIDTH_EXPANDED,
    SIDEBAR_WIDTH_COLLAPSED,
  } from "#lib/components/map/sidebar/index.ts";

  // Popup width (w-80 = 320px) + right margin (right-4 = 16px)
  const POPUP_WIDTH = 336;
  import MapTooltip from "#lib/components/map/MapTooltip.svelte";
  import PopupCard from "#lib/components/map/PopupCard.svelte";
  import RetryDetails from "#lib/components/map/RetryDetails.svelte";
  import EntityPopup from "#lib/components/map/EntityPopup.svelte";
  import ZonePopup from "#lib/components/map/ZonePopup.svelte";
  import ItemPopup from "#lib/components/map/ItemPopup.svelte";
  import QuestPopup from "#lib/components/map/QuestPopup.svelte";
  import MapSearch from "#lib/components/map/MapSearch.svelte";
  import MapMarkerIcon from "#lib/components/map/MapMarkerIcon.svelte";
  import * as Drawer from "#lib/components/ui/drawer/index.ts";
  import type { PageData } from "./$types";
  import {
    createLayers,
    createFilteredData,
    type IconAtlasData,
  } from "#lib/map/layers.ts";
  import { createIconAtlas } from "#lib/map/icons.ts";
  import {
    computeSelectionData,
    computeSelectionFromGroups,
    computePatrolPathData,
    computeRelatedEntities,
    computeRelationArcs,
    createEntityIndex,
    EMPTY_SELECTION,
    EMPTY_RELATION_ARCS,
  } from "#lib/map/selection.ts";
  import { createZoneFocusedData } from "#lib/map/zone-filter.ts";
  import { INITIAL_VIEW_STATE } from "#lib/map/config.ts";
  import {
    flyTo,
    flyToBounds,
    boundsFromPositions,
    boundsFromPolygon,
    type Bounds,
  } from "#lib/map/flyto.ts";
  import {
    boundsFromOverrideGroups,
    createInitialViewState,
  } from "#lib/map/initial-view.ts";
  import { MAP_EVENT_RECOGNIZER_OPTIONS } from "#lib/map/interaction.ts";
  import {
    markersInViewport,
    VIEWPORT_MARKER_LIMIT,
  } from "#lib/map/viewport-markers.ts";
  import {
    parseUrlState,
    urlStateToLayerVisibility,
    urlManager,
    getDefaultLevelFilter,
    getDefaultLayerVisibility,
    type UrlStateParams,
  } from "#lib/map/url-state.ts";
  import { readStoredSidebarCollapsed } from "#lib/map/sidebar-state.ts";
  import { getNormalizedUrlSearch } from "#lib/utils/url.ts";
  import type {
    LayerVisibility,
    LevelFilter,
    AnyMapEntity,
    ParentZoneBoundary,
    GatheringMapEntity,
    MonsterMapEntity,
  } from "#lib/types/map.ts";
  import type { MapSearchResult } from "#lib/queries/map-search.ts";
  import {
    resolvePhysicalSelection,
    resolveVirtualSelection,
    type ResolvedSelection,
    type OverrideGroup,
    type HighlightCategory,
  } from "#lib/map/resolve-selection.ts";
  import { preloadDb } from "#lib/db.ts";
  import Seo from "#lib/components/Seo.svelte";

  // Prerendered data from server
  let { data }: { data: PageData } = $props();

  // deck.gl instance and modules (not reactive - managed imperatively)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let deckInstance: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let deckModules: any = null;

  // Loading state (data is prerendered, only deck.gl needs loading)
  let isLoading = $state(true);
  let loadError = $state<string | null>(null);

  // Entity data from prerendered props (reactive to data prop changes)
  let entityData = $derived(data.entityData);
  let filteredData = $derived(createFilteredData(data.entityData));
  let entityIndex = $derived(createEntityIndex(data.entityData));
  let iconAtlas = $state<IconAtlasData | null>(null);

  // Zone focus state
  let zoneList = $derived(data.zoneList);
  let focusedZoneId = $state<string | null>(null);

  // Sidebar collapse affects the map container width, so read persisted state
  // before Deck measures the container.
  let sidebarCollapsed = $state(
    browser ? readStoredSidebarCollapsed(localStorage) : false,
  );

  const sidebarWidth = $derived(
    sidebarCollapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_EXPANDED,
  );

  // Track if we're on desktop (md breakpoint) for tooltip offset
  let isDesktop = $state(false);
  $effect(() => {
    if (!browser) return;
    const mediaQuery = window.matchMedia("(min-width: 768px)");
    isDesktop = mediaQuery.matches;
    const handler = (e: MediaQueryListEvent) => (isDesktop = e.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  });

  // Hover state (for tooltip display)
  let hoveredEntity = $state<AnyMapEntity | null>(null);
  let hoverX = $state(0);
  let hoverY = $state(0);
  let isHoveringDestination = $state(false);

  // Hover preview state (for popup link highlights - ephemeral, not URL-persisted)
  let hoverEntityId = $state<string | null>(null);
  let hoverEntityCategory = $state<
    "monster" | "npc" | "altar" | "zone" | "chest" | "house" | "resource" | null
  >(null);
  // Overrides use physical source ids instead of normal selection ids
  // (altar-only monsters, exact fishing spot variants, etc.).
  let hoverOverrideIds = $state<string[] | null>(null);
  let hoverOverrideCategory = $state<HighlightCategory | null>(null);

  // Selected entity (for popup display)
  let selectedEntity = $state<AnyMapEntity | null>(null);
  let discoveryArea = $state<[number, number][] | null>(null);

  // Selected zone (for zone popup display)
  let selectedZone = $state<ParentZoneBoundary | null>(null);

  // Selection state for highlighting (synced with URL)
  let selectedEntityId = $state<string | null>(null);
  let selectedEntityType = $state<string | null>(null);

  type Lookup = { type: "item" | "quest"; id: string; failed: boolean };
  let itemModel = $state.raw<ResolvedSelection["itemModel"]>();
  let lookup = $state.raw<Lookup | null>(null);

  // For virtual entities (items, quests): physical entities to highlight (multiple categories)
  let highlightOverrideGroups = $state<OverrideGroup[] | null>(null);

  // Track if there's an active selection (for showing reopen button on mobile)
  let hasSelection = $derived(
    selectedZone !== null ||
      selectedEntity !== null ||
      selectedEntityType === "item" ||
      selectedEntityType === "quest",
  );

  // Mobile drawer state (separate from selection so drawer can be dismissed without clearing selection)
  let mobileDrawerOpen = $state(false);
  let expanded = $state(false);
  let drawer = $state<HTMLDivElement | null>(null);
  let followSelection = $state(false);

  // Right padding for flyToBounds (popup width when popup is open, on desktop only)
  let flyToRightPadding = $derived(hasSelection && isDesktop ? POPUP_WIDTH : 0);

  /**
   * Build URL state params from current state.
   * Helper to avoid repetition in URL update calls.
   */
  function buildUrlParams(
    entityId: string | null,
    entityType: string | null,
    zoneId: string | null,
  ): UrlStateParams {
    return {
      viewState: currentViewState,
      layers: layerVisibility,
      levelFilter,
      levelRanges: entityData?.levelRanges,
      entityId,
      entityType,
      focusedZoneId,
      selectedZoneId: zoneId,
    };
  }

  /**
   * Apply a resolved selection to state variables.
   * This is the single point where all selection state is updated.
   */
  function applySelection(resolved: ResolvedSelection, skipUrlUpdate = false) {
    lookup = null;
    expanded = false;
    followSelection = !!resolved.popup && !skipUrlUpdate;
    itemModel = undefined;
    if (!resolved.popup) mobileDrawerOpen = false;
    // Clear all state first
    selectedEntity = null;
    selectedZone = null;
    selectedEntityId = null;
    selectedEntityType = null;
    highlightOverrideGroups = null;
    discoveryArea = null;
    // Clear hover state (link was clicked, no longer hovering)
    hoverEntityId = null;
    hoverEntityCategory = null;
    hoverOverrideIds = null;
    hoverOverrideCategory = null;

    // Track what selection we're applying (for URL update)
    let newEntityId: string | null = null;
    let newEntityType: string | null = null;
    let newZoneId: string | null = null;

    // Set popup state based on popup type
    if (resolved.popup) {
      switch (resolved.popup.type) {
        case "entity": {
          selectedEntity = resolved.popup.entity;
          // Extract entity ID/type for URL state (works even without highlight)
          const entity = resolved.popup.entity;
          newEntityId = getSelectionId(entity);
          // Normalize monster subtypes to "monster" for URL
          newEntityType =
            entity.type === "fabled" ||
            entity.type === "boss" ||
            entity.type === "elite" ||
            entity.type === "hunt"
              ? "monster"
              : entity.type;
          // Set selectedEntityId/Type directly (not just from highlight)
          // This preserves URL state for entities in excluded zones with no position
          selectedEntityId = newEntityId;
          selectedEntityType = newEntityType;
          break;
        }
        case "zone":
          selectedZone = resolved.popup.zone;
          newZoneId = resolved.popup.zone.zoneId;
          break;
        case "item":
        case "quest":
        case "monster":
          // Virtual entities - set ID/type for URL state
          selectedEntityId = resolved.popup.id;
          selectedEntityType = resolved.popup.type;
          newEntityId = resolved.popup.id;
          newEntityType = resolved.popup.type;
          break;
      }
      // Open mobile drawer when a new selection is made
      if (!isDesktop) {
        mobileDrawerOpen = true;
      }
    }

    // Set highlight state (for map highlighting, separate from URL state)
    if (resolved.highlight) {
      selectedEntityId = resolved.highlight.entityId;
      selectedEntityType = resolved.highlight.entityType;

      if (resolved.highlight.overrideGroups) {
        // Virtual entity or altar-only monster - use override groups for highlighting
        highlightOverrideGroups = resolved.highlight.overrideGroups;
      }
    }

    // Update URL with new selection (unless restoring from popstate)
    if (!skipUrlUpdate) {
      urlManager.pushSelection(
        buildUrlParams(newEntityId, newEntityType, newZoneId),
      );
    }
  }

  // Search state
  let searchOpen = $state(false);
  let mapSearch = $state<ReturnType<typeof MapSearch>>();

  // Map state (initialized in onMount from URL or defaults)
  let layerVisibility = $state<LayerVisibility>(getDefaultLayerVisibility());

  let levelFilter = $state<LevelFilter>(getDefaultLevelFilter());

  let currentViewState = $state({
    x: INITIAL_VIEW_STATE.target[0],
    y: INITIAL_VIEW_STATE.target[1],
    zoom: INITIAL_VIEW_STATE.zoom,
  });
  let mapWidth = $state(0);
  let mapHeight = $state(0);
  let markerListOpen = $state(false);
  let markerPage = $state(0);
  let markerList = $state<HTMLUListElement>();
  async function changeMarkerPage(delta: number) {
    markerPage = viewportMarkers.offset / VIEWPORT_MARKER_LIMIT + delta;
    await tick();
    markerList?.querySelector("button")?.focus();
  }
  let viewportMarkers = $derived(
    markerListOpen
      ? markersInViewport(
          filteredData,
          layerVisibility,
          levelFilter,
          focusedZoneId,
          {
            ...currentViewState,
            width: mapWidth,
            height: mapHeight,
          },
          markerPage,
        )
      : { markers: [], total: 0, offset: 0 },
  );

  // Batch view state updates using requestAnimationFrame to reduce reactivity overhead
  let pendingViewState: { x: number; y: number; zoom: number } | null = null;
  let rafId: number | null = null;

  function batchedUpdateViewState(x: number, y: number, zoom: number) {
    pendingViewState = { x, y, zoom };
    if (rafId === null) {
      rafId = requestAnimationFrame(() => {
        if (pendingViewState) {
          currentViewState = pendingViewState;
          // Sync URL with debounce (replaceState, no history)
          urlManager.syncViewState(
            buildUrlParams(
              selectedEntityId,
              selectedEntityType,
              selectedZone?.zoneId ?? null,
            ),
          );
          pendingViewState = null;
        }
        rafId = null;
      });
    }
  }

  // Derived: selected portal ID for arc highlighting
  let selectedPortalId = $derived(
    selectedEntity?.type === "portal" ? selectedEntity.id : null,
  );

  // Derived: pre-computed selection data for highlighting (O(1) lookup via index)
  // This is only recomputed when selection changes, not on every visibility toggle
  // For virtual entities (items, quests), use highlightOverrideGroups instead of normal lookup
  let selectionData = $derived(
    highlightOverrideGroups
      ? computeSelectionFromGroups(entityIndex, highlightOverrideGroups)
      : computeSelectionData(entityIndex, selectedEntityType, selectedEntityId),
  );

  // Whether the selection has anything on the map to focus on. This is the
  // one gate for every popup's focus button.
  let hasHighlightPositions = $derived(
    selectionData.some((e) => e.position !== null) || discoveryArea !== null,
  );

  // Derived: pre-computed patrol path data for patrolling monsters
  // Only recomputed when selectionData changes
  let patrolPathData = $derived(computePatrolPathData(selectionData));

  // Derived: pre-computed related entities (blockers for summon spawns)
  // These get a different highlight color (orange instead of white)
  // Uses pre-built index for O(1) lookup
  // Skip for virtual entities (items/quests) - they aggregate multiple monsters
  // and showing blocker relations doesn't make sense
  let relatedEntities = $derived(
    highlightOverrideGroups
      ? EMPTY_SELECTION
      : computeRelatedEntities(selectionData, entityIndex),
  );

  // Derived: pre-computed relation arcs (from summon spawns to their blockers)
  let relationArcData = $derived(
    computeRelationArcs(selectionData, relatedEntities),
  );

  // Derived: hover preview data for popup link highlights
  let hoverSelectionData = $derived.by(() => {
    if (hoverOverrideIds && hoverOverrideCategory && entityIndex) {
      return computeSelectionFromGroups(entityIndex, [
        { ids: hoverOverrideIds, category: hoverOverrideCategory },
      ]);
    }
    // Normal case
    if (
      hoverEntityId &&
      hoverEntityCategory &&
      hoverEntityCategory !== "zone" &&
      entityIndex
    ) {
      return computeSelectionData(
        entityIndex,
        hoverEntityCategory,
        hoverEntityId,
      );
    }
    return EMPTY_SELECTION;
  });

  // Derived: hover zone for zone link highlights
  let hoverZone = $derived.by(() => {
    if (!hoverEntityId || hoverEntityCategory !== "zone" || !entityData) {
      return null;
    }

    return (
      entityData.parentZones.find((z) => z.zoneId === hoverEntityId) ?? null
    );
  });

  // Derived: combined data for layer rendering (stable array references)
  let zoneFocusedData = $derived(
    entityData && filteredData ? createZoneFocusedData(filteredData) : null,
  );

  function handleVisibilityChange(newVisibility: LayerVisibility) {
    layerVisibility = newVisibility;
    // Sync URL immediately (replaceState, no history)
    urlManager.syncPreferences(
      buildUrlParams(
        selectedEntityId,
        selectedEntityType,
        selectedZone?.zoneId ?? null,
      ),
    );
  }

  function handleLevelFilterChange(newFilter: LevelFilter) {
    levelFilter = newFilter;
    // Sync URL immediately (replaceState, no history)
    urlManager.syncPreferences(
      buildUrlParams(
        selectedEntityId,
        selectedEntityType,
        selectedZone?.zoneId ?? null,
      ),
    );
  }

  function handleZoneFocusChange(zoneId: string | null) {
    focusedZoneId = zoneId;
    // Sync URL immediately (replaceState, no history)
    urlManager.syncPreferences(
      buildUrlParams(
        selectedEntityId,
        selectedEntityType,
        selectedZone?.zoneId ?? null,
      ),
    );
  }

  function updateLayers() {
    if (!deckInstance || !zoneFocusedData || !deckModules) return;

    const layers = createLayers({
      filtered: zoneFocusedData,
      visibility: layerVisibility,
      modules: deckModules,
      callbacks: {
        onHover: handleHover,
        onClick: handleClick,
        onDiscoveryClick: handleFocusDiscovery,
      },
      levelFilter,
      selectedPortalId,
      focusedZoneId,
      selectionData,
      patrolPathData,
      relatedEntities,
      relationArcData,
      selectedEntity,
      selectedZone,
      hoverSelectionData,
      hoverZone,
      iconAtlas: iconAtlas ?? undefined,
      discoveryArea,
    });

    deckInstance.setProps({ layers });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function handleHover(info: any) {
    if (info.object) {
      hoveredEntity = info.object as AnyMapEntity;
      hoverX = info.x;
      hoverY = info.y;
      isHoveringDestination = info.layer?.id === "portal-destinations";
    } else {
      hoveredEntity = null;
      isHoveringDestination = false;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function handleClick(info: any) {
    if (!entityData) return;

    // Check if clicking on a parent zone polygon
    if (info.layer?.id === "parent-zones" && info.object) {
      const zone = info.object as ParentZoneBoundary;
      applySelection({
        popup: { type: "zone", zone },
        highlight: null,
      });
      return;
    }

    if (info.object) {
      selectMapMarker(info.object as AnyMapEntity);
    } else {
      // Click on empty space clears selection
      applySelection({ popup: null, highlight: null });
    }
  }
  function selectMapMarker(entity: AnyMapEntity) {
    const resolved = resolvePhysicalSelection(
      entity.type,
      getSelectionId(entity),
      entityData,
    );
    if (resolved.popup?.type === "entity") resolved.popup.entity = entity;
    applySelection(resolved);
  }

  function handleDiscoveryAreaChange(area: [number, number][] | null) {
    discoveryArea = area;
  }

  function handleFocusDiscovery() {
    if (!discoveryArea) return;
    handleFocusBounds(boundsFromPolygon(discoveryArea));
  }

  /**
   * Get the ID to use for selection highlighting.
   * For monsters: use monsterId (groups all spawns)
   * For fishing spots: use selectionGroupId (groups variants of the same type)
   * For others: use entity id
   */
  function getSelectionId(entity: AnyMapEntity): string {
    if (
      entity.type === "monster" ||
      entity.type === "fabled" ||
      entity.type === "boss" ||
      entity.type === "elite" ||
      entity.type === "hunt"
    ) {
      return (entity as MonsterMapEntity).monsterId;
    }
    if (entity.type.startsWith("gathering_")) {
      return (entity as GatheringMapEntity).selectionGroupId;
    }
    return entity.id;
  }

  function handleClosePopup() {
    applySelection({ popup: null, highlight: null });
  }

  function handleCloseZonePopup() {
    applySelection({ popup: null, highlight: null });
  }

  /**
   * Fly to bounds. On phones the details sheet covers most of the map, so it
   * closes first and the target lands in view. The Show details button
   * reopens it.
   */
  function handleFocusBounds(bounds: Bounds) {
    if (!deckInstance) return;
    if (!isDesktop) mobileDrawerOpen = false;
    flyToBounds(deckInstance, bounds, { rightPadding: flyToRightPadding });
  }

  function highlightedBounds() {
    const positions = [
      ...selectionData
        .map((e) => e.position)
        .filter((p): p is [number, number] => p !== null),
      ...(discoveryArea ?? []),
    ];
    return boundsFromPositions(positions);
  }

  function handleFocusHighlighted() {
    const bounds = highlightedBounds();
    if (bounds) handleFocusBounds(bounds);
  }

  // Fit only while the compact sheet owns the camera. Measuring its settled
  // layout also accounts for late details, text wrapping and rotation.
  $effect(() => {
    if (
      isLoading ||
      isDesktop ||
      !mobileDrawerOpen ||
      !drawer ||
      expanded ||
      !followSelection
    )
      return;
    const sheet = drawer;
    const bounds = selectedZone?.polygon
      ? boundsFromPolygon(selectedZone.polygon)
      : highlightedBounds();
    if (!bounds) return;
    const width = mapWidth;
    const height = mapHeight;
    const observer = new ResizeObserver(() => {
      if (!deckInstance || !width || !height || !followSelection) return;
      const view = flyToBounds(deckInstance, bounds, {
        bottomPadding: sheet.offsetHeight,
        duration: 0,
      });
      if (view) {
        currentViewState = view;
        urlManager.syncViewState(
          buildUrlParams(
            selectedEntityId,
            selectedEntityType,
            selectedZone?.zoneId ?? null,
          ),
        );
      }
    });
    observer.observe(sheet);
    return () => observer.disconnect();
  });

  function handleSelectMonster(monsterId: string) {
    if (!entityData) return;
    const resolved = resolvePhysicalSelection("monster", monsterId, entityData);
    applySelection(resolved);
  }

  function handleSelectAltar(altarId: string) {
    if (!entityData) return;
    const resolved = resolvePhysicalSelection("altar", altarId, entityData);
    applySelection(resolved);
  }

  function handleSelectNpc(npcId: string) {
    if (!entityData) return;
    const resolved = resolvePhysicalSelection("npc", npcId, entityData);
    applySelection(resolved);
  }

  function handleSelectZone(zoneId: string) {
    if (!entityData) return;
    const resolved = resolvePhysicalSelection("zone", zoneId, entityData);
    applySelection(resolved);
  }

  // Claim the selection before awaiting the worker. A click, close or history
  // navigation replaces this request, even for the same entity.
  async function selectVirtual(
    type: Lookup["type"],
    id: string,
    restore = false,
  ) {
    applySelection({ popup: { type, id }, highlight: null }, restore);
    const request = { type, id, failed: false };
    lookup = request;
    try {
      const result = await resolveVirtualSelection(type, id);
      if (lookup !== request) return null;
      itemModel = result.itemModel;
      highlightOverrideGroups = result.highlight?.overrideGroups ?? null;
      lookup = null;
      return result;
    } catch {
      if (lookup === request) lookup = { ...request, failed: true };
      return null;
    }
  }

  function handleSelectItem(itemId: string) {
    void selectVirtual("item", itemId);
  }

  function handleSelectQuest(questId: string) {
    void selectVirtual("quest", questId);
  }

  function handleSelectChest(chestId: string) {
    if (!entityData) return;
    const resolved = resolvePhysicalSelection("chest", chestId, entityData);
    applySelection(resolved);
  }

  function handleSelectGathering(resourceId: string) {
    if (!entityData) return;
    const resolved = resolvePhysicalSelection(
      "resource",
      resourceId,
      entityData,
    );
    applySelection(resolved);
  }

  // Hover handlers (for popup link preview highlights)
  function handleHoverMonster(monsterId: string | null) {
    // Clear override state
    hoverOverrideIds = null;
    hoverOverrideCategory = null;

    if (!monsterId) {
      hoverEntityId = null;
      hoverEntityCategory = null;
      return;
    }

    // Check if this is an altar-only monster (no position, has altarIds)
    const monster = entityData?.monsters.find((m) => m.monsterId === monsterId);
    if (
      monster?.altarIds &&
      monster.altarIds.length > 0 &&
      monster.position === null
    ) {
      // Altar-only monster - highlight the altar(s) instead
      hoverOverrideIds = monster.altarIds;
      hoverOverrideCategory = "altar";
    }

    hoverEntityId = monsterId;
    hoverEntityCategory = "monster";
  }

  function handleHoverAltar(altarId: string | null) {
    hoverOverrideIds = null;
    hoverOverrideCategory = null;
    hoverEntityId = altarId;
    hoverEntityCategory = altarId ? "altar" : null;
  }

  function handleHoverNpc(npcId: string | null) {
    hoverOverrideIds = null;
    hoverOverrideCategory = null;
    hoverEntityId = npcId;
    hoverEntityCategory = npcId ? "npc" : null;
  }

  function handleHoverZone(zoneId: string | null) {
    hoverOverrideIds = null;
    hoverOverrideCategory = null;
    hoverEntityId = zoneId;
    hoverEntityCategory = zoneId ? "zone" : null;
  }

  function handleHoverChest(chestId: string | null) {
    hoverOverrideIds = null;
    hoverOverrideCategory = null;
    hoverEntityId = chestId;
    hoverEntityCategory = chestId ? "chest" : null;
  }

  function handleHoverGathering(resourceId: string | null) {
    hoverEntityId = resourceId;
    hoverEntityCategory = null;
    hoverOverrideIds = resourceId ? [resourceId] : null;
    hoverOverrideCategory = resourceId ? "resource" : null;
  }

  // Deck owns pointer and touch. Handle keys here so Shift+Equal, keypad
  // plus and the buttons all advance the same camera exactly once.
  function moveCamera(delta: number, dx = 0, dy = 0) {
    if (!deckInstance) return;
    const view = pendingViewState ?? currentViewState;
    const zoom = Math.max(
      INITIAL_VIEW_STATE.minZoom,
      Math.min(INITIAL_VIEW_STATE.maxZoom, view.zoom + delta),
    );
    if (zoom === view.zoom && !dx && !dy) return;
    followSelection = false;
    const step = 64 / 2 ** view.zoom;
    const x = view.x + dx * step;
    const y = view.y + dy * step;
    flyTo(deckInstance, x, y, view.zoom, { zoom, duration: 0 });
    batchedUpdateViewState(x, y, zoom);
  }

  // Keyboard handlers
  function handleKeydown(e: KeyboardEvent) {
    if (
      !e.defaultPrevented &&
      !e.altKey &&
      !e.metaKey &&
      !e.ctrlKey &&
      !searchOpen &&
      e.target instanceof HTMLCanvasElement &&
      e.target.matches(".map-container canvas")
    ) {
      switch (e.key) {
        case "+":
        case "=":
          moveCamera(1);
          break;
        case "-":
          moveCamera(-1);
          break;
        case "ArrowUp":
          moveCamera(0, 0, -1);
          break;
        case "ArrowDown":
          moveCamera(0, 0, 1);
          break;
        case "ArrowLeft":
          moveCamera(0, -1);
          break;
        case "ArrowRight":
          moveCamera(0, 1);
          break;
        case "Escape":
          break;
        default:
          return;
      }
      if (e.key !== "Escape") {
        e.preventDefault();
        return;
      }
    }
    if ((e.metaKey || e.ctrlKey) && e.key === "k") {
      e.preventDefault();
      mapSearch?.show();
    } else if (
      e.key === "Escape" &&
      !e.defaultPrevented &&
      !searchOpen &&
      !(e.target instanceof Element && e.target.closest('[role="dialog"]'))
    ) {
      if (selectedEntity || selectedEntityId || selectedZone) {
        applySelection({ popup: null, highlight: null });
      }
    }
  }

  function handleSearchSelect(result: MapSearchResult) {
    if (!entityData) return;

    // Handle virtual entities (items, quests) - use async resolver
    if (result.category === "item" || result.category === "quest") {
      void selectVirtual(result.category, result.id);
    } else {
      // Physical entities - use sync resolver
      // The resolver handles altar-only monsters, zones, and all other entity types
      const resolved = resolvePhysicalSelection(
        result.category,
        result.id,
        entityData,
      );
      applySelection(resolved);
    }

    // Fly to bounds if available
    // Use POPUP_WIDTH directly since we know a popup will open after applySelection
    // (flyToRightPadding derived value hasn't updated yet in this execution)
    if (result.bounds && deckInstance) {
      flyToBounds(deckInstance, result.bounds, {
        rightPadding: isDesktop ? POPUP_WIDTH : 0,
      });
    }
  }

  /**
   * Svelte action that initializes deck.gl when the container is mounted.
   * Uses action lifecycle for reliable init/cleanup across navigation.
   */
  function initDeckMap(container: HTMLDivElement) {
    if (!browser) return;

    function hasCamera() {
      const params = new URLSearchParams(getNormalizedUrlSearch());
      return params.has("x") || params.has("y") || params.has("z");
    }

    // Start database download immediately in background
    preloadDb();

    // Keep the overview zoom levels for offline use. The service worker no
    // longer warms them on install, because that charged every visitor for a
    // feature only map users reach.
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.ready.then((registration) => {
        registration.active?.postMessage({ type: "WARM_MAP_TILES" });
      });
    }

    let destroyed = false;
    async function initialize() {
      // Clean up any existing instance first
      if (deckInstance) {
        deckInstance.finalize();
        deckInstance = null;
      }

      isLoading = true;
      loadError = null;

      // Parse URL state fresh
      const urlState = parseUrlState();

      // Check if URL has explicit position params
      const hasPositionParams = hasCamera();

      // Initialize state from URL if present
      if (urlState) {
        if (urlState.layers) {
          layerVisibility = urlStateToLayerVisibility(urlState.layers);
        }
        if (urlState.levelFilter) {
          levelFilter = urlState.levelFilter;
        }
        if (urlState.zone) {
          focusedZoneId = urlState.zone;
        }
        // Only update view state if position was explicitly in URL
        // Otherwise flyToBounds will set it after computing entity bounds
        if (hasPositionParams) {
          currentViewState = {
            x: urlState.x,
            y: urlState.y,
            zoom: urlState.zoom,
          };
        }
      }

      try {
        // Load deck.gl only when the map initializes.
        if (!deckModules) {
          const [modules, atlas] = await Promise.all([
            import("#lib/map/deck-layers.ts"),
            createIconAtlas(),
          ]);

          deckModules = modules;
          iconAtlas = atlas;
        }

        // Set level filter to data-derived defaults if not specified in URL
        // (entity data is prerendered, no need to load)
        if (!urlState?.levelFilter) {
          levelFilter = getDefaultLevelFilter(entityData.levelRanges);
        }

        // Restore selection from URL state (after entity data is loaded)
        // Use passive mode to prevent URL updates during initialization
        urlManager.enterPassiveMode();
        let initialSelectionBounds: Bounds | null = null;
        if (urlState?.entity && urlState?.etype) {
          if (urlState.etype === "item" || urlState.etype === "quest") {
            const resolved = await selectVirtual(
              urlState.etype,
              urlState.entity,
              true,
            );
            if (destroyed) return;
            if (
              !hasPositionParams &&
              resolved?.highlight?.overrideGroups &&
              resolved.highlight.overrideGroups.length > 0
            ) {
              initialSelectionBounds = boundsFromOverrideGroups(
                entityIndex,
                resolved.highlight.overrideGroups,
              );
            }
          } else {
            // Physical entities (including altar-only monsters) use sync resolution
            const resolved = resolvePhysicalSelection(
              urlState.etype,
              urlState.entity,
              entityData,
            );
            applySelection(resolved, true); // skipUrlUpdate during init
          }
        } else if (urlState?.selectedZone) {
          // Restore zone popup from URL state
          const zone = entityData.parentZones.find(
            (z) => z.zoneId === urlState.selectedZone,
          );
          if (zone) {
            applySelection(
              { popup: { type: "zone", zone }, highlight: null },
              true, // skipUrlUpdate during init
            );
          }
        }

        followSelection = !hasPositionParams && hasSelection;
        // Sync URL manager's tracking to match initial state
        urlManager.setLastSelection(
          selectedEntityId,
          selectedEntityType,
          selectedZone?.zoneId ?? null,
        );

        // Create initial layers with zone-focused data
        const initialZoneFocusedData = createZoneFocusedData(filteredData!);
        const layers = createLayers({
          filtered: initialZoneFocusedData,
          visibility: layerVisibility,
          modules: deckModules,
          callbacks: {
            onHover: handleHover,
            onClick: handleClick,
          },
          levelFilter,
          selectedPortalId: null,
          focusedZoneId,
          selectionData,
          patrolPathData,
          relatedEntities: EMPTY_SELECTION,
          relationArcData: EMPTY_RELATION_ARCS,
          selectedEntity,
          selectedZone,
          hoverSelectionData: EMPTY_SELECTION,
          hoverZone: null,
          iconAtlas: iconAtlas ?? undefined,
        });

        // Determine initial view bounds based on URL state before creating Deck.
        // The constructor receives the fitted view so the first render starts
        // from measured container dimensions instead of a post-construction fly.
        let initialBounds: Bounds | null = initialSelectionBounds;

        if (!initialBounds && !hasPositionParams) {
          if (
            urlState?.entity &&
            urlState?.etype &&
            urlState.etype !== "item" &&
            urlState.etype !== "quest" &&
            entityIndex
          ) {
            const selection = computeSelectionData(
              entityIndex,
              urlState.etype,
              urlState.entity,
            );
            const positions = selection
              .filter((e) => e.position !== null)
              .map((e) => e.position!);
            initialBounds = boundsFromPositions(positions);
          } else if (urlState?.selectedZone) {
            const zone = entityData.parentZones.find(
              (z) => z.zoneId === urlState.selectedZone,
            );
            if (zone?.polygon) {
              initialBounds = boundsFromPolygon(zone.polygon);
            }
          }
        }

        const zonesWithPolygons = entityData.parentZones.filter(
          (z) => z.polygon !== null,
        );
        if (
          !initialBounds &&
          !hasPositionParams &&
          zonesWithPolygons.length > 0
        ) {
          initialBounds = zonesWithPolygons.reduce(
            (bounds, zone) => {
              for (const [x, y] of zone.polygon!) {
                bounds.minX = Math.min(bounds.minX, x);
                bounds.maxX = Math.max(bounds.maxX, x);
                bounds.minY = Math.min(bounds.minY, y);
                bounds.maxY = Math.max(bounds.maxY, y);
              }
              return bounds;
            },
            {
              minX: Infinity,
              maxX: -Infinity,
              minY: Infinity,
              maxY: -Infinity,
            },
          );
        }

        // Check media query directly since isDesktop state may not be set yet.
        const isDesktopNow = window.matchMedia("(min-width: 768px)").matches;
        const hasSelectionForPadding = !!(
          urlState?.entity || urlState?.selectedZone
        );
        const initialViewState = createInitialViewState({
          urlState,
          hasPositionParams,
          bounds: initialBounds,
          width: container.clientWidth,
          height: container.clientHeight,
          rightPadding:
            hasSelectionForPadding && isDesktopNow ? POPUP_WIDTH : 0,
        });
        currentViewState = {
          x: initialViewState.target[0],
          y: initialViewState.target[1],
          zoom: initialViewState.zoom,
        };

        let deckLoaded = false;
        let loadingFinished = false;
        function finishLoadingWhenCanvasSized() {
          if (!deckLoaded || loadingFinished) return;

          const canvas = container.querySelector("canvas");
          if (!canvas) return;

          const rect = canvas.getBoundingClientRect();
          if (
            rect.width <= 0 ||
            rect.height <= 0 ||
            canvas.width < Math.floor(rect.width) ||
            canvas.height < Math.floor(rect.height)
          ) {
            return;
          }

          loadingFinished = true;
          canvas.tabIndex = 0;
          canvas.setAttribute("role", "region");
          canvas.setAttribute("aria-label", "Interactive world map");
          canvas.setAttribute("aria-describedby", "map-keyboard-help");
          isLoading = false;
          urlManager.exitPassiveMode();
        }

        // Initialize deck.gl
        deckInstance = new deckModules.Deck({
          parent: container,
          views: new deckModules.OrthographicView({}),
          initialViewState,
          controller: { inertia: false, keyboard: false },
          eventRecognizerOptions: MAP_EVENT_RECOGNIZER_OPTIONS,
          layers,
          getCursor: ({ isHovering }: { isHovering: boolean }) =>
            isHovering ? "pointer" : "grab",
          onLoad: () => {
            deckLoaded = true;
            finishLoadingWhenCanvasSized();
          },
          onAfterRender: () => {
            finishLoadingWhenCanvasSized();
          },

          onViewStateChange: ({
            viewState,
          }: {
            viewState: import("@deck.gl/core").OrthographicViewState;
          }) => {
            const { target, zoom } = viewState;
            if (target && typeof zoom === "number") {
              batchedUpdateViewState(target[0], target[1], zoom);
            }
          },
        });
      } catch (err) {
        console.error("Failed to initialize map:", err);
        loadError = err instanceof Error ? err.message : "Failed to load map";
        isLoading = false;
        urlManager.exitPassiveMode();
      }
    }

    initialize();

    // Handle browser back/forward navigation
    async function handlePopState() {
      // Enter passive mode to prevent URL updates during restoration
      urlManager.enterPassiveMode();

      try {
        const urlState = parseUrlState();
        if (urlState) {
          // Restore view state
          currentViewState = {
            x: urlState.x,
            y: urlState.y,
            zoom: urlState.zoom,
          };

          // Restore layers
          if (urlState.layers) {
            layerVisibility = urlStateToLayerVisibility(urlState.layers);
          }

          // Restore level filter
          if (urlState.levelFilter) {
            levelFilter = urlState.levelFilter;
          }

          // Restore zone focus
          focusedZoneId = urlState.zone ?? null;

          if (urlState.entity && urlState.etype) {
            if (urlState.etype === "item" || urlState.etype === "quest") {
              void selectVirtual(urlState.etype, urlState.entity, true);
            } else {
              applySelection(
                resolvePhysicalSelection(
                  urlState.etype,
                  urlState.entity,
                  entityData,
                ),
                true,
              );
            }
          } else {
            const zone = entityData.parentZones.find(
              (z) => z.zoneId === urlState.selectedZone,
            );
            applySelection(
              { popup: zone ? { type: "zone", zone } : null, highlight: null },
              true,
            );
          }
        } else {
          applySelection({ popup: null, highlight: null }, true);
          focusedZoneId = null;
        }

        if (urlState && hasCamera()) {
          flyTo(deckInstance, urlState.x, urlState.y, urlState.zoom, {
            duration: 0,
          });
        } else {
          followSelection = hasSelection;
        }

        // Sync URL manager's tracking to match restored state
        urlManager.setLastSelection(
          selectedEntityId,
          selectedEntityType,
          selectedZone?.zoneId ?? null,
        );

        // Wait for state updates to propagate
        await tick();
      } finally {
        // Exit passive mode to allow URL updates again
        urlManager.exitPassiveMode();
      }
    }

    window.addEventListener("popstate", handlePopState);

    return {
      destroy() {
        destroyed = true;
        lookup = null;
        if (rafId !== null) cancelAnimationFrame(rafId);
        window.removeEventListener("popstate", handlePopState);
        if (deckInstance) {
          deckInstance.finalize();
          deckInstance = null;
        }
      },
    };
  }

  // Re-render layers when visibility, level filter, selection, or zone focus changes
  $effect(() => {
    void layerVisibility;
    void levelFilter;
    void selectedPortalId;
    void selectionData; // Pre-computed, only changes when selection changes
    void patrolPathData; // Pre-computed, only changes when selectionData changes
    void relatedEntities; // Pre-computed, only changes when selection changes
    void zoneFocusedData; // Pre-computed, only changes when focusedZoneId changes
    void selectedEntity; // The actual clicked entity (for primary highlight)
    void selectedZone; // The selected zone (for zone highlight)
    void hoverSelectionData; // Hover preview highlights
    void hoverZone; // Hover preview zone highlight
    updateLayers();
  });
</script>

{#snippet lookupStatus(request: Lookup, mode: "drawer" | "card")}
  <PopupCard
    title={request.type === "item" ? "Item" : "Quest"}
    onClose={handleClosePopup}
    {mode}
  >
    {#if request.failed}
      <RetryDetails
        message="Locations couldn’t load. Check your connection and try again."
        retry={() => {
          const follow = followSelection;
          void selectVirtual(request.type, request.id, true);
          followSelection = follow;
        }}
      />
    {:else}
      <p role="status">Loading locations…</p>
    {/if}
  </PopupCard>
{/snippet}

{#snippet zoomControls()}
  <div
    class="flex shrink-0 divide-x rounded-lg border bg-card text-card-foreground shadow-sm"
    role="group"
    aria-label="Map zoom"
    data-vaul-no-drag
  >
    {#each [1, -1] as delta (delta)}
      {@const label = delta === 1 ? "Zoom in" : "Zoom out"}
      <button
        type="button"
        class="inline-flex size-11 items-center justify-center rounded-md hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
        aria-label={label}
        title={label}
        disabled={delta === 1
          ? currentViewState.zoom >= INITIAL_VIEW_STATE.maxZoom
          : currentViewState.zoom <= INITIAL_VIEW_STATE.minZoom}
        onclick={() => moveCamera(delta)}
      >
        {#if delta === 1}<Plus aria-hidden="true" size={20} />{:else}<Minus
            aria-hidden="true"
            size={20}
          />{/if}
      </button>
    {/each}
  </div>
{/snippet}
<svelte:window onkeydown={handleKeydown} />

<Seo
  title="Ancient Kingdoms Map — Interactive World Map of Eratiath"
  description="Click any marker to see monster spawns, NPC services, gathering nodes, treasure chests, and altar locations across Eratiath, with respawn timers and drop tables."
  path="/map"
/>

<!-- 100vh on phones includes the space behind the browser toolbar, so the
     map would scroll and its bottom panel would slide under the floating
     buttons. dvh is the height the visitor actually sees. -->
<div
  class="dark relative h-dvh w-full overflow-hidden bg-background text-foreground"
>
  <h1 class="sr-only">Ancient Kingdoms Interactive Map</h1>
  <p id="map-keyboard-help" class="sr-only">
    Use arrow keys to pan and plus or minus to zoom. Open Markers in view to
    browse and select visible markers with the keyboard.
  </p>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    use:initDeckMap
    bind:clientWidth={mapWidth}
    bind:clientHeight={mapHeight}
    class="absolute inset-0 map-container"
    class:invisible={isLoading}
    style="--sidebar-width: {sidebarWidth}px"
    onpointerdown={() => (followSelection = false)}
    onwheel={() => (followSelection = false)}
    onmouseleave={() => (hoveredEntity = null)}
  ></div>

  {#if isLoading}
    <div
      class="absolute inset-0 flex items-center justify-center bg-background/80"
    >
      <div class="text-center">
        <div
          class="mx-auto h-8 w-8 animate-spin rounded-full border-b-2 border-primary"
        ></div>
        <p role="status" class="mt-2 text-muted-foreground">Loading map...</p>
      </div>
    </div>
  {/if}

  {#if loadError}
    <div
      class="absolute inset-0 flex items-center justify-center bg-background/80"
    >
      <div class="text-center">
        <p role="alert" class="text-destructive">Error: {loadError}</p>
        <p class="mt-2 text-sm text-muted-foreground">
          Please try refreshing the page.
        </p>
      </div>
    </div>
  {/if}

  {#if !isLoading && !loadError && entityData}
    {#if isDesktop || !mobileDrawerOpen}
      <div
        class="absolute top-4 right-4 z-20 md:right-auto md:left-[calc(var(--sidebar-width)+1rem)]"
        style="--sidebar-width: {sidebarWidth}px"
      >
        {@render zoomControls()}
      </div>
    {/if}
    <MapSidebar
      visibility={layerVisibility}
      onVisibilityChange={handleVisibilityChange}
      {levelFilter}
      onLevelFilterChange={handleLevelFilterChange}
      levelRanges={entityData.levelRanges}
      onSearchClick={() => mapSearch?.show()}
      zones={zoneList}
      {focusedZoneId}
      onZoneFocusChange={handleZoneFocusChange}
      bind:isCollapsed={sidebarCollapsed}
    />
    <!--
      On phones the search and controls buttons fill the bottom-left corner
      (1rem margin, 3rem buttons), so this list sits 0.5rem above them. On
      desktop it sits beside the sidebar.
    -->
    <details
      bind:open={markerListOpen}
      ontoggle={(event) => {
        if (!event.currentTarget.open) markerPage = 0;
      }}
      class="absolute bottom-[4.5rem] left-4 z-20 w-64 max-w-[calc(100vw-2rem)] rounded-lg border bg-card text-card-foreground shadow-lg md:bottom-4 md:left-[calc(var(--sidebar-width)+1rem)]"
      style="--sidebar-width: {sidebarWidth}px"
    >
      <summary
        class="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        Markers in view
      </summary>
      <div class="flex max-h-[calc(100dvh-8rem)] flex-col border-t p-2">
        <p class="px-1 pb-2 text-sm text-muted-foreground">
          {#if viewportMarkers.total > 0}
            {formatNumber(viewportMarkers.offset + 1)}–{formatNumber(
              viewportMarkers.offset + viewportMarkers.markers.length,
            )} of {formatNumber(viewportMarkers.total)} markers. Nearest to the view
            centre first.
          {:else}
            No markers in view for the enabled layers.
          {/if}
        </p>
        {#if viewportMarkers.total > VIEWPORT_MARKER_LIMIT}
          <div class="flex justify-between gap-2 pb-1 text-sm">
            <button
              type="button"
              class="min-h-10 rounded px-2 underline disabled:opacity-50"
              disabled={viewportMarkers.offset === 0}
              onclick={() => changeMarkerPage(-1)}
            >
              Previous
            </button>
            <button
              type="button"
              class="min-h-10 rounded px-2 underline disabled:opacity-50"
              disabled={viewportMarkers.offset +
                viewportMarkers.markers.length >=
                viewportMarkers.total}
              onclick={() => changeMarkerPage(1)}
            >
              Next
            </button>
          </div>
        {/if}
        <ul
          bind:this={markerList}
          aria-label="Markers in view"
          class="max-h-60 space-y-1 overflow-y-auto"
        >
          {#each viewportMarkers.markers as row (row.key)}
            <li>
              <button
                type="button"
                class="flex w-full items-center gap-2.5 rounded px-2 py-2 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                onclick={(event) => {
                  // Return focus to the disclosure before opening a modal
                  // so the drawer can restore it when dismissed.
                  event.currentTarget
                    .closest("details")
                    ?.querySelector("summary")
                    ?.focus();
                  markerListOpen = false;
                  selectMapMarker(row.entity);
                }}
              >
                <MapMarkerIcon marker={row.marker} />
                <span class="min-w-0">
                  <span class="block">{row.name}</span>
                  <span class="block text-muted-foreground">
                    {row.entity.zoneName}
                  </span>
                </span>
              </button>
            </li>
          {/each}
        </ul>
      </div>
    </details>

    {#if hoveredEntity && isDesktop}
      <MapTooltip
        entity={hoveredEntity}
        x={hoverX + sidebarWidth}
        y={hoverY}
        {isHoveringDestination}
      />
    {/if}

    <!-- Desktop: show popups as absolute-positioned cards -->
    {#if isDesktop}
      {#if lookup}
        {@render lookupStatus(lookup, "card")}
      {:else if selectedZone}
        <ZonePopup
          zone={selectedZone}
          onClose={handleCloseZonePopup}
          onFocusClick={handleFocusBounds}
          onSelectMonster={handleSelectMonster}
          onSelectAltar={handleSelectAltar}
          onSelectNpc={handleSelectNpc}
          onHoverMonster={handleHoverMonster}
          onHoverAltar={handleHoverAltar}
          onHoverNpc={handleHoverNpc}
        />
      {:else if selectedEntity}
        <EntityPopup
          entity={selectedEntity}
          onClose={handleClosePopup}
          onFocusClick={hasHighlightPositions
            ? handleFocusHighlighted
            : undefined}
          onSelectMonster={handleSelectMonster}
          onSelectNpc={handleSelectNpc}
          onSelectAltar={handleSelectAltar}
          onSelectItem={handleSelectItem}
          onSelectQuest={handleSelectQuest}
          onSelectZone={handleSelectZone}
          onHoverMonster={handleHoverMonster}
          onHoverNpc={handleHoverNpc}
          onHoverAltar={handleHoverAltar}
          onHoverZone={handleHoverZone}
        />
      {:else if selectedEntityType === "item" && selectedEntityId}
        <ItemPopup
          itemId={selectedEntityId}
          {itemModel}
          onClose={handleClosePopup}
          onFocusClick={hasHighlightPositions
            ? handleFocusHighlighted
            : undefined}
          onSelectMonster={handleSelectMonster}
          onHoverMonster={handleHoverMonster}
          onSelectAltar={handleSelectAltar}
          onHoverAltar={handleHoverAltar}
          onSelectNpc={handleSelectNpc}
          onHoverNpc={handleHoverNpc}
          onSelectChest={handleSelectChest}
          onHoverChest={handleHoverChest}
          onSelectGathering={handleSelectGathering}
          onHoverGathering={handleHoverGathering}
          onSelectZone={handleSelectZone}
          onHoverZone={handleHoverZone}
          onSelectQuest={handleSelectQuest}
          onSelectItem={handleSelectItem}
        />
      {:else if selectedEntityType === "quest" && selectedEntityId}
        <QuestPopup
          questId={selectedEntityId}
          onClose={handleClosePopup}
          onFocusClick={hasHighlightPositions
            ? handleFocusHighlighted
            : undefined}
          onSelectNpc={handleSelectNpc}
          onSelectMonster={handleSelectMonster}
          onSelectItem={handleSelectItem}
          onHoverNpc={handleHoverNpc}
          onHoverMonster={handleHoverMonster}
          onDiscoveryAreaChange={handleDiscoveryAreaChange}
          onSelectDiscovery={handleFocusDiscovery}
        />
      {/if}
    {:else}
      <!-- Mobile: show popups in a bottom drawer -->
      <Drawer.Root bind:open={mobileDrawerOpen}>
        <Drawer.Content
          overlayClass={expanded ? undefined : "bg-black/15"}
          bind:ref={drawer}
          class={expanded
            ? "data-[vaul-drawer-direction=bottom]:max-h-[85dvh]"
            : "data-[vaul-drawer-direction=bottom]:max-h-[36dvh]"}
        >
          <Drawer.Header class="sr-only">
            <Drawer.Title>Details</Drawer.Title>
          </Drawer.Header>
          <div
            class="flex shrink-0 items-center justify-between gap-1 px-3 pb-1"
          >
            <button
              type="button"
              class="mx-auto min-h-10 shrink-0 px-4 text-sm font-medium text-primary underline underline-offset-4"
              aria-expanded={expanded}
              onclick={() => (expanded = !expanded)}
            >
              {expanded ? "Show more map" : "Expand details"}
            </button>
            {@render zoomControls()}
          </div>
          <div class="overflow-y-auto px-4 pb-4">
            {#if lookup}
              {@render lookupStatus(lookup, "drawer")}
            {:else if selectedZone}
              <ZonePopup
                zone={selectedZone}
                onClose={() => {
                  mobileDrawerOpen = false;
                  handleCloseZonePopup();
                }}
                onFocusClick={handleFocusBounds}
                onSelectMonster={handleSelectMonster}
                onSelectAltar={handleSelectAltar}
                onSelectNpc={handleSelectNpc}
                mode="drawer"
              />
            {:else if selectedEntity}
              <EntityPopup
                compact={!expanded}
                entity={selectedEntity}
                onClose={() => {
                  mobileDrawerOpen = false;
                  handleClosePopup();
                }}
                onFocusClick={hasHighlightPositions
                  ? handleFocusHighlighted
                  : undefined}
                onSelectMonster={handleSelectMonster}
                onSelectNpc={handleSelectNpc}
                onSelectAltar={handleSelectAltar}
                onSelectItem={handleSelectItem}
                onSelectQuest={handleSelectQuest}
                onSelectZone={handleSelectZone}
                onHoverMonster={handleHoverMonster}
                onHoverNpc={handleHoverNpc}
                onHoverAltar={handleHoverAltar}
                onHoverZone={handleHoverZone}
                mode="drawer"
              />
            {:else if selectedEntityType === "item" && selectedEntityId}
              <ItemPopup
                itemId={selectedEntityId}
                {itemModel}
                onClose={() => {
                  mobileDrawerOpen = false;
                  handleClosePopup();
                }}
                onFocusClick={hasHighlightPositions
                  ? handleFocusHighlighted
                  : undefined}
                onSelectMonster={handleSelectMonster}
                onHoverMonster={handleHoverMonster}
                onSelectAltar={handleSelectAltar}
                onHoverAltar={handleHoverAltar}
                onSelectNpc={handleSelectNpc}
                onHoverNpc={handleHoverNpc}
                onSelectChest={handleSelectChest}
                onHoverChest={handleHoverChest}
                onSelectGathering={handleSelectGathering}
                onHoverGathering={handleHoverGathering}
                onSelectZone={handleSelectZone}
                onHoverZone={handleHoverZone}
                onSelectQuest={handleSelectQuest}
                onSelectItem={handleSelectItem}
                mode="drawer"
              />
            {:else if selectedEntityType === "quest" && selectedEntityId}
              <QuestPopup
                questId={selectedEntityId}
                onClose={() => {
                  mobileDrawerOpen = false;
                  handleClosePopup();
                }}
                onFocusClick={hasHighlightPositions
                  ? handleFocusHighlighted
                  : undefined}
                onSelectNpc={handleSelectNpc}
                onSelectMonster={handleSelectMonster}
                onSelectItem={handleSelectItem}
                onDiscoveryAreaChange={handleDiscoveryAreaChange}
                onSelectDiscovery={handleFocusDiscovery}
                mode="drawer"
              />
            {/if}
          </div>
        </Drawer.Content>
      </Drawer.Root>

      <!-- Mobile: floating button to reopen drawer when selection exists but drawer is closed -->
      {#if hasSelection && !mobileDrawerOpen}
        <button
          type="button"
          class="fixed bottom-4 right-4 z-20 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-secondary text-secondary-foreground shadow-lg transition-colors hover:bg-secondary/80"
          onclick={() => {
            expanded = true;
            mobileDrawerOpen = true;
          }}
          aria-label="Show details"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="m18 15-6-6-6 6"></path>
          </svg>
        </button>
      {/if}
    {/if}

    <MapSearch
      bind:this={mapSearch}
      bind:open={searchOpen}
      onselect={handleSearchSelect}
    />
  {/if}
</div>

<style>
  .map-container :global(canvas:focus-visible) {
    outline: 3px solid #facc15 !important;
    outline-offset: -5px;
  }
</style>
