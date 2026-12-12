import { describe, expect, test } from "vitest";
import {
  MARKER_BORDER_CLASSES,
  MARKER_COLORS,
  MARKER_DEFAULT_VISIBILITY,
  MARKER_FILTERED_DATA_KEYS,
  MARKER_ICON_SIZES,
  MARKER_ICON_TYPES,
  MARKER_ICONS,
  MARKER_LABELS,
  MARKER_PLURAL_LABELS,
  MARKER_RADII,
  MARKER_Z_ORDER,
  MARKERS_BY_ENTITY,
  NPC_FACETS,
  markerRegistry,
  resolveMarker,
} from "./marker-registry";
import type {
  MonsterMapEntity,
  NpcMapEntity,
  PortalMapEntity,
} from "#lib/types/map.ts";

const monster = (flags: Partial<MonsterMapEntity> = {}): MonsterMapEntity => ({
  id: "spawn",
  type: "monster",
  name: "Test Creature",
  season: null,
  position: [1, 2],
  zoneId: "zone",
  zoneName: "Zone",
  monsterId: "monster",
  level: 1,
  isBoss: false,
  isWorldBoss: false,
  isElite: false,
  isFabled: false,
  isHunt: false,
  isPatrolling: false,
  patrolWaypoints: null,
  moveDistance: 0,
  respawnTime: 0,
  respawnProbability: 1,
  spawnTimeStart: 0,
  spawnTimeEnd: 0,
  baseExp: 0,
  dropCount: 0,
  bestiaryDropCount: 0,
  spawnType: "regular",
  sourceMonsterName: null,
  sourceMonsterId: null,
  sourceSpawnProbability: null,
  summonKillMonsterName: null,
  summonKillMonsterId: null,
  summonKillCount: null,
  blockerSpawnIds: null,
  sourceSpawnIds: null,
  altarIds: null,
  visualAssetLayout: null,
  ...flags,
});

