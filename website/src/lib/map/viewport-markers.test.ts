import { nearbyMarkers } from "./marker-layout";
import { visibleMarkers } from "./viewport-markers";
import { describe, expect, test } from "vitest";
import type {
  ChestMapEntity,
  MapEntityData,
  GatheringMapEntity,
  NpcMapEntity,
} from "#lib/types/map.ts";
import { createFilteredData } from "./layers";
import {
  getDefaultLayerVisibility,
  getDefaultLevelFilter,
  urlStateToLayerVisibility,
} from "./url-state";
import { markersInViewport, VIEWPORT_MARKER_LIMIT } from "./viewport-markers";

const chest = (id: string, x: number, zoneId = "zone"): ChestMapEntity => ({
  id,
  name: id,
  type: "chest",
  position: [x, 0],
  zoneId,
  zoneName: zoneId,
  keyRequiredId: null,
  keyRequiredName: null,
  respawnTime: 0,
  dropCount: 0,
  randomDropCount: 0,
});

function data(overrides: Partial<MapEntityData> = {}): MapEntityData {
  return {
    monsters: [],
    npcs: [],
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
      monsterMin: 1,
      monsterMax: 50,
      gatheringMin: 1,
      gatheringMax: 5,
    },
    ...overrides,
  };
}

const viewport = { x: 0, y: 0, zoom: 0, width: 100, height: 100 };
const levels = getDefaultLevelFilter();
const visibility = { ...getDefaultLayerVisibility(), chests: true };

describe("accessible viewport markers", () => {
  test("shows only positioned market stalls when their layer is enabled", () => {
    const stall = {
      id: "market_stall_0",
      type: "market_stall",
      name: "Milldenn Market Stall 1",
      zoneId: "zone",
      zoneName: "Zone",
      staffedProbability: 1,
    } as const;
    const filtered = createFilteredData(
      data({
        market_stalls: [
          { ...stall, position: [1, 2] },
          { ...stall, id: "suppressed", position: null },
        ],
      }),
    );
    expect(
      markersInViewport(
        filtered,
        getDefaultLayerVisibility(),
        levels,
        null,
        viewport,
      ).total,
    ).toBe(0);
    const enabled = markersInViewport(
      filtered,
      urlStateToLayerVisibility(["market_stalls"]),
      levels,
      null,
      viewport,
    );
    expect(enabled.markers.map((row) => row.entity.id)).toEqual([stall.id]);
  });

  test("orders individual placements by distance and caps the list", () => {
    const chests = Array.from(
      { length: VIEWPORT_MARKER_LIMIT + 5 },
      (_, index) => chest(String(index), index),
    );
    const result = markersInViewport(
      createFilteredData(data({ chests: chests.reverse() })),
      visibility,
      levels,
      null,
      viewport,
    );
    expect(result.total).toBe(VIEWPORT_MARKER_LIMIT + 5);
    expect(result.markers).toHaveLength(VIEWPORT_MARKER_LIMIT);
    expect(result.markers[0].entity.id).toBe("0");
    expect(result.markers.at(-1)?.entity.id).toBe(
      String(VIEWPORT_MARKER_LIMIT - 1),
    );
  });

  test("the next page reaches the remaining placements and clamps after a filter change", () => {
    const chests = Array.from({ length: VIEWPORT_MARKER_LIMIT + 5 }, (_, i) =>
      chest(String(i), i, i === 0 ? "a" : "b"),
    );
    const filtered = createFilteredData(data({ chests }));
    const second = markersInViewport(
      filtered,
      visibility,
      levels,
      null,
      viewport,
      1,
    );
    expect(second.offset).toBe(VIEWPORT_MARKER_LIMIT);
    expect(second.markers.map((row) => row.entity.id)).toEqual(
      chests.slice(VIEWPORT_MARKER_LIMIT).map((c) => c.id),
    );
    const narrowed = markersInViewport(
      filtered,
      visibility,
      levels,
      "a",
      viewport,
      1,
    );
    expect(narrowed.offset).toBe(0);
    expect(narrowed.markers[0].entity).toBe(chests[0]);
    expect(
      markersInViewport(filtered, visibility, levels, "missing", viewport, 1),
    ).toEqual({ offset: 0, markers: [], total: 0 });
  });

  test("follows viewport bounds, layer controls and zone focus", () => {
    const filtered = createFilteredData(
      data({
        chests: [
          chest("near", 1),
          chest("outside", 51),
          chest("other", 2, "other"),
        ],
      }),
    );
    expect(
      markersInViewport(
        filtered,
        visibility,
        levels,
        "zone",
        viewport,
      ).markers.map((row) => row.entity.id),
    ).toEqual(["near"]);
    expect(
      markersInViewport(
        filtered,
        { ...visibility, chests: false },
        levels,
        null,
        viewport,
      ).total,
    ).toBe(0);
    expect(
      markersInViewport(filtered, visibility, levels, null, {
        ...viewport,
        x: 100,
      }).markers.map((row) => row.entity.id),
    ).toEqual(["outside"]);
  });

  test("applies tiers only to tier-filtered resources", () => {
    const plant: GatheringMapEntity = {
      id: "plant",
      name: "plant",
      resourceName: "plant",
      resourceId: "plant",
      type: "gathering_plant",
      position: [0, 0],
      zoneId: "zone",
      zoneName: "zone",
      selectionGroupId: "plant",
      level: 3,
      respawnTime: 0,
      toolRequiredId: null,
      toolRequiredName: null,
      dropCount: 0,
    };
    const spark: GatheringMapEntity = {
      ...plant,
      id: "spark",
      type: "gathering_spark",
    };
    const filtered = createFilteredData(data({ gathering: [plant, spark] }));
    const result = markersInViewport(
      filtered,
      { ...visibility, gatheringPlants: true, gatheringSparks: true },
      { ...levels, gatheringMin: 1, gatheringMax: 1 },
      null,
      viewport,
    );
    expect(result.markers.map((row) => row.entity.id)).toEqual(["spark"]);
  });

  test("includes ordinary NPCs only when one of their roles is enabled", () => {
    const npc: NpcMapEntity = {
      id: "npc",
      name: "npc",
      season: null,
      type: "npc",
      position: [0, 0],
      zoneId: "zone",
      zoneName: "zone",
      roleBitmask: 1,
      isNotable: false,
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
    };
    const filtered = createFilteredData(data({ npcs: [npc] }));
    expect(
      markersInViewport(
        filtered,
        { ...visibility, npcVendors: true },
        levels,
        null,
        viewport,
      ).total,
    ).toBe(1);
    expect(
      markersInViewport(
        filtered,
        { ...visibility, npcVendors: false },
        levels,
        null,
        viewport,
      ).total,
    ).toBe(0);
  });
});

