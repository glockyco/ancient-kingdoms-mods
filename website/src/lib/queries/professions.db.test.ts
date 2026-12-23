import { expect, test } from "vitest";
import { getDb } from "#lib/db.server.ts";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import { withBrowserQuery } from "#lib/testing/browser-query.ts";
import { readProfession, readProfessions } from "./professions.ts";

test("both engines preserve every profession, achievement and exported tracking rule", async () => {
  const db = getDb();
  const native = acquisitionQuery(db);
  const all = await readProfessions(native);
  const expected = db
    .prepare(
      "SELECT id, name, tracking_type, tracking_denominator, achievement_id FROM professions ORDER BY id",
    )
    .all();
  expect(all.length).toBeGreaterThan(0);
  expect([...all].sort((a, b) => a.id.localeCompare(b.id))).toMatchObject(
    expected,
  );
  await withBrowserQuery(db, async (query) => {
    expect(await readProfessions(query)).toStrictEqual(all);
    await expect(readProfession(query, "absent")).rejects.toThrow("absent");
    for (const profession of all) {
      expect(await readProfession(query, profession.id)).toStrictEqual(
        profession,
      );
      expect(await readProfession(native, profession.id)).toStrictEqual(
        profession,
      );
      expect(
        db
          .prepare("SELECT name FROM achievements WHERE id=?")
          .pluck()
          .get(profession.achievement_id),
      ).toBe(profession.achievement_name);
      const icon = db
        .prepare(
          "SELECT public_path AS icon_path, width AS icon_width, height AS icon_height FROM visual_assets WHERE domain='profession' AND kind='icon' AND entity_id=?",
        )
        .get(profession.id);
      expect(profession).toMatchObject(
        icon ?? { icon_path: null, icon_width: null, icon_height: null },
      );
    }
  });
});
