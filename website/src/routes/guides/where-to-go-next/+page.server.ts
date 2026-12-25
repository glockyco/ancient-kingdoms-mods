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

function quest(db: Database.Database, id: string) {
  const giver = db
    .prepare(
      `SELECT n.id, n.name FROM npc_quest_memberships q
       JOIN npcs n ON n.id = q.npc_id
       WHERE q.quest_id = ? AND q.role = 'offer'`,
    )
    .get(id) as { id: string; name: string } | undefined;
  if (!giver) throw new Error(`Nobody offers the quest ${id}`);
  return {
    href: `/quests/${id}`,
    name: nameOf(db, "quests", id),
    giver: giver.name,
    portrait: pictureOf(db, "npc", giver.id, "primary"),
  };
}

/** The quests in order, with those that one person gives in a row together. */
function questsByGiver(db: Database.Database, ids: readonly string[]) {
  const groups: (Pick<ReturnType<typeof quest>, "giver" | "portrait"> & {
    quests: { href: string; name: string }[];
  })[] = [];
  for (const id of ids) {
    const { giver, portrait, href, name } = quest(db, id);
    const last = groups.at(-1);
    if (last?.giver === giver) last.quests.push({ href, name });
    else groups.push({ giver, portrait, quests: [{ href, name }] });
  }
  return groups;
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
        cities: (step.cities ?? []).map((city) => ({
          name: city.name,
          quest: quest(db, city.quest),
          dungeon: stop(db, `zones/${city.zone}`),
        })),
        quests: questsByGiver(db, step.quests),
        itemLevel: step.keys.reduce(
          (most, { id }) => Math.max(most, itemLevelNeeded(db, id)),
          0,
        ),
        keys: step.keys.map(({ id, note }) => ({
          note,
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
