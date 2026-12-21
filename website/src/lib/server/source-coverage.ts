import type Database from "better-sqlite3";
import { coverageIndex, type CatalogItem } from "../acquisition/coverage.ts";
import { loadAcquisition } from "./acquisition";

export async function publishedGaps(db: Database.Database) {
  const items = db
    .prepare<[], CatalogItem>(
      "SELECT id,name,item_type,augment_armor_set_name FROM items ORDER BY id",
    )
    .all();
  const restricted = new Set(
    db
      .prepare<[], { item_id: string }>(
        "SELECT item_id FROM redacted_recipe_items WHERE role='result' AND recipes>0",
      )
      .all()
      .map((row) => row.item_id),
  );
  const model = await loadAcquisition(db, {
    kind: "items",
    itemIds: items.map((i) => i.id),
  });
  return coverageIndex(model, items, restricted);
}
