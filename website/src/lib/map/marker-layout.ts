import type { AnyMapEntity } from "#lib/types/map.ts";
import type { ViewportMarker } from "./viewport-markers";
import { resolveMarker, markerRegistry } from "./marker-registry";

export const GROUP_SIZE = 32;
const hitRadius = 22;
export function badgeSize(size: number) {
  return Math.max(26, size);
}
export function entitySize(row: AnyMapEntity) {
  const id = resolveMarker(row);
  return badgeSize(id ? markerRegistry[id].iconSize : 0);
}
export function zoomBand(zoom: number) {
  return Math.floor(zoom * 4) / 4;
}

export interface MarkerGroup {
  position: [number, number];
  rows: ViewportMarker[];
}
export interface MarkerLayout {
  groups: MarkerGroup[];
  singles: Set<AnyMapEntity>;
  groupByEntity: Map<AnyMapEntity, MarkerGroup>;
  byMarker: Map<string, AnyMapEntity[]>;
  targets: MarkerGroup[];
}

// Bin by world space, checking adjacent cells as well. A group is anchored
// to a real member, so locations never drift or chain across an entire zone.
export function layoutMarkers(
  rows: ViewportMarker[],
  zoom: number,
  primary?: AnyMapEntity | null,
): MarkerLayout {
  const spacing = (GROUP_SIZE + 2) / 2 ** zoomBand(zoom);
  const bins = new Map<string, MarkerGroup[]>();
  const targets: MarkerGroup[] = [];
  // Give the selected placement first choice of anchor, then follow
  // paint priority. Preserve source order within a marker family.
  const ordered = rows.toSorted(
    (a, b) =>
      Number(b.entity === primary) - Number(a.entity === primary) ||
      b.marker.z - a.marker.z,
  );
  for (const row of ordered) {
    const position = row.entity.position;
    if (!position) continue;
    const [x, y] = position;
    const col = Math.floor(x / spacing),
      line = Math.floor(y / spacing);
    let nearest: MarkerGroup | undefined;
    let limit = spacing ** 2;
    for (let i = col - 1; i <= col + 1; i++) {
      for (let j = line - 1; j <= line + 1; j++) {
        const bin = bins.get(i + ":" + j);
        if (!bin) continue;
        for (const group of bin) {
          const dist =
            (x - group.position[0]) ** 2 + (y - group.position[1]) ** 2;
          if (dist < limit) {
            nearest = group;
            limit = dist;
          }
        }
      }
    }
    if (nearest) nearest.rows.push(row);
    else {
      const group = { position, rows: [row] };
      const key = col + ":" + line;
      const bin = bins.get(key);
      if (bin) bin.push(group);
      else bins.set(key, [group]);
      targets.push(group);
    }
  }
  const groupByEntity = new Map<AnyMapEntity, MarkerGroup>();
  const singles = new Set<AnyMapEntity>();
  const groups: MarkerGroup[] = [];
  for (const target of targets) {
    if (target.rows.length === 1) singles.add(target.rows[0].entity);
    else {
      groups.push(target);
      for (const row of target.rows) groupByEntity.set(row.entity, target);
    }
  }
  const byMarker = new Map<string, AnyMapEntity[]>();
  for (const { entity, marker } of rows) {
    if (!singles.has(entity)) continue;
    const entries = byMarker.get(marker.id);
    if (entries) entries.push(entity);
    else byMarker.set(marker.id, [entity]);
  }
  return { groups, singles, groupByEntity, targets, byMarker };
}

// Only handle near misses on activation. Do not expand hover, pan or drag
// into the gaps between the rendered circles.
export function nearbyMarkers(
  layout: MarkerLayout,
  x: number,
  y: number,
  zoom: number,
) {
  const radiusSquared = (hitRadius / 2 ** zoom) ** 2;
  const scale = 2 ** zoom;
  const matches: ViewportMarker[] = [];
  for (const group of layout.targets) {
    const d = (group.position[0] - x) ** 2 + (group.position[1] - y) ** 2;
    if (d > radiusSquared) continue;
    // A hit on the actual badge wins over its neighbor's extra margin.
    const diameter =
      group.rows.length > 1
        ? GROUP_SIZE
        : badgeSize(group.rows[0].marker.iconSize);
    if (d <= (diameter / 2 / scale) ** 2) return group.rows;
    matches.push(...group.rows);
  }
  return matches;
}
