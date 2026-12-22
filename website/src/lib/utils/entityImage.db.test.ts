import Database from "better-sqlite3";
import { describe, expect, test } from "vitest";
import { entityImageUrl, type EntityImageDomain } from "./entityImage";

interface VisualAssetRow {
  domain: EntityImageDomain;
  entity_id: string;
  kind: string;
  public_path: string;
}

describe("entityImageUrl database integration", () => {
  test("every published monster has a primary sprite", () => {
    const db = new Database("data/compendium.db", { readonly: true });
    try {
      const missing = db
        .prepare(
          `
        SELECT m.id FROM monsters m
        WHERE NOT EXISTS (
          SELECT 1 FROM visual_assets v
          WHERE v.domain = 'monster' AND v.entity_id = m.id AND v.kind = 'primary'
        )
        ORDER BY m.id
      `,
        )
        .all();
      expect(missing).toEqual([]);
    } finally {
      db.close();
    }
  });

  test("matches every published visual asset path", () => {
    const db = new Database("data/compendium.db", { readonly: true });
    try {
      const rows = db
        .prepare(
          "SELECT domain, entity_id, kind, public_path FROM visual_assets",
        )
        .all() as VisualAssetRow[];

      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(entityImageUrl(row.domain, row.entity_id, row.kind)).toBe(
          `/${row.public_path}`,
        );
      }
    } finally {
      db.close();
    }
  });
});
