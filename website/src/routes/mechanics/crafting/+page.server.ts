import { getDb } from "#lib/db.server.ts";
import { CODE_DEFINED_RULES } from "#lib/acquisition/rules.ts";
import {
  getItemLinkData,
  type ItemLinkData,
} from "#lib/server/entity-image-paths.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export interface ArrowItem extends ItemLinkData {
  id: string;
  name: string;
}

export interface CraftedArrow extends ArrowItem {
  grade: number;
  damageType: string;
}

export interface ArrowIngredient extends ArrowItem {
  /** Grade an ore sets, or damage type a reagent sets. */
  sets: number | string;
}

interface CraftingPageData {
  baseArrow: ArrowItem;
  craftStation: ArrowItem;
  craftedArrows: CraftedArrow[];
  ores: ArrowIngredient[];
  reagents: ArrowIngredient[];
}

const CRAFT_STATION_NAME = "Craft Station";

export const load: PageServerLoad = (): CraftingPageData => {
  const db = getDb();
  const rules = CODE_DEFINED_RULES.arrowUpgrade;
  const named = db
    .prepare(
      `SELECT id, name FROM items WHERE name IN (SELECT value FROM json_each(?))`,
    )
    .all(
      JSON.stringify([
        rules.baseArrowName,
        CRAFT_STATION_NAME,
        ...Object.keys(rules.oreGrades),
        ...Object.keys(rules.reagentDamageTypes),
      ]),
    ) as Array<{ id: string; name: string }>;
  const idByName = new Map(named.map((row) => [row.name, row.id]));
  const crafted = db
    .prepare(
      `SELECT id, name, quality AS grade, ammo_damage_type AS damageType
       FROM items WHERE ammo_crafted_arrow = 1
       ORDER BY quality, name`,
    )
    .all() as Array<{
    id: string;
    name: string;
    grade: number;
    damageType: string;
  }>;
  const links = getItemLinkData(db, [
    ...idByName.values(),
    ...crafted.map((row) => row.id),
  ]);
  const item = (name: string): ArrowItem => {
    const id = idByName.get(name);
    if (!id) throw new Error(`Arrow upgrade item missing: ${name}`);
    return { id, name, ...links[id] };
  };
  return {
    baseArrow: item(rules.baseArrowName),
    craftStation: item(CRAFT_STATION_NAME),
    craftedArrows: crafted.map((row) => ({ ...row, ...links[row.id] })),
    ores: Object.entries(rules.oreGrades).map(([name, grade]) => ({
      ...item(name),
      sets: grade,
    })),
    reagents: Object.entries(rules.reagentDamageTypes).map(
      ([name, damageType]) => ({ ...item(name), sets: damageType }),
    ),
  };
};
