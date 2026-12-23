import { getEntityImagePaths } from "#lib/server/entity-image-paths.ts";
import { readProfession } from "#lib/queries/professions.ts";
import { getDb } from "#lib/db.server.ts";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import {
  loadItemSourceModel,
  getItemSourcesFromModel,
} from "#lib/server/item-sources.ts";
import { getItemIconPaths } from "#lib/server/item-icon-paths.ts";
import { itemMapLocations } from "#lib/map/acquisition.ts";
import type { PageServerLoad } from "./$types";
export const prerender = true;
interface RawBook {
  id: string;
  name: string;
  tooltip_html: string | null;
  visual_public_path: string | null;
  book_text: string;
  quality: number;
  book_strength_gain: number;
  book_dexterity_gain: number;
  book_constitution_gain: number;
  book_intelligence_gain: number;
  book_wisdom_gain: number;
  book_charisma_gain: number;
}

export const load: PageServerLoad = async () => {
  const db = getDb();

  const profession = await readProfession(acquisitionQuery(db), "lore_keeping");

  const rawBooks = db
    .prepare(
      `
    SELECT
      i.id,
      i.name,
      i.tooltip_html,
      i.quality,
      va.public_path AS visual_public_path,
      i.book_text,
      book_strength_gain,
      book_dexterity_gain,
      book_constitution_gain,
      book_intelligence_gain,
      book_wisdom_gain,
      book_charisma_gain
    FROM items i
    LEFT JOIN visual_assets va
      ON va.domain = 'item' AND va.entity_id = i.id AND va.kind = 'icon'
    WHERE i.item_type = 'book'
    ORDER BY i.name
  `,
    )
    .all() as RawBook[];

  if (rawBooks.length !== profession.tracking_denominator)
    throw new Error("Book inventory differs from the Lore Keeping denominator");
  async function sources(ids: string[]) {
    const model = await loadItemSourceModel(db, ids);
    return Promise.all(
      ids.map(async (id) => {
        const { monsters, quests, merges, ...other } =
          await getItemSourcesFromModel(db, model, id);
        if (Object.values(other).some((rows) => rows.length))
          throw new Error("Unhandled lore source for " + id);
        return {
          id,
          monsters,
          quests,
          merges,
          hasMap: itemMapLocations(model, id).length > 0,
        };
      }),
    );
  }
  const origins = await sources(rawBooks.map((b) => b.id));
  const parts = await sources([
    ...new Set(
      origins.flatMap((o) => o.merges.flatMap((m) => m.component_item_ids)),
    ),
  ]);
  const icons = getItemIconPaths(
    db,
    parts.map((p) => p.id),
  );
  const components = Object.fromEntries(
    parts.map((part) => {
      if (part.merges.length)
        throw new Error("Nested book component " + part.id);
      const item = db
        .prepare("SELECT name,quality,tooltip_html FROM items WHERE id=?")
        .get(part.id) as Pick<RawBook, "name" | "quality" | "tooltip_html">;
      return [
        part.id,
        { ...part, ...item, visual_public_path: icons[part.id] },
      ] as const;
    }),
  );
  const books = rawBooks.map((raw, i) => ({
    ...raw,
    ...origins[i],
    statGains: {
      strength: raw.book_strength_gain,
      dexterity: raw.book_dexterity_gain,
      constitution: raw.book_constitution_gain,
      intelligence: raw.book_intelligence_gain,
      wisdom: raw.book_wisdom_gain,
      charisma: raw.book_charisma_gain,
    },
  }));
  const monsterPortraits = getEntityImagePaths(
    db,
    "monster",
    [...origins, ...parts].flatMap((row) =>
      row.monsters.map((m) => m.monster_id),
    ),
  );
  return { profession, books, components, monsterPortraits };
};
