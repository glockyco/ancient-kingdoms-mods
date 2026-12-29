import type { Stored } from "#lib/types/stored.ts";
import { query } from "#lib/db.server.ts";
import type { TrapType } from "#lib/constants/traps.ts";

export interface TrapListView {
  id: string;
  name: string;
  type: TrapType;
  zone_id: string;
  zone_name: string;
  is_dungeon: boolean;
  effect_skill_id: string | null;
  effect_skill_name: string | null;
  has_teleport: boolean;
  teleport_zone_id: string | null;
  teleport_zone_name: string | null;
  position_x: number | null;
  position_y: number | null;
  fire_interval: number | null;
}

export function getTrapsList(): TrapListView[] {
  return query<Stored<TrapListView>>(
    `SELECT
      t.id,
      t.name,
      t.type,
      t.zone_id,
      z.name as zone_name,
      z.is_dungeon,
      t.effect_skill_id,
      s.name as effect_skill_name,
      t.has_teleport,
      t.teleport_zone_id,
      tz.name as teleport_zone_name,
      t.position_x,
      t.position_y,
      t.fire_interval
    FROM traps t
    JOIN zones z ON z.id = t.zone_id
    LEFT JOIN skills s ON s.id = t.effect_skill_id
    LEFT JOIN zones tz ON tz.id = t.teleport_zone_id
    ORDER BY z.name, t.type, t.name`,
  ).map((row) => ({
    ...row,
    is_dungeon: Boolean(row.is_dungeon),
    has_teleport: Boolean(row.has_teleport),
  }));
}

/** A trap list row. Positionless placements of one trap share a row. */
export interface TrapListRow extends TrapListView {
  /** Placements the row stands for. */
  count: number;
}

/**
 * Merge identical trap placements that have no position. Without a position
 * nothing tells them apart, so the list shows each once with a count.
 */
export function groupPositionlessTraps(traps: TrapListView[]): TrapListRow[] {
  const rows = new Map<string, TrapListRow>();
  for (const trap of traps) {
    const key =
      trap.position_x == null || trap.position_y == null
        ? JSON.stringify([
            trap.zone_id,
            trap.type,
            trap.name,
            trap.effect_skill_id,
            trap.teleport_zone_id,
            trap.fire_interval,
          ])
        : trap.id;
    const row = rows.get(key);
    if (row) row.count++;
    else rows.set(key, { ...trap, count: 1 });
  }
  return [...rows.values()];
}
