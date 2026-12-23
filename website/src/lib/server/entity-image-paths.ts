import type Database from "better-sqlite3";

/**
 * Each entity's published image path, or null when it has none, for the icon
 * links a page renders. Throws for an id the domain does not hold, because a
 * link to it would 404.
 */
export function getEntityImagePaths(
  db: Database.Database,
  domain: "monster" | "npc" | "gathering_resource",
  ids: Iterable<string>,
): Record<string, string | null> {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) return {};
  const table = {
    monster: "monsters",
    npc: "npcs",
    gathering_resource: "gathering_resources",
  }[domain];
  const kind = domain === "gathering_resource" ? "icon" : "primary";
  const rows = db
    .prepare(
      `SELECT e.id, va.public_path
       FROM ${table} e
       LEFT JOIN visual_assets va
         ON va.domain = ? AND va.entity_id = e.id AND va.kind = ?
       WHERE e.id IN (SELECT value FROM json_each(?))`,
    )
    .all(domain, kind, JSON.stringify(uniqueIds)) as Array<{
    id: string;
    public_path: string | null;
  }>;
  if (rows.length !== uniqueIds.length) {
    const found = new Set(rows.map((row) => row.id));
    throw new Error(
      `Missing ${table} for image paths: ${uniqueIds.filter((id) => !found.has(id)).join(", ")}`,
    );
  }
  return Object.fromEntries(rows.map((row) => [row.id, row.public_path]));
}

/** What an item icon link shows: the icon, the quality frame and the hover tooltip. */
export interface ItemLinkData {
  imagePath: string | null;
  quality: number;
  tooltipHtml: string;
}

/** Icon, quality and tooltip of each item, keyed by id, for the item icon links a page renders. */
export function getItemLinkData(
  db: Database.Database,
  ids: Iterable<string>,
): Record<string, ItemLinkData> {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) return {};
  const rows = db
    .prepare(
      `SELECT i.id, va.public_path, i.quality, i.tooltip_html
       FROM items i
       LEFT JOIN visual_assets va
         ON va.domain = 'item' AND va.entity_id = i.id AND va.kind = 'icon'
       WHERE i.id IN (SELECT value FROM json_each(?))`,
    )
    .all(JSON.stringify(uniqueIds)) as Array<{
    id: string;
    public_path: string | null;
    quality: number;
    tooltip_html: string | null;
  }>;
  if (rows.length !== uniqueIds.length) {
    const found = new Set(rows.map((row) => row.id));
    throw new Error(
      `Missing items for link data: ${uniqueIds.filter((id) => !found.has(id)).join(", ")}`,
    );
  }
  return Object.fromEntries(
    rows.map((row) => [
      row.id,
      {
        imagePath: row.public_path,
        quality: row.quality,
        tooltipHtml: row.tooltip_html ?? "",
      },
    ]),
  );
}