describe("direct marker activation", () => {
  function points(xs: number[]) {
    return visibleMarkers(
      createFilteredData(
        data({ chests: xs.map((x, i) => chest(String(i), x)) }),
      ),
      visibility,
      levels,
      null,
    );
  }
  test("a covered marker stays reachable even at maximum zoom", () => {
    const rows = points([-1, 1, 1, 80]);
    expect(nearbyMarkers(rows, 1, 0, 3).map((row) => row.key)).toEqual([
      rows[1].key,
      rows[2].key,
    ]);
    expect(nearbyMarkers(rows, 1, 0, 0).map((row) => row.key)).toEqual([
      rows[1].key,
      rows[2].key,
      rows[0].key,
    ]);
  });
  test("a nearby tap reaches the isolated badge, a shared gap offers both and empty space remains empty", () => {
    const rows = points([0, 40]);
    const keys = (x: number, y: number, zoom = 0) =>
      nearbyMarkers(rows, x, y, zoom).map((row) => row.key);
    expect(keys(12, 0)).toEqual([rows[0].key]);
    expect(keys(18, 0)).toEqual(rows.map((row) => row.key));
    expect(keys(-22, 0)).toEqual([rows[0].key]);
    expect(keys(20, 0)).toEqual(rows.map((row) => row.key));
    expect(keys(0, 23)).toEqual([]);
    expect(keys(12, 0, 1)).toEqual([]);
  });
  test.each([-2.44, -1.48, 0, 1, 3])(
    "hit margins stay circular in CSS pixels at zoom %s",
    (zoom) => {
      const rows = points([0]);
      for (let direction = 0; direction < 8; direction++) {
        const angle = (direction * Math.PI) / 4;
        const hit = (pixels: number) =>
          nearbyMarkers(
            rows,
            (pixels * Math.cos(angle)) / 2 ** zoom,
            (pixels * Math.sin(angle)) / 2 ** zoom,
            zoom,
          );
        expect(hit(21.9).map((row) => row.key)).toEqual([rows[0].key]);
        expect(hit(22.1)).toEqual([]);
      }
    },
  );
  test("hits separate as the player zooms in and honor disabled layers", () => {
    const rows = points([0, 7.75]);
    expect(nearbyMarkers(rows, 0, 0, -2.44)).toHaveLength(2);
    expect(nearbyMarkers(rows, 0, 0, 3)).toHaveLength(1);
    expect(
      visibleMarkers(
        createFilteredData(data({ chests: [chest("x", 0)] })),
        { ...visibility, chests: false },
        levels,
        null,
      ),
    ).toEqual([]);
  });
});
