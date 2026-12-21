import { createDecorations } from "./decorations";
import {
  NPC_ROLE_BITS,
  type MapEntityData,
  type FilteredMapData,
  type LayerVisibility,
  type LevelFilter,
  type AnyMapEntity,
  type MonsterMapEntity,
  type NpcMapEntity,
  type GatheringMapEntity,
  type CraftingMapEntity,
  type ZoneBoundary,
  type ParentZoneBoundary,
  type PortalMapEntity,
  type ChestMapEntity,
  type TreasureMapEntity,
  type AltarMapEntity,
  type TrapMapEntity,
  type HouseMapEntity,
  type MarketStallMapEntity,
  type ShrineMapEntity,
} from "#lib/types/map.ts";
import { badgeSize, entitySize } from "./marker-layout";
import type { ZoneFocusedData } from "./zone-filter";
import { isAnyNpcTypeVisible } from "./visibility";
import {
  MARKER_FILTERED_DATA_KEYS,
  MARKER_ICON_SIZES,
  markerRegistry,
  resolveMarker,
  type MarkerDef,
  type MarkerId,
} from "./marker-registry";
import {
  BACKGROUND_COLOR,
  WORLD_BOUNDS,
  ZONE_COLORS,
  HIGHLIGHT_COLORS,
  TILE_CONFIG,
} from "./config";
import {
  EMPTY_SELECTION,
  type PatrolPathData,
  type RelationArcData,
} from "./selection";

const MARKER_LAYER_DEFS = (
  Object.values(markerRegistry) as unknown as MarkerDef[]
).sort((a, b) => a.z - b.z);

const decorationFamilies = new Set(
  MARKER_LAYER_DEFS.flatMap((marker) => marker.decorations ?? []),
);
// Type for deck.gl layer constructor (we use any since deck.gl types are complex)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type LayerConstructor = new (props: any) => any;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ExtensionConstructor = new (props: any) => any;

interface DeckModules {
  ScatterplotLayer: LayerConstructor;
  IconLayer: LayerConstructor;
  PolygonLayer: LayerConstructor;
  LineLayer: LayerConstructor;
  TileLayer: LayerConstructor;
  BitmapLayer: LayerConstructor;
  DataFilterExtension: ExtensionConstructor;
}

export interface IconAtlasData {
  atlas: HTMLCanvasElement;
  mapping: Record<
    string,
    { x: number; y: number; width: number; height: number; mask: boolean }
  >;
}

/**
 * Pre-filter entity data once on load (expensive operation, do once)
 * Filters out entities without positions (they're kept in entityData for popups)
 */
