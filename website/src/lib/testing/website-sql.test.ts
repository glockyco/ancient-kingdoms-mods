import { readFileSync } from "node:fs";
import Database from "better-sqlite3";
import { expect, test } from "vitest";
import { trimForBrowser } from "../../../scripts/browser-database.mjs";
import { readWebsiteStatements, statementProblems } from "./website-sql.ts";

// Every statement whose text the source does not give away, with what runs it instead.
const DYNAMIC: Record<string, string> = {
  "src/lib/acquisition/queries.ts queryAcquisitionRows":
    "Reads whole rows from lists of tables. The database tests load every item through it.",
  "scripts/generate-home-showcase.mjs groupIcon": "Runs in every build.",
  "scripts/generate-home-showcase.mjs itemGroups": "Runs in every build.",
};

const schema = readFileSync("../build-pipeline/schema.sql", "utf8");
const { statements, unused } = readWebsiteStatements();

function problems(
  change: (db: Database.Database) => void = () => {},
  checked = statements,
): string[] {
  const db = new Database(":memory:");
  try {
    db.exec(schema);
    change(db);
    return checked.flatMap(({ at, texts, fields }) => [
      ...new Set(
        texts?.flatMap((text) =>
          statementProblems(db, text, fields).map(
            (problem) => `${at} ${problem}`,
          ),
        ),
      ),
    ]);
  } finally {
    db.close();
  }
}

test("every statement fits the schema and its declared row", () => {
  expect(problems()).toEqual([]);
});

test("the browser's copy of the database has what its statements read", () => {
  const inBrowser = statements.filter((statement) => statement.inBrowser);
  expect(inBrowser.length).toBeGreaterThan(20);
  expect(problems(trimForBrowser, inBrowser)).toEqual([]);
  expect(
    problems((db) => {
      trimForBrowser(db);
      db.exec("ALTER TABLE items DROP COLUMN stats");
    }, inBrowser),
  ).toContainEqual(expect.stringMatching(/item-stats\.ts:.* no such column/));
});

test("the check reads every statement", () => {
  expect(unused).toEqual([]);
  expect(
    [
      ...new Set(
        statements.flatMap(({ texts, owner }) => (texts ? [] : [owner])),
      ),
    ].sort(),
  ).toEqual(Object.keys(DYNAMIC).sort());
});

test.each([
  ["zones", "is_dungeon", /^src\/routes\/zones\/.* no such column/],
  ["monsters", "is_boss", /^src\/lib\/queries\/popup\.ts:.* no such column/],
  ["items", "usage_mana", /items\.server\.ts:.* does not select usage_mana/],
])("a renamed %s.%s is found", (table, column, problem) => {
  expect(
    problems((db) =>
      db.exec(`ALTER TABLE ${table} RENAME COLUMN ${column} TO renamed`),
    ),
  ).toContainEqual(expect.stringMatching(problem));
});
