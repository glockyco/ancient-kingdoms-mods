import type Database from "better-sqlite3";
import { NEXT_STEPS, type StopRef } from "#lib/data/next-steps.ts";
import { getDb } from "#lib/db.server.ts";
import { nameOf, pictureOf } from "#lib/server/guide-lookups.ts";
import { loadZoneHazards } from "#lib/server/zone-hazards.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

/** The image that stands for each kind of place, best first. */
const IMAGES = {
  zones: ["zone", "shot"],
  monsters: ["monster", "portrait"],
} as const;

function stop(db: Database.Database, ref: StopRef) {
  const [route, id] = ref.split("/") as [keyof typeof IMAGES, string];
  const picture = IMAGES[route];
  return {
    href: `/${ref}`,
    name: nameOf(db, route, id),
    icon: pictureOf(db, picture[0], id, picture[1]),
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
      const scene = pictureOf(db, "zone", step.scene, "shot");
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
          name: nameOf(db, "items", id),
          icon: pictureOf(db, "item", id, "icon"),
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