export function createFilteredData(data: MapEntityData): FilteredMapData {
  // Include only positioned rows in render data. Marker definitions own the
  // partitioning rules, so adding a marker never requires another switch here.
  const rows: AnyMapEntity[] = [
    ...data.monsters,
    ...data.npcs,
    ...data.portals,
    ...data.chests,
    ...data.treasure,
    ...data.altars,
    ...data.traps,
    ...data.gathering,
    ...data.crafting,
    ...data.houses,
    ...data.market_stalls,
    ...data.shrines,
  ];
  const grouped = Object.fromEntries(
    Object.values(markerRegistry).map((marker) => [
      marker.filteredDataKey,
      [] as AnyMapEntity[],
    ]),
  ) as Record<string, AnyMapEntity[]>;
  for (const row of rows) {
    if (row.position === null) continue;
    const markerId = resolveMarker(row);
    if (markerId) {
      grouped[MARKER_FILTERED_DATA_KEYS[markerId]].push(row);
    }
  }
  const markerRows = <T extends AnyMapEntity>(markerId: MarkerId): T[] =>
    grouped[MARKER_FILTERED_DATA_KEYS[markerId]] as T[];

  const renderablePortals = markerRows<PortalMapEntity>("portals");
  const ordinaryNpcs = markerRows<NpcMapEntity>("npc");
  const notableNpcs = markerRows<NpcMapEntity>("notableNpcs");
  const renderableNpcs = [...ordinaryNpcs, ...notableNpcs];
  const renderableTraps = markerRows<TrapMapEntity>("traps");

  return {
    creatures: markerRows<MonsterMapEntity>("creatures"),
    elites: markerRows<MonsterMapEntity>("elites"),
    fabled: markerRows<MonsterMapEntity>("fabled"),
    bosses: markerRows<MonsterMapEntity>("bosses"),
    hunts: markerRows<MonsterMapEntity>("hunts"),
    notableNpcs,
    npcs: ordinaryNpcs,
    portals: renderablePortals,
    chests: markerRows<ChestMapEntity>("chests"),
    treasure: markerRows<TreasureMapEntity>("treasure"),
    altars: markerRows<AltarMapEntity>("altars"),
    traps: renderableTraps,
    trapsWithDestinations: renderableTraps.filter(
      (trap) => trap.teleportPosition !== null,
    ),
    plants: markerRows<GatheringMapEntity>("gatheringPlants"),
    minerals: markerRows<GatheringMapEntity>("gatheringMinerals"),
    sparks: markerRows<GatheringMapEntity>("gatheringSparks"),
    fishingSpots: markerRows<GatheringMapEntity>("gatheringFishing"),
    otherGathering: markerRows<GatheringMapEntity>("gatheringOther"),
    alchemyTables: markerRows<CraftingMapEntity>("alchemyTables"),
    forges: markerRows<CraftingMapEntity>("forges"),
    cookingOvens: markerRows<CraftingMapEntity>("cookingOvens"),
    scribingTables: markerRows<CraftingMapEntity>("scribingTables"),
    houses: markerRows<HouseMapEntity>("houses"),
    market_stalls: markerRows<MarketStallMapEntity>("market_stalls"),
    shrines: markerRows<ShrineMapEntity>("shrines"),
    portalsWithDestinations: renderablePortals.filter(
      (portal) => portal.destination !== null && !portal.isClosed,
    ),
    teleportersWithDestinations: renderableNpcs.filter(
      (npc) => npc.hasTeleport && npc.teleportDestination !== null,
    ),
    // Sub-zones arrive already filtered: the query drops any without bounds,
    // which is how a zone under position suppression disappears from the map.
    subZones: data.subZones.slice().sort((a, b) => {
      const area = (polygon: [number, number][]) => {
        let value = 0;
        for (let index = 0; index < polygon.length; index += 1) {
          const next = (index + 1) % polygon.length;
          value +=
            polygon[index][0] * polygon[next][1] -
            polygon[next][0] * polygon[index][1];
        }
        return Math.abs(value / 2);
      };
      return area(b.polygon) - area(a.polygon);
    }),
    parentZones: data.parentZones,
  };
}

/**
 * Create visibility bitmask from current layer visibility state.
 * Each bit position corresponds to an NPC role (must match NPC_ROLE_BITS).
 */
