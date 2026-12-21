import { describe, expect, test } from "vitest";
import { visibleMarkers } from "./viewport-markers";
import { entitySize } from "./marker-layout";
import { NPC_FACETS, markerRegistry } from "./marker-registry";
import { createFilteredData, createLayers } from "./layers";
import {
  EMPTY_PATROL_DATA,
  EMPTY_RELATION_ARCS,
  EMPTY_SELECTION,
} from "./selection";
import { getDefaultLayerVisibility } from "./url-state";
import type {
  FilteredMapData,
  MapEntityData,
  NpcMapEntity,
} from "#lib/types/map.ts";

// This array is a golden baseline: layer order is deck.gl paint order, so a diff
// here is a real rendering change and must be reviewed, not blindly re-recorded.
class StubLayer {
  readonly id: string;

  constructor(
    readonly props: {
      id: string;
      data?: unknown;
      pickable?: boolean;
    },
  ) {
    this.id = props.id;
  }
}

class StubDataFilterExtension {}

const emptyFilteredData = {
  creatures: [],
  elites: [],
  fabled: [],
  bosses: [],
  hunts: [],
  plants: [],
  minerals: [],
  sparks: [],
  fishingSpots: [],
  otherGathering: [],
  alchemyTables: [],
  forges: [],
  cookingOvens: [],
  scribingTables: [],
  houses: [],
  market_stalls: [],
  shrines: [],
  portalsWithDestinations: [],
  teleportersWithDestinations: [],
  parentZones: [],
  notableNpcs: [],
  npcs: [],
  portals: [],
  chests: [],
  treasure: [],
  altars: [],
  traps: [],
  trapsWithDestinations: [],
  subZones: [],
} satisfies FilteredMapData;

const deckModules = {
  ScatterplotLayer: StubLayer,
  IconLayer: StubLayer,
  PolygonLayer: StubLayer,
  LineLayer: StubLayer,
  TileLayer: StubLayer,
  BitmapLayer: StubLayer,
  DataFilterExtension: StubDataFilterExtension,
};

const emptyCallbacks = {
  onHover: () => {},
};

const emptyLevelFilter = {
  monsterMin: 0,
  monsterMax: 0,
  gatheringMin: 0,
  gatheringMax: 0,
};

