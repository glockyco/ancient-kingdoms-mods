import type {
  AnyMapEntity,
  FilteredMapData,
  LayerVisibility,
  LevelFilter,
} from "#lib/types/map.ts";
import { NPC_FACETS, markerRegistry, type MarkerDef } from "./marker-registry";

export interface MarkerViewport {
  x: number;
  y: number;
  zoom: number;
  width: number;
  height: number;
}

export interface ViewportMarker {
  key: string;
  entity: AnyMapEntity;
  /** The registry marker that the map draws for this entity. */
  marker: MarkerDef;
  name: string;
  distanceSquared: number;
}

export interface ViewportMarkerList {
  markers: ViewportMarker[];
  total: number;
  offset: number;
}

export const VIEWPORT_MARKER_LIMIT = 40;

/** Match the registry point layers, including their zone, level and NPC facets. */
export function markersInViewport(
  filtered: FilteredMapData,
  visibility: LayerVisibility,
  levels: LevelFilter,
  focusedZoneId: string | null,
  viewport: MarkerViewport,
  page = 0,
): ViewportMarkerList {
  const markers = visibleMarkers(
    filtered,
    visibility,
    levels,
    focusedZoneId,
    viewport,
  );
  markers.sort(
    (a, b) =>
      a.distanceSquared - b.distanceSquared || a.key.localeCompare(b.key),
  );
  return markerPage(markers, page);
}

// Use the same filter predicates for the accessible list and the density pass.
// With no viewport the layout is world-anchored and stable during panning.
export function visibleMarkers(
  filtered: FilteredMapData,
  visibility: LayerVisibility,
  levels: LevelFilter,
  focusedZoneId: string | null,
  viewport?: MarkerViewport,
): ViewportMarker[] {
  const halfWidth = viewport
    ? viewport.width / 2 ** viewport.zoom / 2
    : Infinity;
  const halfHeight = viewport
    ? viewport.height / 2 ** viewport.zoom / 2
    : Infinity;
  const markers: ViewportMarker[] = [];
  for (const marker of Object.values(markerRegistry) as MarkerDef[]) {
    const { visibilityKey, filter } = marker.layer;
    if (visibilityKey !== null && !visibility[visibilityKey]) continue;
    for (const entity of filtered[marker.filteredDataKey] as AnyMapEntity[]) {
      const position = entity.position;
      if (!position) continue;
      const dx = position[0] - (viewport?.x ?? 0);
      const dy = position[1] - (viewport?.y ?? 0);
      if (Math.abs(dx) > halfWidth || Math.abs(dy) > halfHeight) continue;
      if (
        focusedZoneId &&
        entity.zoneId !== focusedZoneId &&
        !(
          filter === "portal" &&
          entity.type === "portal" &&
          !entity.isClosed &&
          entity.destinationZoneId === focusedZoneId
        )
      )
        continue;
      if (
        filter === "monster-level" &&
        "level" in entity &&
        (entity.level < levels.monsterMin || entity.level > levels.monsterMax)
      )
        continue;
      if (
        filter === "gathering-level" &&
        "level" in entity &&
        (entity.level < levels.gatheringMin ||
          entity.level > levels.gatheringMax)
      )
        continue;
      if (
        filter === "npc" &&
        (entity.type !== "npc" ||
          !NPC_FACETS.some(
            (facet) => visibility[facet.visibilityKey] && facet.matches(entity),
          ))
      )
        continue;
      markers.push({
        key: `${marker.id}:${entity.id}:${position[0]}:${position[1]}`,
        entity,
        marker,
        name: marker.displayName?.(entity) ?? entity.name,
        distanceSquared: dx * dx + dy * dy,
      });
    }
  }
  return markers;
}

export function markerPage(
  markers: ViewportMarker[],
  page: number,
): ViewportMarkerList {
  // A filter or zoom change can remove the current page.
  const last = Math.max(
    0,
    Math.ceil(markers.length / VIEWPORT_MARKER_LIMIT) - 1,
  );
  const offset = Math.max(0, Math.min(page, last)) * VIEWPORT_MARKER_LIMIT;
  return {
    offset,
    markers: markers.slice(offset, offset + VIEWPORT_MARKER_LIMIT),
    total: markers.length,
  };
}