function createNpcVisibilityBitmask(visibility: LayerVisibility): number {
  let mask = 0;
  if (visibility.npcVendors) mask |= 1 << NPC_ROLE_BITS.isVendor;
  if (visibility.npcQuestGivers) mask |= 1 << NPC_ROLE_BITS.isQuestGiver;
  if (visibility.npcRepair) mask |= 1 << NPC_ROLE_BITS.canRepair;
  if (visibility.npcBanks) mask |= 1 << NPC_ROLE_BITS.isBank;
  if (visibility.npcInnkeepers) mask |= 1 << NPC_ROLE_BITS.isInnkeeper;
  if (visibility.npcSoulBinders) mask |= 1 << NPC_ROLE_BITS.isSoulBinder;
  if (visibility.npcSkillTrainers) mask |= 1 << NPC_ROLE_BITS.isSkillTrainer;
  if (visibility.npcVeteranTrainers)
    mask |= 1 << NPC_ROLE_BITS.isVeteranTrainer;
  if (visibility.npcAttributeReset) mask |= 1 << NPC_ROLE_BITS.isAttributeReset;
  if (visibility.npcFactionVendors) mask |= 1 << NPC_ROLE_BITS.isFactionVendor;
  if (visibility.npcEssenceTraders) mask |= 1 << NPC_ROLE_BITS.isEssenceTrader;
  if (visibility.npcAugmenters) mask |= 1 << NPC_ROLE_BITS.isAugmenter;
  if (visibility.npcPriestesses) mask |= 1 << NPC_ROLE_BITS.isPriestess;
  if (visibility.npcRenewalSages) mask |= 1 << NPC_ROLE_BITS.isRenewalSage;
  if (visibility.npcAdventurerTasks)
    mask |= 1 << NPC_ROLE_BITS.isAdventurerTaskgiver;
  if (visibility.npcAdventurerVendors)
    mask |= 1 << NPC_ROLE_BITS.isAdventurerVendor;
  if (visibility.npcMercenaryRecruiters)
    mask |= 1 << NPC_ROLE_BITS.isMercenaryRecruiter;
  if (visibility.npcGuards) mask |= 1 << NPC_ROLE_BITS.isGuard;
  if (visibility.npcTeleporters) mask |= 1 << NPC_ROLE_BITS.isTeleporter;
  if (visibility.npcVillagers) mask |= 1 << NPC_ROLE_BITS.isVillager;
  if (visibility.npcGuildManagers) mask |= 1 << NPC_ROLE_BITS.isGuildManagement;
  if (visibility.npcBarbers) mask |= 1 << NPC_ROLE_BITS.isBarber;
  if (visibility.npcChambersOfChaosKeepers)
    mask |= 1 << NPC_ROLE_BITS.isChambersOfChaosKeeper;
  return mask;
}

/**
 * Create all deck.gl layers (optimized: uses pre-filtered data, visible prop, updateTriggers)
 *
 * @param filtered - Combined filtered data (includes all entity arrays)
 * @param focusedZoneId - Zone ID to filter by (null = show all zones)
 * @param selectionData - Pre-computed array of entities to highlight (use EMPTY_SELECTION when none)
 * @param patrolPathData - Pre-computed patrol path data (use EMPTY_PATROL_DATA when none)
 * @param selectedEntity - The actual clicked entity (for primary highlight)
 */
export interface LayerInteractionInfo {
  object?: unknown;
  x?: number;
  y?: number;
  layer?: { id?: string };
}

export interface LayerContext {
  filtered: ZoneFocusedData;
  enabledEntities?: ReadonlySet<AnyMapEntity>;
  visibility: LayerVisibility;
  modules: DeckModules;
  callbacks: {
    onHover: (info: LayerInteractionInfo) => void;
  };
  levelFilter: LevelFilter;
  selectedPortalId: string | null;
  focusedZoneId: string | null;
  selectionData?: AnyMapEntity[];
  patrolPathData?: PatrolPathData;
  relatedEntities?: AnyMapEntity[];
  relationArcData?: RelationArcData;
  selectedEntity?: AnyMapEntity | null;
  selectedZone?: ParentZoneBoundary | null;
  hoverSelectionData?: AnyMapEntity[];
  hoverZone?: ParentZoneBoundary | null;
  iconAtlas?: IconAtlasData;
  /** Outline of the selected quest's discovery area, in map coordinates. */
  discoveryArea?: [number, number][] | null;
}