describe("map golden invariants", () => {
  test("isolated icons stay readable at every zoom", () => {
    const cell = { x: 0, y: 0, width: 64, height: 64, mask: false };
    const markers = Object.values(markerRegistry);
    const layers: StubLayer[] = createLayers({
      filtered: emptyFilteredData,
      visibility: getDefaultLayerVisibility(),
      modules: deckModules,
      callbacks: emptyCallbacks,
      levelFilter: emptyLevelFilter,
      selectedPortalId: null,
      iconAtlas: {
        atlas: {} as HTMLCanvasElement,
        mapping: Object.fromEntries(
          markers.map((marker) => [marker.iconType, cell]),
        ),
      },
    });
    for (const marker of markers) {
      const layer = layers.find((layer) => layer.id === marker.layer.id);
      expect(layer?.props).toMatchObject({
        getSize: Math.max(26, marker.iconSize),
        sizeUnits: "pixels",
        pickable: true,
      });
      expect(layer?.props.data).toBe(emptyFilteredData[marker.filteredDataKey]);
      if (marker.layer.filter === "none") {
        for (const key of [
          "extensions",
          "updateTriggers",
          "getFilterValue",
          "filterRange",
        ])
          expect(layer?.props).not.toHaveProperty(key);
      } else {
        expect(layer?.props).toHaveProperty("extensions", [
          expect.any(StubDataFilterExtension),
        ]);
      }
    }
    expect(
      layers.find((layer) => layer.id === "primary-selection-highlight")?.props,
    ).toMatchObject({ radiusUnits: "pixels" });
  });

  test("createLayers preserves deck.gl paint order", () => {
    const layers = createLayers({
      filtered: emptyFilteredData,
      visibility: getDefaultLayerVisibility(),
      modules: deckModules,
      callbacks: emptyCallbacks,
      levelFilter: emptyLevelFilter,
      selectedPortalId: null,
      selectionData: EMPTY_SELECTION,
      patrolPathData: EMPTY_PATROL_DATA,
      relatedEntities: EMPTY_SELECTION,
      relationArcData: EMPTY_RELATION_ARCS,
      selectedEntity: null,
      selectedZone: null,
      hoverSelectionData: EMPTY_SELECTION,
      hoverZone: null,
    });

    expect(layers.map((layer) => layer.id)).toEqual([
      "background",
      "map-tiles",
      "parent-zones",
      "sub-zones",
      "zone-highlight",
      "wander-range",
      "altar-event-radius",
      "altar-spawn-points",
      "trap-area-halo",
      "trap-area",
      "quest-discovery-area",
      "relation-arcs",
      "relation-arc-endpoints",
      "portal-arcs",
      "trap-teleport-arcs",
      "teleporter-arcs",
      "creatures",
      "gathering-plants",
      "gathering-minerals",
      "gathering-fishing",
      "gathering-sparks",
      "gathering-other",
      "alchemy-tables",
      "forges",
      "cooking-ovens",
      "scribing-tables",
      "hunts",
      "chests",
      "houses",
      "market-stalls",
      "treasure",
      "portals",
      "portal-destinations",
      "trap-teleport-destinations",
      "teleporter-destinations",
      "npcs",
      "notable-npcs",
      "altars",
      "shrines",
      "traps",
      "elites",
      "fabled",
      "bosses",
      "related-highlight-outline",
      "related-highlight",
      "hover-highlight-outline",
      "hover-highlight",
      "selection-highlight-outline",
      "selection-highlight",
      "selected-marker",
      "primary-selection-highlight-outline",
      "primary-selection-highlight",
      "zone-hover-highlight",
    ]);
  });

  test("discovery areas render as selectable polygons below markers", () => {
    const area: [number, number][] = [
      [0, 0],
      [10, 0],
      [10, -10],
    ];
    const layers = createLayers({
      filtered: emptyFilteredData,
      visibility: getDefaultLayerVisibility(),
      modules: deckModules,
      callbacks: emptyCallbacks,
      levelFilter: emptyLevelFilter,
      selectedPortalId: null,
      discoveryArea: area,
    });
    const discovery = layers.find(
      (layer) => layer.id === "quest-discovery-area",
    ) as StubLayer;
    expect(discovery.props.data).toEqual([area]);
    expect(discovery.props.pickable).toBe(true);
  });

  const npc = (id: string, isNotable: boolean): NpcMapEntity => ({
    id,
    type: "npc",
    name: id,
    season: null,
    position: [1, 2],
    zoneId: "zone",
    zoneName: "Zone",
    roleBitmask: 1,
    isNotable,
    renewalDungeonName: null,
    renewalDungeonZoneId: null,
    isWorldBossReset: false,
    isPatrolling: false,
    patrolWaypoints: null,
    moveDistance: 0,
    questCount: 0,
    itemsSoldCount: 0,
    hasTeleport: false,
    teleportDestName: null,
    teleportZoneId: null,
    teleportDestination: null,
    teleportPrice: 0,
  });
  test("shared batches paint once and preserve selection and visibility", () => {
    const selected = npc("moving", false);
    selected.moveDistance = 12;
    const segments = [
      {
        source: [1, 2] as [number, number],
        target: [3, 4] as [number, number],
      },
    ];
    const endpoints = [segments[0].target];
    const context = {
      filtered: emptyFilteredData,
      visibility: {
        ...getDefaultLayerVisibility(),
        portalArcs: false,
        portals: true,
        npcTeleporters: true,
        traps: false,
      },
      modules: deckModules,
      callbacks: emptyCallbacks,
      levelFilter: emptyLevelFilter,
      selectedPortalId: "physical",
      selectedEntity: selected,
      relationArcData: { arcs: segments, endpoints },
    };
    const layers = createLayers(context);
    const find = (id: string) => layers.find((l) => l.id === id).props;
    expect(new Set(layers.map((l) => l.id)).size).toBe(layers.length);
    expect(find("wander-range").data).toEqual([
      { position: [1, 2], radius: 12 },
    ]);
    expect(find("relation-arcs").data).toBe(segments);
    expect(find("relation-arc-endpoints").data).toBe(endpoints);
    expect(find("portal-arcs").visible).toBe(false);
    expect(find("portal-arcs").getWidth({ id: "physical" })).toBe(4);
    expect(find("portal-arcs").getWidth({ id: "other" })).toBe(2);
    expect(find("portal-destinations").visible).toBe(true);
    for (const id of ["teleporter-arcs", "teleporter-destinations"])
      expect(find(id).visible).toBe(true);
    for (const id of ["trap-teleport-arcs", "trap-teleport-destinations"])
      expect(find(id).visible).toBe(false);
    const patrol = createLayers({
      ...context,
      selectedEntity: { ...selected, isPatrolling: true },
      patrolPathData: {
        segments,
        waypoints: endpoints,
        spawnConnections: segments,
      },
    });
    expect(patrol.slice(5, 9).map((l) => l.id)).toEqual([
      "patrol-spawn-connections",
      "patrol-paths",
      "patrol-waypoints",
      "wander-range",
    ]);
    expect(patrol[6].props.data).toBe(segments);
    expect(patrol[8].props.visible).toBe(false);
  });
  test("every NPC facet drives the same GPU and accessible marker filter", () => {
    const selected = npc("merchant", false);
    const defaults = getDefaultLayerVisibility();
    for (const facet of NPC_FACETS) defaults[facet.visibilityKey] = false;
    for (const facet of NPC_FACETS) {
      const visibility = { ...defaults, [facet.visibilityKey]: true };
      const row = { ...selected, roleBitmask: facet.mask };
      const filtered = {
        ...emptyFilteredData,
        npcs: [row, { ...row, id: "other", roleBitmask: 0 }],
      };
      const layers = createLayers({
        filtered,
        visibility,
        modules: deckModules,
        callbacks: emptyCallbacks,
        levelFilter: emptyLevelFilter,
        selectedPortalId: null,
      });
      const layer = layers.find((l) => l.id === "npcs").props;
      expect(layer.visible).toBe(true);
      expect(filtered.npcs.map(layer.getFilterValue)).toEqual([1, 0]);
      expect(
        visibleMarkers(filtered, visibility, emptyLevelFilter).map(
          (m) => m.entity,
        ),
      ).toEqual([row]);
    }
  });
  test("the fallback keeps one hollow outline on a hidden selected placement", () => {
    const picked = npc("picked", true);
    const duplicate = npc("same-position", false);
    const layers: StubLayer[] = createLayers({
      filtered: emptyFilteredData,
      visibility: getDefaultLayerVisibility(),
      modules: deckModules,
      callbacks: emptyCallbacks,
      levelFilter: emptyLevelFilter,
      selectedPortalId: null,
      selectedEntity: picked,
      selectionData: [picked, duplicate],
      hoverSelectionData: [duplicate],
      relatedEntities: [duplicate],
    });
    const props = (id: string) =>
      layers.find((layer) => layer.id === id)?.props;
    expect(props("selected-marker")).toMatchObject({
      data: [picked],
      pickable: false,
    });
    expect(props("primary-selection-highlight")).toMatchObject({
      data: [{ position: picked.position, radius: expect.any(Number) }],
      filled: false,
      stroked: true,
      pickable: false,
      radiusUnits: "pixels",
    });
    for (const id of ["selection", "hover", "related"]) {
      expect(props(id + "-highlight")?.data).toEqual([]);
    }
  });

  test("overlapping badges keep their own positions and hidden results stay compact", () => {
    const first = npc("first", true);
    const second: NpcMapEntity = { ...first, id: "second", position: [2, 2] };
    const hidden: NpcMapEntity = { ...first, id: "hidden", position: [60, 30] };
    const filtered = { ...emptyFilteredData, notableNpcs: [first, second] };
    const visibility = { ...getDefaultLayerVisibility(), notableNpcs: true };
    const enabledEntities = new Set(
      visibleMarkers(filtered, visibility, emptyLevelFilter).map(
        (row) => row.entity,
      ),
    );
    const layers: StubLayer[] = createLayers({
      filtered,
      visibility,
      enabledEntities,
      modules: deckModules,
      callbacks: emptyCallbacks,
      levelFilter: emptyLevelFilter,
      selectedPortalId: null,
      selectionData: [second, first, hidden],
    });
    expect(
      layers.some((layer) => layer.props.data === filtered.notableNpcs),
    ).toBe(true);
    expect(
      layers.find((l) => l.id === "selection-highlight")?.props,
    ).toMatchObject({
      data: [
        { position: second.position, radius: entitySize(second) / 2 + 2 },
        { position: first.position, radius: entitySize(first) / 2 + 2 },
        { position: hidden.position, radius: 4 },
      ],
      filled: false,
      pickable: false,
    });
  });

  test("partitions each NPC spawn into one marker layer", () => {
    const data = {
      monsters: [],
      npcs: [npc("ordinary", false), npc("notable", true)],
      portals: [],
      chests: [],
      treasure: [],
      altars: [],
      traps: [],
      gathering: [],
      crafting: [],
      houses: [],
      market_stalls: [],
      shrines: [],
      subZones: [],
      parentZones: [],
      levelRanges: {
        monsterMin: 0,
        monsterMax: 0,
        gatheringMin: 0,
        gatheringMax: 0,
      },
    } satisfies MapEntityData;

    const filtered = createFilteredData(data);

    expect(filtered.npcs.map(({ id }) => id)).toEqual(["ordinary"]);
    expect(filtered.notableNpcs.map(({ id }) => id)).toEqual(["notable"]);
    expect(filtered.npcs.length + filtered.notableNpcs.length).toBe(
      data.npcs.length,
    );
  });

  test("default layer visibility keeps the shared URL key grammar", () => {
    expect(Object.keys(getDefaultLayerVisibility()).sort()).toEqual([
      "alchemyTables",
      "altars",
      "bosses",
      "chests",
      "cookingOvens",
      "creatures",
      "elites",
      "fabled",
      "forges",
      "gatheringFishing",
      "gatheringMinerals",
      "gatheringOther",
      "gatheringPlants",
      "gatheringSparks",
      "houses",
      "hunts",
      "market_stalls",
      "notableNpcs",
      "npcAdventurerTasks",
      "npcAdventurerVendors",
      "npcAttributeReset",
      "npcAugmenters",
      "npcBanks",
      "npcBarbers",
      "npcChambersOfChaosKeepers",
      "npcEssenceTraders",
      "npcFactionVendors",
      "npcGuards",
      "npcGuildManagers",
      "npcInnkeepers",
      "npcMercenaryRecruiters",
      "npcPriestesses",
      "npcQuestGivers",
      "npcRenewalSages",
      "npcRepair",
      "npcSkillTrainers",
      "npcSoulBinders",
      "npcTeleporters",
      "npcVendors",
      "npcVeteranTrainers",
      "npcVillagers",
      "parentZones",
      "portalArcs",
      "portals",
      "scribingTables",
      "shrines",
      "subZones",
      "tiles",
      "traps",
      "treasure",
    ]);

    // These keys appear verbatim in shared map URLs, so any change breaks
    // existing links and must be a deliberate edit to this file.
    expect(
      Object.entries(getDefaultLayerVisibility())
        .filter(([, visible]) => visible)
        .map(([key]) => key)
        .sort(),
    ).toEqual([
      "altars",
      "bosses",
      "elites",
      "fabled",
      "notableNpcs",
      "npcRenewalSages",
      "shrines",
      "tiles",
      "traps",
    ]);
  });
});
