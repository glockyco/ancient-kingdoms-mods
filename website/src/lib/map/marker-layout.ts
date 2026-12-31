import type { AnyMapEntity } from "#lib/types/map.ts";
import type { ViewportMarker } from "./viewport-markers";
import { resolveMarker, markerRegistry } from "./marker-registry";

const hitRadius = 22;
// Badges keep this size and their true position at every zoom, also where they
// overlap, because players read the map by the color and symbol of each badge.
// Count badges for dense groups were tried and hid both.
export function badgeSize(size: number) {
  return Math.max(26, size);
}
export function entitySize(row: AnyMapEntity) {
  const id = resolveMarker(row);
  return badgeSize(id ? markerRegistry[id].iconSize : 0);
}

// A rendered pixel is authoritative. Only use distance for the extra
// activation margin around a badge, never to override the visible icon.
export function pickMarker(
  markers: readonly ViewportMarker[],
  x: number,
  y: number,
  zoom: number,
  painted: AnyMapEntity | null,
) {
  if (painted) return painted;
  const scaleSquared = 2 ** (2 * zoom);
  let nearest: ViewportMarker | null = null;
  let limit = hitRadius ** 2;
  for (const row of markers) {
    const position = row.entity.position;
    if (!position) continue;
    const distance =
      ((position[0] - x) ** 2 + (position[1] - y) ** 2) * scaleSquared;
    if (distance > limit) continue;
    if (distance === limit && nearest && nearest.marker.z > row.marker.z)
      continue;
    nearest = row;
    limit = distance;
  }
  return nearest?.entity ?? null;
}