// deck.gl layer constructors are supplied dynamically by the browser bundle.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createLayers(context: LayerContext): any[] {
  const {
    filtered,
    visibility,
    modules,
    callbacks,
    levelFilter,
    focusedZoneId,
    selectionData = EMPTY_SELECTION,
    relatedEntities = EMPTY_SELECTION,
    selectedEntity = null,
    selectedZone = null,
    hoverSelectionData = EMPTY_SELECTION,
    hoverZone = null,
    iconAtlas,
    discoveryArea = null,
  } = context;
  const {
    ScatterplotLayer,
    IconLayer,
    PolygonLayer,
    TileLayer,
    BitmapLayer,
    DataFilterExtension,
  } = modules;

  // Helper to create entity point layer (IconLayer if atlas provided, else ScatterplotLayer)
  function createEntityLayer<T extends AnyMapEntity>(config: {
    id: string;
    markerId: MarkerId;
    data: T[];
    visible: boolean;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    extensions?: any[];

    getFilterValue?: (d: T) => number | number[];

    filterRange?: [number, number] | [number, number][];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    updateTriggers?: Record<string, any>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }): any {
    const marker = markerRegistry[config.markerId];
    const iconType = marker.iconType;
    const baseProps = {
      id: config.id,
      data: config.data,
      visible: config.visible,
      getPosition: (d: T) => d.position,
      pickable: true,
      onHover: callbacks.onHover,
      extensions: config.extensions,
      getFilterValue: config.getFilterValue,
      filterRange: config.filterRange,
      updateTriggers: config.updateTriggers,
    };

    // Ensure color has alpha channel
    const colorWithAlpha = [...marker.color, 255] as [
      number,
      number,
      number,
      number,
    ];

    const diameter = badgeSize(MARKER_ICON_SIZES[config.markerId]);

    if (iconAtlas) {
      if (!iconAtlas.mapping[iconType]) {
        throw new Error(
          `Unknown icon type "${iconType}" - not found in icon atlas`,
        );
      }
      return new IconLayer({
        ...baseProps,
        iconAtlas: iconAtlas.atlas,
        iconMapping: iconAtlas.mapping,
        getIcon: () => iconType,
        getSize: diameter,
        sizeUnits: "pixels",
      });
    } else {
      return new ScatterplotLayer({
        ...baseProps,
        getFillColor: colorWithAlpha,
        getRadius: diameter / 2,
        radiusUnits: "pixels",
      });
    }
  }

  // Shared extension instances for GPU filtering
  // filterSize: 1 for zone-only filtering
  const zoneFilterExt = new DataFilterExtension({ filterSize: 1 });
  // filterSize: 2 for level+zone filtering (monsters, gathering)
  const levelZoneFilterExt = new DataFilterExtension({ filterSize: 2 });

  // Helper to check if entity is in focused zone (or if no zone is focused)
  // Returns 0 for entities without a zone (they won't be rendered anyway due to null position)
  const isInZone = (zoneId: string | null): number =>
    !focusedZoneId || zoneId === focusedZoneId ? 1 : 0;

  // Pre-compute NPC visibility bitmask for GPU filtering
  const npcVisibilityMask = createNpcVisibilityBitmask(visibility);

  // Primary point layers are defined by the registry and painted in stable z order.
  const markerLayers = MARKER_LAYER_DEFS.map((marker) => {
    const layer = marker.layer;
    const data = filtered[marker.filteredDataKey] as AnyMapEntity[];
    const visible =
      layer.visibilityKey === null
        ? isAnyNpcTypeVisible(visibility)
        : visibility[layer.visibilityKey];

    switch (layer.filter) {
      case "monster-level":
        return createEntityLayer<MonsterMapEntity>({
          id: layer.id,
          markerId: marker.id as MarkerId,
          data: data as MonsterMapEntity[],
          visible,
          extensions: [levelZoneFilterExt],
          getFilterValue: (d) => [d.level, isInZone(d.zoneId)],
          filterRange: [
            [levelFilter.monsterMin, levelFilter.monsterMax],
            [1, 1],
          ],
          updateTriggers: {
            getFilterValue: focusedZoneId,
            filterRange: [levelFilter.monsterMin, levelFilter.monsterMax],
          },
        });
      case "gathering-level":
        return createEntityLayer<GatheringMapEntity>({
          id: layer.id,
          markerId: marker.id as MarkerId,
          data: data as GatheringMapEntity[],
          visible,
          extensions: [levelZoneFilterExt],
          getFilterValue: (d) => [d.level, isInZone(d.zoneId)],
          filterRange: [
            [levelFilter.gatheringMin, levelFilter.gatheringMax],
            [1, 1],
          ],
          updateTriggers: {
            getFilterValue: focusedZoneId,
            filterRange: [levelFilter.gatheringMin, levelFilter.gatheringMax],
          },
        });
      case "npc":
        return createEntityLayer<NpcMapEntity>({
          id: layer.id,
          markerId: marker.id as MarkerId,
          data: data as NpcMapEntity[],
          visible,
          extensions: [levelZoneFilterExt],
          getFilterValue: (d) => [
            (d.roleBitmask & npcVisibilityMask) > 0 ? 1 : 0,
            isInZone(d.zoneId),
          ],
          filterRange: [
            [1, 1],
            [1, 1],
          ],
          updateTriggers: {
            getFilterValue: [npcVisibilityMask, focusedZoneId],
          },
        });
      case "portal":
        return createEntityLayer<PortalMapEntity>({
          id: layer.id,
          markerId: marker.id as MarkerId,
          data: data as PortalMapEntity[],
          visible,
          extensions: [zoneFilterExt],
          getFilterValue: (d) =>
            !focusedZoneId ||
            d.zoneId === focusedZoneId ||
            (!d.isClosed && d.destinationZoneId === focusedZoneId)
              ? 1
              : 0,
          filterRange: [1, 1],
          updateTriggers: {
            getFilterValue: focusedZoneId,
          },
        });
      case "zone":
        return createEntityLayer({
          id: layer.id,
          markerId: marker.id as MarkerId,
          data,
          visible,
          extensions: [zoneFilterExt],
          getFilterValue: (d: AnyMapEntity) => isInZone(d.zoneId),
          filterRange: [1, 1],
          updateTriggers: {
            getFilterValue: focusedZoneId,
          },
        });
    }
  });
  const npcMarkerLayerIndex = markerLayers.findIndex(
    (layer) => layer.id === "npcs",
  );

  // === LAYER DEFINITIONS ===
  // Define all layers as variables, then compose render order at the end

  // Tile extent: [minX, minY, maxX, maxY] for deck.gl TileLayer
  const tileExtent: [number, number, number, number] = [
    WORLD_BOUNDS.minX,
    WORLD_BOUNDS.minY,
    WORLD_BOUNDS.maxX,
    WORLD_BOUNDS.maxY,
  ];

  // Map tiles layer - displays terrain imagery
  // Tiles are generated with deck.gl's coordinate system (tile 0,0 at world origin)
  const tileLayer = new TileLayer({
    id: "map-tiles",
    data: TILE_CONFIG.url,
    visible: visibility.tiles,
    minZoom: TILE_CONFIG.minZoom,
    maxZoom: TILE_CONFIG.maxZoom,
    tileSize: TILE_CONFIG.tileSize,
    extent: tileExtent,
    renderSubLayers: (
      props: {
        id: string;
        data: ImageBitmap | null;
        tile: {
          boundingBox: [[number, number], [number, number]];
        };
      } & Record<string, unknown>,
    ) => {
      if (!props.data) return null;

      const {
        boundingBox: [[west, south], [east, north]],
      } = props.tile;

      return new BitmapLayer({
        ...props,
        data: undefined,
        image: props.data,
        bounds: [west, south, east, north],
      });
    },
  });

  // Fallback background (solid color, renders behind tiles when they're loading)
  const backgroundData = [
    {
      polygon: [
        [WORLD_BOUNDS.minX, WORLD_BOUNDS.minY],
        [WORLD_BOUNDS.maxX, WORLD_BOUNDS.minY],
        [WORLD_BOUNDS.maxX, WORLD_BOUNDS.maxY],
        [WORLD_BOUNDS.minX, WORLD_BOUNDS.maxY],
      ],
    },
  ];

  const backgroundLayer = new PolygonLayer({
    id: "background",
    data: backgroundData,
    getPolygon: (d: { polygon: [number, number][] }) => d.polygon,
    getFillColor: BACKGROUND_COLOR,
    pickable: false,
  });

  // Filter out zones without polygons (excluded zones like Temple of Valaark)
  const renderableParentZones = filtered.parentZones.filter(
    (z) => z.polygon !== null,
  );
  const parentZonesLayer = new PolygonLayer({
    id: "parent-zones",
    data: renderableParentZones,
    visible: visibility.parentZones,
    getPolygon: (d: ZoneBoundary) => d.polygon,
    getFillColor: ZONE_COLORS.parentZone.fill,
    getLineColor: ZONE_COLORS.parentZone.stroke,
    getLineWidth: 2,
    lineWidthUnits: "pixels",
    stroked: true,
    filled: true,
    pickable: true,
    onHover: callbacks.onHover,
    extensions: [zoneFilterExt],
    getFilterValue: (d: ZoneBoundary) => isInZone(d.zoneId),
    filterRange: [1, 1],
    updateTriggers: {
      getFilterValue: focusedZoneId,
    },
  });

  const subZonesLayer = new PolygonLayer({
    id: "sub-zones",
    data: filtered.subZones,
    visible: visibility.subZones,
    getPolygon: (d: ZoneBoundary) => d.polygon,
    getFillColor: ZONE_COLORS.subZone.fill,
    getLineColor: ZONE_COLORS.subZone.stroke,
    getLineWidth: 1,
    lineWidthUnits: "pixels",
    stroked: true,
    filled: true,
    pickable: true,
    onHover: callbacks.onHover,
    extensions: [zoneFilterExt],
    getFilterValue: (d: ZoneBoundary) => isInZone(d.zoneId),
    filterRange: [1, 1],
    updateTriggers: {
      getFilterValue: focusedZoneId,
    },
  });

  const decorations = createDecorations(
    { ...context, zoneFilterExt },
    decorationFamilies,
  );
  // Redraw the actual selection above overlapping and filtered-out layers.
  // Mirror the foreground icon in the picking pass only while enabled.
  const primaryPickable =
    !!selectedEntity && !!context.enabledEntities?.has(selectedEntity);
  const primary = selectedEntity?.position ? [selectedEntity] : [];
  const primaryMarker = iconAtlas
    ? new IconLayer({
        id: "selected-marker",
        data: primary,
        getPosition: (row: AnyMapEntity) => row.position,
        iconAtlas: iconAtlas.atlas,
        iconMapping: iconAtlas.mapping,
        getIcon: (row: AnyMapEntity) => {
          const marker = resolveMarker(row);
          return marker ? markerRegistry[marker].iconType : row.type;
        },
        getSize: entitySize,
        sizeUnits: "pixels",
        pickable: primaryPickable,
        onHover: callbacks.onHover,
      })
    : new ScatterplotLayer({
        id: "selected-marker",
        data: primary,
        getPosition: (row: AnyMapEntity) => row.position,
        getFillColor: [30, 41, 59],
        getRadius: (row: AnyMapEntity) => entitySize(row) / 2,
        radiusUnits: "pixels",
        pickable: primaryPickable,
        onHover: callbacks.onHover,
      });

  // A single outline per placement. The opaque shadow makes each state
  // legible over snow and dark terrain without tinting the icon.
  const seen = new Set<string>();
  function rings(id: string, rows: AnyMapEntity[], color: number[]) {
    const data: { position: [number, number]; radius: number }[] = [];
    for (const row of rows) {
      if (!row.position) continue;
      // Ring the badge the player can actually see. Disabled layers have
      // no badge, so show the precise location with a compact hollow mark.
      const position = row.position;
      const key = position.join(",");
      if (seen.has(key)) continue;
      seen.add(key);
      const drawn =
        row === selectedEntity ||
        !context.enabledEntities ||
        context.enabledEntities.has(row);
      const radius = drawn ? entitySize(row) / 2 + 2 : 4;
      data.push({ position, radius });
    }
    const base = {
      data,
      getPosition: (point: (typeof data)[number]) => point.position,
      getRadius: (point: (typeof data)[number]) => point.radius,
      radiusUnits: "pixels",
      stroked: true,
      filled: false,
      lineWidthUnits: "pixels",
      pickable: false,
    };
    return [
      new ScatterplotLayer({
        ...base,
        id: id + "-outline",
        getLineColor: HIGHLIGHT_COLORS.ringOutline,
        getLineWidth: 5,
      }),
      new ScatterplotLayer({
        ...base,
        id,
        getLineColor: color,
        getLineWidth: 2.5,
      }),
    ];
  }
  const primaryRings = rings(
    "primary-selection-highlight",
    primary,
    HIGHLIGHT_COLORS.primaryRing,
  );
  const selectionRings = rings(
    "selection-highlight",
    selectionData,
    HIGHLIGHT_COLORS.ring,
  );
  const hoverRings = rings(
    "hover-highlight",
    hoverSelectionData,
    HIGHLIGHT_COLORS.hoverRing,
  );
  const relatedRings = rings(
    "related-highlight",
    relatedEntities,
    HIGHLIGHT_COLORS.relatedRing,
  );

  // Zone selection highlight layer (separate from zone layers so it shows even when zones hidden)
  // Only highlight zones with polygons (excluded zones have polygon: null)
  const zoneHighlightData = selectedZone?.polygon ? [selectedZone] : [];
  const zoneHighlightLayer = new PolygonLayer({
    id: "zone-highlight",
    data: zoneHighlightData,
    visible: zoneHighlightData.length > 0,
    getPolygon: (d: ParentZoneBoundary) => d.polygon,
    getFillColor: ZONE_COLORS.selectedZone.fill,
    getLineColor: ZONE_COLORS.selectedZone.stroke,
    getLineWidth: 3,
    lineWidthUnits: "pixels",
    stroked: true,
    filled: true,
    pickable: false,
  });

  // Zone hover highlight layer (excluded zones have polygon: null)
  const zoneHoverHighlightData = hoverZone?.polygon ? [hoverZone] : [];
  const zoneHoverHighlightLayer = new PolygonLayer({
    id: "zone-hover-highlight",
    data: zoneHoverHighlightData,
    visible: zoneHoverHighlightData.length > 0,
    getPolygon: (d: ParentZoneBoundary) => d.polygon,
    getFillColor: ZONE_COLORS.selectedZone.fill,
    getLineColor: HIGHLIGHT_COLORS.hoverRing,
    getLineWidth: 2,
    lineWidthUnits: "pixels",
    stroked: true,
    filled: true,
    pickable: false,
  });
  const discoveryAreaLayer = new PolygonLayer({
    id: "quest-discovery-area",
    data: discoveryArea ? [discoveryArea] : [],
    visible: discoveryArea !== null,
    getPolygon: (ring: [number, number][]) => ring,
    getFillColor: [99, 102, 241, 60],
    getLineColor: [99, 102, 241, 230],
    filled: true,
    stroked: true,
    lineWidthUnits: "pixels",
    lineWidthMinPixels: 2,
    pickable: true,
  });

  // Later in array = rendered on top (higher priority)
  // Order: background (fallback) → tiles → zones → paths/arcs → movement → entities → highlights
  return [
    backgroundLayer,
    tileLayer,
    parentZonesLayer,
    subZonesLayer,
    zoneHighlightLayer,
    ...decorations.areas,
    discoveryAreaLayer,
    ...decorations.arcs,
    ...markerLayers.slice(0, npcMarkerLayerIndex),
    ...decorations.destinations,
    ...markerLayers.slice(npcMarkerLayerIndex),
    ...relatedRings,
    ...hoverRings,
    ...selectionRings,
    primaryMarker,
    ...primaryRings,
    zoneHoverHighlightLayer,
  ];
}
