import { getDb } from "#lib/db.server.ts";
import { getItemIconPaths } from "#lib/server/item-icon-paths.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export type FurnitureRole =
  "workstation" | "bed" | "wardrobe" | "bookcase" | "house_chest";

export interface Furniture {
  id: string;
  name: string;
  quality: number;
  structure_price: number;
  tooltip_html: string | null;
  role: FurnitureRole | null;
}

export interface RestBuff {
  id: string;
  name: string;
  duration_seconds: number;
}

export const load: PageServerLoad = () => {
  const db = getDb();
  const furniture = db
    .prepare(
      `SELECT i.id, i.name, i.quality, i.structure_price, i.tooltip_html, f.role
       FROM house_furniture f JOIN items i ON i.id = f.item_id
       ORDER BY f.ordinal`,
    )
    .all() as Furniture[];
  const restBuffs = db
    .prepare(
      `SELECT DISTINCT s.id, s.name, s.duration_base AS duration_seconds
       FROM house_furniture f JOIN skills s ON s.id = f.rest_buff_skill_id`,
    )
    .all() as RestBuff[];
  if (restBuffs.length !== 1)
    throw new Error(`Expected one bed rest buff, found ${restBuffs.length}`);
  return {
    furniture,
    restBuff: restBuffs[0],
    itemIconPaths: getItemIconPaths(
      db,
      furniture.map((piece) => piece.id),
    ),
  };
};