describe("marker registry", () => {
  test("declares unique ids and paint order for every marker", () => {
    const markers = Object.values(markerRegistry);
    expect(new Set(markers.map((marker) => marker.id)).size).toBe(
      markers.length,
    );
    expect(new Set(markers.map((marker) => marker.z)).size).toBe(
      markers.length,
    );
    expect(markers.map((marker) => marker.id)).toEqual([
      "creatures",
      "hunts",
      "elites",
      "fabled",
      "bosses",
      "notableNpcs",
      "npc",
      "portals",
      "chests",
      "treasure",
      "altars",
      "traps",
      "houses",
      "market_stalls",
      "shrines",
      "gatheringPlants",
      "gatheringMinerals",
      "gatheringSparks",
      "gatheringFishing",
      "gatheringOther",
      "alchemyTables",
      "forges",
      "cookingOvens",
      "scribingTables",
    ]);
  });

  test("indexes marker presentations by entity family", () => {
    expect(MARKERS_BY_ENTITY.monster).toEqual([
      "creatures",
      "hunts",
      "elites",
      "fabled",
      "bosses",
    ]);
    expect(MARKERS_BY_ENTITY.npc).toEqual(["notableNpcs", "npc"]);
    expect(MARKERS_BY_ENTITY.gathering_resource).toEqual([
      "gatheringPlants",
      "gatheringMinerals",
      "gatheringSparks",
      "gatheringFishing",
      "gatheringOther",
    ]);
    expect(MARKERS_BY_ENTITY.alchemy_table).toEqual(["alchemyTables"]);
  });

  test("derives every presentation record from the same marker keys", () => {
    const markerIds = Object.keys(markerRegistry).sort();
    for (const record of [
      MARKER_COLORS,
      MARKER_ICONS,
      MARKER_ICON_TYPES,
      MARKER_ICON_SIZES,
      MARKER_RADII,
      MARKER_BORDER_CLASSES,
      MARKER_LABELS,
      MARKER_PLURAL_LABELS,
      MARKER_DEFAULT_VISIBILITY,
      MARKER_Z_ORDER,
      MARKER_FILTERED_DATA_KEYS,
    ]) {
      expect(Object.keys(record).sort()).toEqual(markerIds);
    }
    expect(MARKER_BORDER_CLASSES.chests).toBe("border-l-sky-500");
    expect(MARKER_RADII.gatheringFishing).toBe(3);
    expect(MARKER_FILTERED_DATA_KEYS).toMatchObject({
      notableNpcs: "notableNpcs",
      npc: "npcs",
      portals: "portals",
      gatheringPlants: "plants",
      gatheringFishing: "fishingSpots",
      gatheringOther: "otherGathering",
    });
  });

  test("preserves legacy marker presentation baselines", () => {
    expect(MARKER_COLORS).toMatchObject({
      creatures: [239, 68, 68],
      bosses: [6, 182, 212],
      fabled: [16, 185, 129],
      elites: [168, 85, 247],
      hunts: [234, 179, 8],
      notableNpcs: [245, 158, 11],
      npc: [59, 130, 246],
      portals: [34, 197, 94],
      chests: [14, 165, 233],
      treasure: [20, 184, 166],
      altars: [249, 115, 22],
      traps: [225, 29, 72],
      houses: [245, 158, 11],
      market_stalls: [16, 185, 129],
      gatheringPlants: [132, 204, 22],
      gatheringMinerals: [23, 37, 84],
      gatheringSparks: [168, 85, 247],
      gatheringFishing: [6, 182, 212],
      gatheringOther: [156, 163, 175],
      alchemyTables: [139, 92, 246],
      forges: [139, 92, 246],
      cookingOvens: [139, 92, 246],
      scribingTables: [139, 92, 246],
    });
    expect(MARKER_ICON_SIZES).toMatchObject({
      bosses: { base: 32, min: 28, max: 64 },
      fabled: { base: 28, min: 26, max: 60 },
      elites: { base: 26, min: 24, max: 56 },
      altars: { base: 26, min: 24, max: 56 },
      traps: { base: 20, min: 18, max: 44 },
      notableNpcs: { base: 22, min: 20, max: 48 },
      npc: { base: 18, min: 16, max: 40 },
      portals: { base: 22, min: 20, max: 48 },
      chests: { base: 20, min: 18, max: 44 },
      treasure: { base: 20, min: 18, max: 44 },
      houses: { base: 22, min: 20, max: 48 },
      market_stalls: { base: 22, min: 20, max: 48 },
      alchemyTables: { base: 20, min: 18, max: 44 },
      forges: { base: 20, min: 18, max: 44 },
      cookingOvens: { base: 20, min: 18, max: 44 },
      scribingTables: { base: 20, min: 18, max: 44 },
      hunts: { base: 18, min: 16, max: 40 },
      creatures: { base: 18, min: 16, max: 40 },
      gatheringPlants: { base: 16, min: 14, max: 36 },
      gatheringMinerals: { base: 16, min: 14, max: 36 },
      gatheringSparks: { base: 16, min: 14, max: 36 },
      gatheringFishing: { base: 16, min: 14, max: 36 },
      gatheringOther: { base: 16, min: 14, max: 36 },
    });
  });

  test("derives unique NPC visibility facets from role bits", () => {
    expect(NPC_FACETS).toHaveLength(23);
    expect(new Set(NPC_FACETS.map((facet) => facet.id)).size).toBe(23);
    expect(new Set(NPC_FACETS.map((facet) => facet.visibilityKey)).size).toBe(
      23,
    );
    expect(new Set(NPC_FACETS.map((facet) => facet.mask)).size).toBe(23);
    expect(
      NPC_FACETS.find((facet) => facet.id === "isChambersOfChaosKeeper"),
    ).toMatchObject({
      visibilityKey: "npcChambersOfChaosKeepers",
      mask: 1 << 22,
    });
    expect(
      NPC_FACETS.find((facet) => facet.id === "isTeleporter"),
    ).toMatchObject({
      visibilityKey: "npcTeleporters",
      mask: 1 << 18,
    });
    expect(
      NPC_FACETS.find((facet) => facet.id === "isAdventurerTaskgiver"),
    ).toMatchObject({
      visibilityKey: "npcAdventurerTasks",
    });
  });

  test("uses declared partition precedence for overlapping monster flags", () => {
    expect(resolveMarker(monster())).toBe("creatures");
    expect(resolveMarker(monster({ isHunt: true, isFabled: true }))).toBe(
      "fabled",
    );
    expect(resolveMarker(monster({ isElite: true, isFabled: true }))).toBe(
      "fabled",
    );
    expect(resolveMarker(monster({ isBoss: true, isFabled: true }))).toBe(
      "fabled",
    );
  });

  test("partitions notable NPCs from ordinary NPCs", () => {
    const ordinary = {
      type: "npc",
      isNotable: false,
    } as NpcMapEntity;
    const notable = {
      type: "npc",
      isNotable: true,
    } as NpcMapEntity;

    expect(resolveMarker(ordinary)).toBe("npc");
    expect(resolveMarker(notable)).toBe("notableNpcs");
    expect(markerRegistry.notableNpcs.defaultVisible).toBe(true);
    expect(markerRegistry.notableNpcs.layer.visibilityKey).toBe("notableNpcs");
  });

  test("keeps NPC roles as facets over one marker layer", () => {
    const npc = markerRegistry.npc as typeof markerRegistry.npc;
    expect(npc.facets).toHaveLength(23);
    expect(new Set(npc.facets?.map((facet) => facet.mask)).size).toBe(23);

    const row = {
      roleBitmask: 1 << 18,
    } as NpcMapEntity;
    expect(
      npc.facets?.find((facet) => facet.id === "isTeleporter")?.matches(row),
    ).toBe(true);
  });

  test("prefixes every decoration id with its owning marker", () => {
    const row = monster({ isPatrolling: true, moveDistance: 12 });
    const decorations = markerRegistry.creatures.decorations?.({
      row,
      markerId: markerRegistry.creatures.id,
    });
    expect(decorations?.every(({ id }) => id.startsWith("creatures:"))).toBe(
      true,
    );
  });

  test("requires normalized portal sub-zone fields for display names", () => {
    const row = {
      id: "portal",
      type: "portal",
      name: "Portal",
      position: [1, 2],
      zoneId: "from-zone",
      zoneName: "From Zone",
      destination: [3, 4],
      destinationZoneId: "to-zone",
      destinationZoneName: "To Zone",
      isClosed: false,
      requiredItemId: null,
      requiredItemName: null,
      requiredItemRedacted: false,
      requiresEveryoneKey: false,
      requiredLevel: 0,
      requiredItemLevel: 0,
      needMonsterDeadId: null,
      needMonsterDeadName: null,
      killRequirementSpawnIds: null,
      fromSubZoneName: "From Sub-zone",
      destinationSubZoneName: "To Sub-zone",
    } satisfies PortalMapEntity;

    expect(markerRegistry.portals.displayName?.(row)).toBe(
      "From Sub-zone → To Sub-zone",
    );
  });
});
