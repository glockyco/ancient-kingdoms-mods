import { withBrowserQuery } from "#lib/testing/browser-query.ts";
import { expect, test } from "vitest";
import { getDb } from "#lib/db.server.ts";
import { acquisitionQuery, loadAcquisition } from "#lib/server/acquisition.ts";
import { assembleAcquisitionModel } from "#lib/acquisition/assemble.ts";
import { queryAcquisitionRows } from "#lib/acquisition/queries.ts";
import type { AcquisitionRequest } from "#lib/acquisition/types.ts";
import { readAltar, readAltars } from "./altars.ts";

test("both SQLite engines project every altar and recover from a failed read", async () => {
  const db = getDb();
  const native = acquisitionQuery(db);
  await withBrowserQuery(db, async (query) => {
    const model = async (request: AcquisitionRequest) =>
      assembleAcquisitionModel(await queryAcquisitionRows(query, request));
    const overview = await readAltars(native);
    expect(await readAltars(query)).toStrictEqual(overview);
    expect(await readAltar(query, model, "absent")).toBeNull();
    await expect(
      readAltar(
        query,
        async () => {
          throw new Error("model unavailable");
        },
        overview[0].id,
      ),
    ).rejects.toThrow("model unavailable");
    for (const { id } of overview) {
      const detail = await readAltar(
        native,
        (request) => loadAcquisition(db, request),
        id,
      );
      expect(detail?.altar.id).toBe(id);
      expect(await readAltar(query, model, id)).toStrictEqual(detail);
    }
  });
});
