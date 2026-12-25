import type Database from "better-sqlite3";
import { NEXT_STEPS, type StopRef } from "#lib/data/next-steps.ts";
import { getDb } from "#lib/db.server.ts";
import { loadZoneHazards } from "#lib/server/zone-hazards.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

/** The image that stands for each kind of place, best first. */
const IMAGES = {
  zones: ["zone", "shot"],
  monsters: ["monster", "portrait"],
} as const;

function image(
  db: Database.Database,
  domain: string,
  id: string,
  kind: string,
) {
  const row = db
    .prepare(
      `SELECT public_path FROM visual_assets
       WHERE domain = ? AND entity_id = ? AND kind = ?`,
    )
    .get(domain, id, kind) as { public_path: string } | undefined;
  return row ? `/${row.public_path}` : null;
}

function name(db: Database.Database, table: string, id: string): string {
  const row = db.prepare(`SELECT name FROM ${table} WHERE id = ?`).get(id) as
    { name: string } | undefined;
  if (!row) throw new Error(`The guide names ${table}/${id}, which is gone`);
  return row.name;
}

function stop(db: Database.Database, ref: StopRef) {
  const [route, id] = ref.split("/") as [keyof typeof IMAGES, string];
  const picture = IMAGES[route];
  return {
    href: `/${ref}`,
    name: name(db, route, id),
    icon: image(db, picture[0], id, picture[1]),
  };
}

/** The total item level the doors ask for that a key opens, or 0. */
function itemLevelNeeded(db: Database.Database, key: string): number {
  return db
    .prepare(
      `SELECT ifnull(max(item_level_required), 0) FROM portals
       WHERE required_item_id = ? AND NOT is_closed`,
    )
    .pluck()
    .get(key) as number;
}

export const load: PageServerLoad = () => {
  const db = getDb();
  return {
    steps: NEXT_STEPS.map((step) => {
      const scene = image(db, "zone", step.scene, "shot");
      if (!scene) throw new Error(`Zone ${step.scene} has no picture`);
      return {
        ...step,
        scene,
        stops: step.stops.map(({ ref, note }) => ({ ...stop(db, ref), note })),
        itemLevel: step.keys.reduce(
          (most, id) => Math.max(most, itemLevelNeeded(db, id)),
          0,
        ),
        keys: step.keys.map((id) => ({
          href: `/items/${id}`,
          name: name(db, "items", id),
          icon: image(db, "item", id, "icon"),
        })),
        hazards: step.hazards.flatMap((zone) => {
          const found = loadZoneHazards(db, zone);
          if (!found.length) throw new Error(`Zone ${zone} has no hazard now`);
          return found.map(({ resistName, resistNeeded }) => ({
            resistName,
            resistNeeded,
          }));
        }),
      };
    }),
  };
};
