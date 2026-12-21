import { describe, expect, test } from "vitest";
import type {
  GatheringMapEntity,
  MapEntityData,
  MonsterMapEntity,
} from "#lib/types/map.ts";
import {
  computeSelectionData,
  computeSelectionFromGroups,
  createEntityIndex,
  markerIdentity,
} from "./selection";
import { resolvePhysicalSelection } from "./resolve-selection";

function fishingSpot(
  id: string,
  position: [number, number] | null,
): GatheringMapEntity {
  return {
    id,
    type: "gathering_fish",
    name: "Rough Fishing Spot",
    resourceName: "Rough Fishing Spot",
    resourceId: "rough_fishing_spot",
    selectionGroupId: "rough_fishing_spot",
    position,
    zoneId: "zone",
    zoneName: "Zone",
    level: 1,
    respawnTime: 0,
    toolRequiredId: "rusty_fishing_rod",
    toolRequiredName: "Rusty Fishing Rod",
    dropCount: 1,
  };
}

function mapData(gathering: GatheringMapEntity[]): MapEntityData {
  return {
    monsters: [],
    npcs: [],
    portals: [],
    chests: [],
    treasure: [],
    altars: [],
    traps: [],
    gathering,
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
  };
}

describe("map selection", () => {
  test("a market stall can be selected both directly and as an item source", () => {
    const data = mapData([]);
    data.market_stalls.push({
      id: "market_stall_7",
      type: "market_stall",
      name: "Milldenn Market Stall 8",
      position: [1, 2],
      zoneId: "crescent_coast",
      zoneName: "Crescent Coast",
      staffedProbability: 0.25,
    });
    const index = createEntityIndex(data);
    const selected = resolvePhysicalSelection(
      "market_stall",
      "market_stall_7",
      data,
    );
    expect(selected).toMatchObject({
      popup: { type: "entity", entity: data.market_stalls[0] },
      highlight: { entityId: "market_stall_7", entityType: "market_stall" },
    });
    expect(
      computeSelectionFromGroups(index, [
        { category: "market_stall", ids: ["market_stall_7"] },
      ]),
    ).toEqual(data.market_stalls);
  });

  test("unpositioned NPCs keep a popup but never shadow a positioned spawn", () => {
    const data = mapData([]);
    const npc: MapEntityData["npcs"][number] = {
      type: "npc",
      id: "merchant",
      name: "Merchant",
      position: null,
      zoneId: null,
      zoneName: "Unknown",
      season: null,
      roleBitmask: 0,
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
    data.npcs.push(npc);
    expect(resolvePhysicalSelection("npc", npc.id, data)).toMatchObject({
      popup: { type: "entity", entity: npc },
      highlight: null,
    });
    expect(
      computeSelectionData(createEntityIndex(data), "npc", npc.id),
    ).toEqual([]);
    const visible = { ...npc, position: [1, 2] as [number, number] };
    data.npcs.push(visible);
    expect(resolvePhysicalSelection("notable_npc", npc.id, data).popup).toEqual(
      { type: "entity", entity: visible },
    );
    expect(
      computeSelectionData(createEntityIndex(data), "npc", npc.id),
    ).toEqual([visible]);
  });

  function monsterFixture() {
    const northern: MonsterMapEntity = {
      id: "northern",
      monsterId: "mummy",
      name: "Mummy",
      season: null,
      type: "monster",
      position: [1, 2],
      zoneId: "north",
      zoneName: "North",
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
    };
    const dungeon: MonsterMapEntity = {
      ...northern,
      id: "dungeon",
      position: [3, 4],
      zoneId: "dungeon",
    };
    const suppressed: MonsterMapEntity = {
      ...northern,
      id: "suppressed",
      position: null,
    };
    return { northern, dungeon, suppressed };
  }

  test("altar-only monsters delegate to all altars until a positioned spawn is available", () => {
    const { suppressed, northern } = monsterFixture();
    const hidden = { ...suppressed, id: "mummy", altarIds: ["east", "west"] };
    const data = mapData([]);
    data.monsters = [hidden];
    data.altars = hidden.altarIds.map((id, i) => ({
      id,
      type: "altar",
      name: id,
      zoneId: "north",
      zoneName: "North",
      position: [i, 2],
      altarType: "forgotten",
      minLevel: 0,
      activationItemId: null,
      activationItemName: null,
      radiusEvent: 0,
      eventPosition: null,
      eventSpawnPositions: [],
      totalWaves: 1,
      rewardCommonName: null,
      rewardMagicName: null,
      rewardEpicName: null,
      rewardLegendaryName: null,
      finalBossNames: [],
      finalBossIds: [],
    }));
    const result = resolvePhysicalSelection("monster", "mummy", data);
    expect(result.popup).toEqual({ type: "entity", entity: hidden });
    expect(
      computeSelectionFromGroups(
        createEntityIndex(data),
        result.highlight?.overrideGroups ?? null,
      ),
    ).toEqual(data.altars);
    data.monsters.push(northern);
    const visible = resolvePhysicalSelection("monster", "mummy", data);
    expect(visible.popup).toEqual({ type: "entity", entity: northern });
    expect(visible.highlight?.overrideGroups).toBeUndefined();
  });

  test("clicks group boss spawns but placement links retain their requested identity", () => {
    const { northern } = monsterFixture();
    const boss: MonsterMapEntity = { ...northern, type: "boss", isBoss: true };
    expect(markerIdentity(boss)).toEqual({
      entityType: "monster",
      entityId: "mummy",
    });
    const selected = resolvePhysicalSelection("boss", boss.id, {
      ...mapData([]),
      monsters: [boss],
    });
    expect(markerIdentity(boss, selected.selectionId)).toEqual({
      entityType: "monster",
      entityId: "northern",
    });
  });

  test("item loot overrides highlight one eligible placement rather than every matching template", () => {
    const { northern, dungeon, suppressed } = monsterFixture();
    const data = { ...mapData([]), monsters: [northern, dungeon, suppressed] };
    const index = createEntityIndex(data);
    expect(
      computeSelectionFromGroups(index, [
        {
          category: "monster",
          ids: ["dungeon", "suppressed"],
          exactPlacement: true,
        },
      ]).map((entity) => entity.id),
    ).toEqual(["dungeon"]);
    expect(
      computeSelectionData(index, "monster", "mummy").map(
        (entity) => entity.id,
      ),
    ).toEqual(["northern", "dungeon"]);
    for (const leading of [suppressed, { ...suppressed, id: "mummy" }]) {
      const group = resolvePhysicalSelection("monster", "mummy", {
        ...data,
        monsters: [leading, northern, dungeon],
      });
      expect(group.popup).toEqual({ type: "entity", entity: northern });
      expect(group.highlight).toEqual({
        entityId: "mummy",
        entityType: "monster",
      });
    }
    expect(
      resolvePhysicalSelection("monster", "suppressed", data).highlight,
    ).toBeNull();
    const selected = resolvePhysicalSelection("monster", "dungeon", data);
    expect(selected.popup).toEqual({ type: "entity", entity: dungeon });
    expect(
      computeSelectionFromGroups(
        index,
        selected.highlight?.overrideGroups ?? [],
      ).map((entity) => entity.id),
    ).toEqual(["dungeon"]);
  });
  test("a fishing click groups variants while an exact URL preserves its placement", () => {
    const spot = fishingSpot("east", [1, 2]);
    const data = mapData([spot, fishingSpot("west", [3, 4])]);
    const click = markerIdentity(spot);
    expect(
      computeSelectionData(
        createEntityIndex(data),
        click.entityType,
        click.entityId,
      ),
    ).toEqual(data.gathering);
    const link = resolvePhysicalSelection(click.entityType, "east", data);
    expect(markerIdentity(spot, link.selectionId).entityId).toBe("east");
    expect(
      computeSelectionFromGroups(
        createEntityIndex(data),
        link.highlight?.overrideGroups ?? null,
      ),
    ).toEqual([spot]);
  });
  test("direct fishing spot selection still highlights the shared spot group", () => {
    const index = createEntityIndex(
      mapData([
        fishingSpot("rough_fishing_spot_a", [1, 1]),
        fishingSpot("rough_fishing_spot_b", [2, 2]),
      ]),
    );

    expect(
      computeSelectionData(index, "resource", "rough_fishing_spot").map(
        (entity) => entity.id,
      ),
    ).toEqual(["rough_fishing_spot_a", "rough_fishing_spot_b"]);
  });

  test("item gather-source overrides highlight exact fishing spot variants", () => {
    const index = createEntityIndex(
      mapData([
        fishingSpot("rough_fishing_spot_a", [1, 1]),
        fishingSpot("rough_fishing_spot_b", [2, 2]),
      ]),
    );

    expect(
      computeSelectionFromGroups(index, [
        { category: "resource", ids: ["rough_fishing_spot_b"] },
      ]).map((entity) => entity.id),
    ).toEqual(["rough_fishing_spot_b"]);
  });

  test("source hover uses the definition group while item focus uses exact providers", () => {
    const a = fishingSpot("a", [1, 1]);
    const b = fishingSpot("b", [2, 2]);
    const index = createEntityIndex(mapData([a, b]));
    expect(
      computeSelectionFromGroups(index, [
        { category: "resource", ids: ["rough_fishing_spot"] },
      ]).map((entity) => entity.id),
    ).toEqual(["a", "b"]);
    expect(
      computeSelectionFromGroups(index, [
        { category: "resource", ids: ["b"], exactPlacement: true },
      ]).map((entity) => entity.id),
    ).toEqual(["b"]);
  });

  test("group selection prefers visible providers without exposing suppressed positions", () => {
    const hidden = fishingSpot("hidden", null);
    const visible = fishingSpot("visible", [1, 1]);
    const data = mapData([hidden, visible]);
    const selection = resolvePhysicalSelection(
      "resource",
      "rough_fishing_spot",
      data,
    );
    expect(selection.popup).toEqual({ type: "entity", entity: visible });
    expect(
      computeSelectionData(
        createEntityIndex(data),
        "resource",
        "rough_fishing_spot",
      ).map((entity) => entity.id),
    ).toEqual(["visible"]);
  });

  test("excluded-zone fishing spots show a popup without a highlight", () => {
    const entity = fishingSpot("ancient_fishing_spot_temple", null);
    const resolved = resolvePhysicalSelection(
      "resource",
      entity.id,
      mapData([entity]),
    );

    expect(resolved.popup).toEqual({ type: "entity", entity });
    expect(resolved.highlight).toBeNull();
  });
});
