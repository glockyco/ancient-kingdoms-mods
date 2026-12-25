import type Database from "better-sqlite3";

/** The public path of an entity's picture, or null when it has none. */
export function pictureOf(
  db: Database.Database,
  domain: string,
  id: string,
  kind: string,
): string | null {
  const row = db
    .prepare(
      `SELECT public_path FROM visual_assets
       WHERE domain = ? AND entity_id = ? AND kind = ?`,
    )
    .get(domain, id, kind) as { public_path: string } | undefined;
  return row ? `/${row.public_path}` : null;
}

/** An entity's name. Throws when a hand-written guide names one that is gone. */
export function nameOf(
  db: Database.Database,
  table: string,
  id: string,
): string {
  const row = db.prepare(`SELECT name FROM ${table} WHERE id = ?`).get(id) as
    { name: string } | undefined;
  if (!row) throw new Error(`A guide names ${table}/${id}, which is gone`);
  return row.name;
}
