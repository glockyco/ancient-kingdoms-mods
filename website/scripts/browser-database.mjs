/**
 * Columns that only the build reads. Adding one here also removes it from the
 * rows of `src/lib/generated/entity-rows.ts`, because pages and the map share the
 * code that reads those rows.
 *
 * @type {Readonly<Record<string, readonly string[]>>}
 */
export const BUILD_ONLY_COLUMNS = {
  items: ["augment_armor_set_members", "tooltip", "tooltip_stat_fields"],
  quests: [
    "tooltip",
    "tooltip_html",
    "tooltip_complete",
    "tooltip_complete_html",
  ],
  skills: ["tooltip_template"],
  visual_assets: ["export_path", "source_field", "sprite_name", "texture_name"],
};

/**
 * Leaves in a database what the browser needs. The indexes go too: without them a
 * popup takes a few milliseconds longer, but they are a fifth of the download and
 * creating them in the browser would delay the first popup by more than that.
 *
 * @param {import("better-sqlite3").Database} db
 */
export function trimForBrowser(db) {
  db.pragma("foreign_keys = OFF");
  for (const [table, columns] of Object.entries(BUILD_ONLY_COLUMNS))
    for (const column of columns)
      db.exec(`ALTER TABLE ${table} DROP COLUMN ${column}`);
  // Indexes without SQL belong to a primary key or a unique constraint.
  const indexes = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL",
    )
    .pluck()
    .all();
  for (const index of indexes) db.exec(`DROP INDEX "${index}"`);
  db.exec("VACUUM");
}
