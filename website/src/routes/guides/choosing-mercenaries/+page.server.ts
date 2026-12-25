import {
  FIRST_FOUR,
  MERCENARIES,
  type MercenaryClass,
  PARTIES,
} from "#lib/data/choosing-mercenaries.ts";
import { getDb } from "#lib/db.server.ts";
import { nameOf, pictureOf } from "#lib/server/guide-lookups.ts";
import { petHref } from "#lib/utils/pets.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export const load: PageServerLoad = () => {
  const db = getDb();
  const merc = (id: MercenaryClass) => ({
    id,
    href: `#${id}`,
    name: nameOf(db, "classes", id),
    icon: pictureOf(db, "class", id, "icon"),
  });
  const scene = pictureOf(db, "zone", "krom_razz", "shot");
  if (!scene) throw new Error("Krom Razz has no picture");
  return {
    scene,
    firstFour: FIRST_FOUR.map((slot) => ({ ...slot, merc: merc(slot.merc) })),
    parties: PARTIES.map((party) => ({
      ...party,
      you: party.you.map(merc),
      mercs: party.mercs.map(merc),
    })),
    mercenaries: MERCENARIES.map((entry) => ({
      ...entry,
      merc: merc(entry.merc),
      page: petHref(`${entry.merc}_mercenary`, true),
      skills: entry.skills.map((id) => ({
        href: `/skills/${id}`,
        name: nameOf(db, "skills", id).replace(/^Mercenary /, ""),
        icon: pictureOf(db, "skill", id, "icon"),
      })),
    })),
  };
};
