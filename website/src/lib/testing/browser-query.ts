import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import initSqlJs from "sql.js-fts5";
import type { AcquisitionQuery } from "#lib/acquisition/types.ts";
import type Database from "better-sqlite3";

export async function withBrowserQuery(
  db: Database.Database,
  run: (query: AcquisitionQuery) => Promise<void>,
) {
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
    await run(query);
  } finally {
    browser.close();
  }
}
