import { readFileSync } from "node:fs";
import Database from "better-sqlite3";
import { format } from "prettier";
import { expect, test } from "vitest";
import { BUILD_ONLY_COLUMNS } from "../../../scripts/browser-database.mjs";
import { ENTITY_TABLES } from "./queries.ts";

const TYPES: Record<string, string> = {
  TEXT: "string",
  INTEGER: "number",
  REAL: "number",
  // SQLite stores a flag as 0 or 1.
  BOOLEAN: "number",
};

test("the entity rows match the schema", async () => {
  const db = new Database(":memory:");
  db.exec(readFileSync("../build-pipeline/schema.sql", "utf8"));
  const tables = ENTITY_TABLES.map((table) => {
    const columns = db
      .prepare<
        [string],
        { name: string; type: string; notnull: number; pk: number }
      >("SELECT name, type, `notnull`, pk FROM pragma_table_info(?)")
      .all(table)
      .filter(({ name }) => !BUILD_ONLY_COLUMNS[table]?.includes(name))
      .map(({ name, type, notnull, pk }) => {
        if (!(type in TYPES)) throw new Error(`${table}.${name} is ${type}`);
        return `${name}: ${TYPES[type]}${notnull || pk ? "" : " | null"};`;
      });
    return `${table}: { ${columns.join("\n")} };`;
  });
  db.close();
  await expect(
    await format(
      `// Generated from build-pipeline/schema.sql, so do not edit it.
// Update it with: pnpm --filter website exec vitest run entity-rows --update
// The columns that the browser's copy of the database lacks are left out.

/** A row of each table that the acquisition model looks entities up in. */
export type EntityRows = { ${tables.join("\n")} };`,
      { parser: "typescript" },
    ),
  ).toMatchFileSnapshot("../generated/entity-rows.ts");
});
