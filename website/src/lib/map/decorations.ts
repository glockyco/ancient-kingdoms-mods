import type { LayerContext, LayerConstructor } from "./layers";
import { markerRegistry, type DecorationFamily } from "./marker-registry";
import type {
  MonsterMapEntity,
  NpcMapEntity,
  TrapMapEntity,
  PortalMapEntity,
  AltarMapEntity,
} from "#lib/types/map.ts";
import {
  ARC_COLORS,
  PATROL_COLORS,
  RELATION_ARC_COLORS,
  MOVEMENT_COLORS,
  ALTAR_RADIUS_COLORS,
  TRAP_AREA_COLORS,
} from "./config";
import {
  EMPTY_PATROL_DATA,
  EMPTY_RELATION_ARCS,
  type PatrolPathData,
  type RelationArcData,
} from "./selection";
type Context = LayerContext & { zoneFilterExt: unknown };
type Layers = { areas?: unknown[]; arcs?: unknown[]; destinations?: unknown[] };
/**
 * Create patrol path layers from pre-computed data.
 * Data should be computed via $derived using computePatrolPathData().
 */
function createPatrolPathLayers(
  patrolData: PatrolPathData,
  ScatterplotLayer: LayerConstructor,
  LineLayer: LayerConstructor,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any[] {
  if (patrolData === EMPTY_PATROL_DATA || patrolData.segments.length === 0) {
    return [];
  }

  return [
    // Spawn-to-patrol connections (dimmer, rendered first/below)
    new LineLayer({
      id: "patrol-spawn-connections",
      data: patrolData.spawnConnections,
      visible: true,
      getSourcePosition: (d: PatrolPathData["spawnConnections"][0]) => d.source,
      getTargetPosition: (d: PatrolPathData["spawnConnections"][0]) => d.target,
      getColor: PATROL_COLORS.spawnConnection,
      getWidth: 2,
      widthUnits: "pixels",
      pickable: false,
    }),

    // Patrol path lines (closed loop)
    new LineLayer({
      id: "patrol-paths",
      data: patrolData.segments,
      visible: true,
      getSourcePosition: (d: PatrolPathData["segments"][0]) => d.source,
      getTargetPosition: (d: PatrolPathData["segments"][0]) => d.target,
      getColor: PATROL_COLORS.path,
      getWidth: 2,
      widthUnits: "pixels",
      pickable: false,
    }),

    // Patrol waypoint markers
    new ScatterplotLayer({
      id: "patrol-waypoints",
      data: patrolData.waypoints,
      visible: true,
      getPosition: (d: [number, number]) => d,
      getFillColor: PATROL_COLORS.waypoint,
      getRadius: 3,
      radiusUnits: "pixels",
      radiusMinPixels: 2,
      radiusMaxPixels: 6,
      pickable: false,
    }),
  ];
}

function movement({
  selectedEntity,
  patrolPathData = EMPTY_PATROL_DATA,
  modules: { ScatterplotLayer, LineLayer },
}: Context): Layers {
  const patrolPathLayers = createPatrolPathLayers(
    patrolPathData,
    ScatterplotLayer,
    LineLayer,
  );

  // Wander range layer - shows movement radius around selected entity
  // Only visible when selectedEntity has moveDistance > 0 AND is not patrolling
  // (patrolling entities use waypoints instead of random wandering)
  const hasWanderRange =
    selectedEntity &&
    selectedEntity.position !== null &&
    "moveDistance" in selectedEntity &&
    !(selectedEntity as MonsterMapEntity | NpcMapEntity).isPatrolling &&
    (selectedEntity as MonsterMapEntity | NpcMapEntity).moveDistance > 0;
  const wanderRangeData = hasWanderRange
    ? [
        {
          position: selectedEntity.position,
          radius: (selectedEntity as MonsterMapEntity | NpcMapEntity)
            .moveDistance,
        },
      ]
    : [];
  const wanderRangeLayer = new ScatterplotLayer({
    id: "wander-range",
    data: wanderRangeData,
    visible: wanderRangeData.length > 0,
    getPosition: (d: { position: [number, number]; radius: number }) =>
      d.position,
    getRadius: (d: { position: [number, number]; radius: number }) => d.radius,
    radiusUnits: "common",
    getFillColor: MOVEMENT_COLORS.wanderFill,
    getLineColor: MOVEMENT_COLORS.wanderStroke,
    stroked: true,
    lineWidthUnits: "pixels",
    lineWidthMinPixels: 1,
    lineWidthMaxPixels: 2,
    pickable: false,
  });

  return { areas: [...patrolPathLayers, wanderRangeLayer] };
}

function altar({
  selectedEntity,
  modules: { ScatterplotLayer },
}: Context): Layers {
  // Altar event radius layer - shows the area for altar events when an altar is selected.
  // Source: server-scripts/DefaultEvent.cs:CheckPlayersUp; server-scripts/AvatarEvent.cs:CheckPlayersUp. The
  // radius centres on the event object, which can sit several yards from the altar.
  const selectedAltar =
    selectedEntity?.type === "altar"
      ? (selectedEntity as AltarMapEntity)
      : null;
  const altarRadiusData =
    selectedAltar?.eventPosition && selectedAltar.radiusEvent > 0
      ? [
          {
            position: selectedAltar.eventPosition,
            radius: selectedAltar.radiusEvent,
          },
        ]
      : [];
  const altarEventRadiusLayer = new ScatterplotLayer({
    id: "altar-event-radius",
    data: altarRadiusData,
    visible: altarRadiusData.length > 0,
    getPosition: (d: { position: [number, number]; radius: number }) =>
      d.position,
    getRadius: (d: { position: [number, number]; radius: number }) => d.radius,
    radiusUnits: "common",
    getFillColor: ALTAR_RADIUS_COLORS.fill,
    getLineColor: ALTAR_RADIUS_COLORS.stroke,
    stroked: true,
    lineWidthUnits: "pixels",
    lineWidthMinPixels: 1,
    lineWidthMaxPixels: 2,
    pickable: false,
  });

  // Wave spawn points of the selected altar. Each monster then heads for the
  // player who started the event (server-scripts/DefaultEvent.cs:SummonMonsters).
  const altarSpawnLayer = new ScatterplotLayer({
    id: "altar-spawn-points",
    data: selectedAltar?.eventSpawnPositions ?? [],
    visible: (selectedAltar?.eventSpawnPositions.length ?? 0) > 0,
    getPosition: (d: [number, number]) => d,
    getFillColor: ALTAR_RADIUS_COLORS.spawnFill,
    getLineColor: ALTAR_RADIUS_COLORS.spawnStroke,
    getRadius: 4,
    radiusUnits: "pixels",
    radiusMinPixels: 3,
    radiusMaxPixels: 6,
    stroked: true,
    lineWidthUnits: "pixels",
    lineWidthMinPixels: 1,
    pickable: false,
  });

  return { areas: [altarEventRadiusLayer, altarSpawnLayer] };
}

function relations({
  relationArcData = EMPTY_RELATION_ARCS,
  modules: { ScatterplotLayer, LineLayer },
}: Context): Layers {
  // Relation arcs layer (connects summon spawns to blocker spawns)
  const relationArcsLayer = new LineLayer({
    id: "relation-arcs",
    data: relationArcData.arcs,
    visible: relationArcData.arcs.length > 0,
    getSourcePosition: (d: RelationArcData["arcs"][0]) => d.source,
    getTargetPosition: (d: RelationArcData["arcs"][0]) => d.target,
    getColor: RELATION_ARC_COLORS.arc,
    getWidth: 2,
    widthUnits: "pixels",
    pickable: false,
  });

  // Relation arc endpoint markers (small dots at target positions)
  const relationArcEndpointsLayer = new ScatterplotLayer({
    id: "relation-arc-endpoints",
    data: relationArcData.endpoints,
    visible: relationArcData.endpoints.length > 0,
    getPosition: (d: [number, number]) => d,
    getFillColor: RELATION_ARC_COLORS.endpoint,
    getRadius: 3,
    radiusUnits: "pixels",
    radiusMinPixels: 2,
    radiusMaxPixels: 6,
    pickable: false,
  });

  return { arcs: [relationArcsLayer, relationArcEndpointsLayer] };
}

function portal({
  selectedPortalId,
  callbacks,
  filtered,
  visibility,
  focusedZoneId,
  zoneFilterExt,
  modules: { LineLayer, ScatterplotLayer },
}: Context): Layers {
  const portalArcsLayer = new LineLayer({
    id: "portal-arcs",
    data: filtered.portalsWithDestinations,
    visible: visibility.portalArcs,
    getSourcePosition: (d: PortalMapEntity) => d.position,
    getTargetPosition: (d: PortalMapEntity) => d.destination,
    getColor: (d: PortalMapEntity) =>
      d.id === selectedPortalId
        ? ARC_COLORS.portalHighlight.source
        : ARC_COLORS.portal.source,
    getWidth: (d: PortalMapEntity) => (d.id === selectedPortalId ? 4 : 2),
    widthUnits: "pixels",
    pickable: true,
    onHover: callbacks.onHover,
    extensions: [zoneFilterExt],
    getFilterValue: (d: PortalMapEntity) =>
      !focusedZoneId ||
      d.zoneId === focusedZoneId ||
      d.destinationZoneId === focusedZoneId
        ? 1
        : 0,
    filterRange: [1, 1],
    updateTriggers: {
      getColor: selectedPortalId,
      getWidth: selectedPortalId,
      getFilterValue: focusedZoneId,
    },
  });

  // Portal destination markers - small dots (like patrol waypoints)
  const portalDestinationsLayer = new ScatterplotLayer({
    id: "portal-destinations",
    data: filtered.portalsWithDestinations,
    visible: visibility.portals,
    getPosition: (d: PortalMapEntity) => d.destination,
    getFillColor: markerRegistry.portals.color,
    getRadius: 3,
    radiusUnits: "pixels",
    radiusMinPixels: 2,
    radiusMaxPixels: 6,
    pickable: false,
    extensions: [zoneFilterExt],
    getFilterValue: (d: PortalMapEntity) =>
      !focusedZoneId ||
      d.zoneId === focusedZoneId ||
      d.destinationZoneId === focusedZoneId
        ? 1
        : 0,
    filterRange: [1, 1],
    updateTriggers: {
      getFilterValue: focusedZoneId,
    },
  });

  return { arcs: [portalArcsLayer], destinations: [portalDestinationsLayer] };
}

function trap({
  selectedEntity,
  callbacks,
  filtered,
  visibility,
  focusedZoneId,
  zoneFilterExt,
  modules: { PolygonLayer, LineLayer, ScatterplotLayer },
}: Context): Layers {
  const selectedTrapId =
    selectedEntity?.type === "trap" ? selectedEntity.id : null;

  const trapTeleportArcsLayer = new LineLayer({
    id: "trap-teleport-arcs",
    data: filtered.trapsWithDestinations,
    visible: visibility.traps,
    getSourcePosition: (d: TrapMapEntity) => d.position,
    getTargetPosition: (d: TrapMapEntity) => d.teleportPosition,
    getColor: (d: TrapMapEntity) =>
      d.id === selectedTrapId
        ? ARC_COLORS.trapHighlight.source
        : ARC_COLORS.trap.source,
    getWidth: (d: TrapMapEntity) => (d.id === selectedTrapId ? 4 : 2),
    widthUnits: "pixels",
    pickable: true,
    onHover: callbacks.onHover,
    extensions: [zoneFilterExt],
    getFilterValue: (d: TrapMapEntity) =>
      !focusedZoneId ||
      d.zoneId === focusedZoneId ||
      d.teleportZoneId === focusedZoneId
        ? 1
        : 0,
    filterRange: [1, 1],
    updateTriggers: {
      getColor: selectedTrapId,
      getWidth: selectedTrapId,
      getFilterValue: focusedZoneId,
    },
  });

  const trapTeleportDestinationsLayer = new ScatterplotLayer({
    id: "trap-teleport-destinations",
    data: filtered.trapsWithDestinations,
    visible: visibility.traps,
    getPosition: (d: TrapMapEntity) => d.teleportPosition,
    getFillColor: markerRegistry.traps.color,
    getRadius: 3,
    radiusUnits: "pixels",
    radiusMinPixels: 2,
    radiusMaxPixels: 6,
    pickable: false,
    extensions: [zoneFilterExt],
    getFilterValue: (d: TrapMapEntity) =>
      !focusedZoneId ||
      d.zoneId === focusedZoneId ||
      d.teleportZoneId === focusedZoneId
        ? 1
        : 0,
    filterRange: [1, 1],
    updateTriggers: {
      getFilterValue: focusedZoneId,
    },
  });
  const trapAreaData =
    selectedEntity?.type === "trap"
      ? ((selectedEntity as TrapMapEntity).areaPaths ?? []).map((ring) => ({
          polygon: ring,
        }))
      : [];
  // Two passes: a dark halo carries the shape over bright terrain, the light
  // stroke on top carries it over dark terrain.
  const trapAreaHaloLayer = new PolygonLayer({
    id: "trap-area-halo",
    data: trapAreaData,
    visible: trapAreaData.length > 0,
    getPolygon: (d: { polygon: [number, number][] }) => d.polygon,
    getFillColor: TRAP_AREA_COLORS.fill,
    getLineColor: TRAP_AREA_COLORS.halo,
    filled: true,
    stroked: true,
    lineWidthUnits: "pixels",
    lineWidthMinPixels: 6,
    lineWidthMaxPixels: 8,
    pickable: false,
  });

  const trapAreaLayer = new PolygonLayer({
    id: "trap-area",
    data: trapAreaData,
    visible: trapAreaData.length > 0,
    getPolygon: (d: { polygon: [number, number][] }) => d.polygon,
    getLineColor: TRAP_AREA_COLORS.stroke,
    filled: false,
    stroked: true,
    lineWidthUnits: "pixels",
    lineWidthMinPixels: 2,
    lineWidthMaxPixels: 3,
    pickable: false,
  });

  return {
    areas: [trapAreaHaloLayer, trapAreaLayer],
    arcs: [trapTeleportArcsLayer],
    destinations: [trapTeleportDestinationsLayer],
  };
}

function teleporter({
  filtered,
  visibility,
  focusedZoneId,
  zoneFilterExt,
  modules: { LineLayer, ScatterplotLayer },
}: Context): Layers {
  // Teleporter NPC arcs - connect NPC to teleport destination
  const teleporterArcsLayer = new LineLayer({
    id: "teleporter-arcs",
    data: filtered.teleportersWithDestinations,
    visible: visibility.npcTeleporters,
    getSourcePosition: (d: NpcMapEntity) => d.position,
    getTargetPosition: (d: NpcMapEntity) => d.teleportDestination,
    getColor: ARC_COLORS.teleporter.source,
    getWidth: 2,
    widthUnits: "pixels",
    pickable: false,
    extensions: [zoneFilterExt],
    getFilterValue: (d: NpcMapEntity) =>
      !focusedZoneId ||
      d.zoneId === focusedZoneId ||
      d.teleportZoneId === focusedZoneId
        ? 1
        : 0,
    filterRange: [1, 1],
    updateTriggers: {
      getFilterValue: focusedZoneId,
    },
  });

  // Teleporter destination markers - small dots at destination
  const teleporterDestinationsLayer = new ScatterplotLayer({
    id: "teleporter-destinations",
    data: filtered.teleportersWithDestinations,
    visible: visibility.npcTeleporters,
    getPosition: (d: NpcMapEntity) => d.teleportDestination,
    getFillColor: ARC_COLORS.teleporter.source.slice(0, 3) as [
      number,
      number,
      number,
    ],
    getRadius: 3,
    radiusUnits: "pixels",
    radiusMinPixels: 2,
    radiusMaxPixels: 6,
    pickable: false,
    extensions: [zoneFilterExt],
    getFilterValue: (d: NpcMapEntity) =>
      !focusedZoneId ||
      d.zoneId === focusedZoneId ||
      d.teleportZoneId === focusedZoneId
        ? 1
        : 0,
    filterRange: [1, 1],
    updateTriggers: {
      getFilterValue: focusedZoneId,
    },
  });

  return {
    arcs: [teleporterArcsLayer],
    destinations: [teleporterDestinationsLayer],
  };
}

// Paint all areas below discovery geometry, arcs below points, and destinations
// immediately before NPCs. Multiple marker kinds share a single batch.
export const decorationBuilders = {
  movement,
  altar,
  relations,
  portal,
  trap,
  teleporter,
} satisfies Record<DecorationFamily, (ctx: Context) => Layers>;
export function createDecorations(
  context: Context,
  owners: ReadonlySet<DecorationFamily>,
) {
  const areas: unknown[] = [],
    arcs: unknown[] = [],
    destinations: unknown[] = [];
  for (const family of Object.keys(decorationBuilders) as DecorationFamily[]) {
    if (!owners.has(family)) continue;
    const layers = decorationBuilders[family](context);
    if (layers.areas) areas.push(...layers.areas);
    if (layers.arcs) arcs.push(...layers.arcs);
    if (layers.destinations) destinations.push(...layers.destinations);
  }
  return { areas, arcs, destinations };
}
