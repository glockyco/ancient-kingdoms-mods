import type Database from "better-sqlite3";
import type { ZoneGate, ZoneGates, ZoneExit } from "#lib/types/zones.ts";

type GateRow = Omit<ZoneGate, "everyone_needs_key" | "has_map"> & {
  to_id: string;
  everyone_needs_key: number;
  has_map: number;
};

/** One gate per different condition, because several portals can stand side by side. */
function distinct(rows: GateRow[]): ZoneGate[] {
  const byCondition = new Map<string, ZoneGate>();
  for (const { to_id, ...row } of rows) {
    const key = [
      row.from_id,
      to_id,
      row.key_id,
      row.guard_id,
      row.level,
      row.item_level,
      row.from_id === to_id ? row.to_area : null,
    ].join("|");
    if (!byCondition.has(key))
      byCondition.set(key, {
        ...row,
        everyone_needs_key: Boolean(row.everyone_needs_key),
        has_map: Boolean(row.has_map),
      });
  }
  return [...byCondition.values()];
}

// Source: server-scripts/Portal.cs:OnTriggerEnter2D — a closed portal never lets anyone through. Any other one checks its guard, then the key, the level and the total item level.
export function loadZoneGates(
  db: Database.Database,
  zoneId: string,
): ZoneGates {
  const rows = db
    .prepare(
      `SELECT p.id, p.from_zone_id AS from_id, origin.name AS from_name,
         p.to_zone_id AS to_id, origin_image.public_path AS from_image,
         from_area.name AS from_area, to_area.name AS to_area,
         NULLIF(p.level_required, 0) AS level,
         NULLIF(p.item_level_required, 0) AS item_level,
         p.requires_everyone_key AS everyone_needs_key,
         p.position_x IS NOT NULL AS has_map,
         item.id AS key_id, item.name AS key_name, item_icon.public_path AS key_image,
         item.quality AS key_quality,
         guard.id AS guard_id, guard.name AS guard_name, guard_image.public_path AS guard_image
       FROM portals p
       JOIN zones origin ON origin.id = p.from_zone_id
       LEFT JOIN zone_triggers from_area ON from_area.id = p.from_sub_zone_id
       LEFT JOIN zone_triggers to_area ON to_area.id = p.to_sub_zone_id
       LEFT JOIN items item ON item.id = p.required_item_id AND NOT p.required_item_withheld
       LEFT JOIN visual_assets item_icon
         ON item_icon.domain = 'item' AND item_icon.entity_id = item.id AND item_icon.kind = 'icon'
       LEFT JOIN monster_spawns guard_spawn
         ON guard_spawn.id = p.need_monster_dead_spawn_id AND NOT p.need_monster_dead_withheld
       LEFT JOIN monsters guard ON guard.id = guard_spawn.monster_id
       LEFT JOIN visual_assets guard_image
         ON guard_image.domain = 'monster' AND guard_image.entity_id = guard.id AND guard_image.kind = 'primary'
       LEFT JOIN visual_assets origin_image
         ON origin_image.domain = 'zone' AND origin_image.entity_id = origin.id AND origin_image.kind = 'thumbnail'
       WHERE NOT p.is_closed AND NOT p.is_template AND NOT p.destination_withheld
         AND (p.from_zone_id = @id OR p.to_zone_id = @id)
       ORDER BY p.required_item_id IS NOT NULL, origin.name, p.id`,
    )
    .all({ id: zoneId }) as GateRow[];

  const leaving = rows.filter(
    (row) => row.from_id === zoneId && row.to_id !== zoneId,
  );
  const zone = db.prepare(
    `SELECT z.id, z.name, z.level_min, z.level_max, thumbnail.public_path AS image
     FROM zones z
     LEFT JOIN visual_assets thumbnail
       ON thumbnail.domain = 'zone' AND thumbnail.entity_id = z.id AND thumbnail.kind = 'thumbnail'
     WHERE z.id = ?`,
  );
  const exits = [...new Set(leaving.map((row) => row.to_id))]
    .map((id): ZoneExit => {
      const gates = leaving.filter((row) => row.to_id === id);
      return {
        ...(zone.get(id) as Omit<ZoneExit, "keys">),
        // A zone with one open gate needs no key.
        keys: gates.every((row) => row.key_name)
          ? [...new Set(gates.map((row) => row.key_name!))]
          : [],
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    entrances: distinct(
      rows.filter((row) => row.to_id === zoneId && row.from_id !== zoneId),
    ),
    doors: distinct(
      rows.filter(
        (row) =>
          row.to_id === zoneId &&
          row.from_id === zoneId &&
          (row.key_id !== null || row.guard_id !== null),
      ),
    ),
    exits,
  };
}
