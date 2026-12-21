import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import initSqlJs from "sql.js-fts5";
import { expect, test } from "vitest";
import { getDb } from "#lib/db.server.ts";
import { acquisitionQuery, loadAcquisition } from "#lib/server/acquisition.ts";
import { assembleAcquisitionModel } from "#lib/acquisition/assemble.ts";
import { queryAcquisitionRows } from "#lib/acquisition/queries.ts";
import type {
  AcquisitionQuery,
  AcquisitionRequest,
} from "#lib/acquisition/types.ts";
import { readAltar, readAltars } from "./altars.ts";

test("both SQLite engines project every altar and recover from a failed read", async () => {
  const db = getDb();
  const native = acquisitionQuery(db);
  const require = createRequire(import.meta.url);
  const SQL = await initSqlJs({
    wasmBinary: Uint8Array.from(
      readFileSync(require.resolve("sql.js-fts5/dist/sql-wasm.wasm")),
    ).buffer,
  });
  const browser = new SQL.Database(db.serialize());
  try {
    const query: AcquisitionQuery = async (sql, params) => {
      const stmt = browser.prepare(sql);
      try {
        stmt.bind([...params]);
        const rows: Record<string, unknown>[] = [];
        while (stmt.step()) rows.push(stmt.getAsObject());
        return rows;
      } finally {
        stmt.free();
      }
    };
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
  } finally {
    browser.close();
  }
});
