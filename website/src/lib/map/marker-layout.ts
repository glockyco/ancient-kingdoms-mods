import type { AnyMapEntity } from "#lib/types/map.ts";
import type { ViewportMarker } from "./viewport-markers";
import { resolveMarker, markerRegistry } from "./marker-registry";

const hitRadius = 22;
export function badgeSize(size: number) {
  return Math.max(26, size);
}
export function entitySize(row: AnyMapEntity) {
  const id = resolveMarker(row);
  return badgeSize(id ? markerRegistry[id].iconSize : 0);
}

// Resolve ambiguity only on activation. Every enabled badge remains drawn at
// its real position, even where an opaque neighbor covers the entire glyph.
export function nearbyMarkers(
  markers: readonly ViewportMarker[],
  x: number,
  y: number,
  zoom: number,
) {
  const scaleSquared = 2 ** (2 * zoom);
  const hits: ViewportMarker[] = [];
  const margins: ViewportMarker[] = [];
  for (const row of markers) {
    const position = row.entity.position;
    if (!position) continue;
    const distanceSquared =
      ((position[0] - x) ** 2 + (position[1] - y) ** 2) * scaleSquared;
    if (distanceSquared > hitRadius ** 2) continue;
    const radius = badgeSize(row.marker.iconSize) / 2;
    const candidates = distanceSquared <= radius ** 2 ? hits : margins;
    candidates.push({ ...row, distanceSquared });
  }
  // An unambiguous press inside an icon beats adjacent extended margins.
  // For shared hits, offer the closest locations first, then paint order.
  return (hits.length ? hits : margins).sort(
    (a, b) =>
      a.distanceSquared - b.distanceSquared ||
      b.marker.z - a.marker.z ||
      a.key.localeCompare(b.key),
  );
}
