import { createHash } from "node:crypto";
import type Database from "better-sqlite3";
import { detailTitle } from "#lib/seo/title.ts";

interface Placement {
  id: string;
  zone: string;
  x: number | null;
  y: number | null;
  count?: number;
}

/** All entries in a group have the same subject and zone. Never recover a
 * missing location from a slug. Use a short reference only as a last resort. */
export function placementTitle(
  subject: string,
  rows: Placement[],
  id: string,
  chest = false,
) {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error("Missing placement for " + id);
  const name = chest ? "Chest in " + row.zone : subject;
  const zone = chest ? "" : row.zone;
  const position = row.x != null && row.y != null ? row.x + ", " + row.y : "";
  const shared = rows.some(
    (r) => r.id !== id && r.x === row.x && r.y === row.y,
  );
  const reference = () =>
    "ref " +
    createHash("sha256").update(id).digest("hex").slice(0, 8).toUpperCase();
  const format = (context: string) =>
    detailTitle(name, { zone: [zone, context].filter(Boolean).join(", ") });
  if (rows.length === 1) return format("");
  if (
    row.count &&
    row.count > 1 &&
    !rows.some((r) => r.id !== id && r.count === row.count)
  )
    return format(row.count + " locations");
  if (!position || shared) return format(reference());
  const full = format(position);
  if (full.length <= 70) return full;
  // Keep the most precise pair that still distinguishes this location.
  for (const digits of [2, 1, 0]) {
    const pair = (r: Placement) =>
      r.x == null || r.y == null
        ? ""
        : Number(r.x.toFixed(digits)) + ", " + Number(r.y.toFixed(digits));
    const rounded = pair(row);
    if (
      !rows.some((r) => r.id !== id && pair(r) === rounded) &&
      format(rounded).length <= 70
    )
      return format(rounded);
  }
  return full;
}

export function chestTitle(
  db: Database.Database,
  chest: { id: string; zone_id: string },
) {
  const rows = db
    .prepare(
      `SELECT c.id, z.name zone, c.position_x x, c.position_y y FROM chests c JOIN zones z ON z.id=c.zone_id WHERE c.zone_id=?`,
    )
    .all(chest.zone_id) as Placement[];
  return placementTitle("Chest", rows, chest.id, true);
}

export function fishingTitle(
  db: Database.Database,
  resource: { name: string; id: string },
) {
  const rows = db
    .prepare(
      `SELECT r.id,z.name zone, COUNT(*) count,
 CASE WHEN COUNT(*)=1 THEN s.position_x END x,
 CASE WHEN COUNT(*)=1 THEN s.position_y END y
 FROM gathering_resources r JOIN gathering_resource_spawns s ON s.resource_id=r.id
 JOIN zones z ON z.id=s.zone_id WHERE r.name=? AND r.is_fishing_spot
 GROUP BY r.id,z.id,z.name`,
    )
    .all(resource.name) as Placement[];
  const own = rows.filter((r) => r.id === resource.id);
  if (own.length !== 1)
    throw new Error("Review fishing spot zones for " + resource.id);
  return placementTitle(
    resource.name,
    rows.filter((r) => r.zone === own[0].zone),
    resource.id,
  );
}
