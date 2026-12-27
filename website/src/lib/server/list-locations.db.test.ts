import { expect, test } from "vitest";
import Database from "better-sqlite3";
import { getDb } from "#lib/db.server.ts";
import { loadAllMapEntitiesServer } from "#lib/queries/map.server.ts";
import { withLocations } from "./list-locations";

test("physical overview eligibility matches the full published marker sets", async () => {
  const db = getDb(),
    map = await loadAllMapEntitiesServer();
  const ids = (sql: string) => db.prepare<[], { id: string }>(sql).all();
  const visible = <T extends { position: unknown }>(
    rows: readonly T[],
    key: (row: T) => string,
  ) => new Set(rows.filter((r) => r.position !== null).map(key));
  const groups = Array.from(
    new Set(map.gathering.map((r) => r.selectionGroupId)),
    (id) => ({ id }),
  );
  const listed = withLocations(db, "resource", groups);
  expect(
    new Set(listed.filter((row) => row.hasMap).map((row) => row.id)),
  ).toEqual(visible(map.gathering, (r) => r.selectionGroupId));
  const npcs = visible(map.npcs, (n) => n.id);
  const memberships = db
    .prepare<[], { quest_id: string; npc_id: string }>(
      "SELECT quest_id,npc_id FROM npc_quest_memberships",
    )
    .all();
  for (const [kind, rows, expected] of [
    [
      "monster",
      ids("SELECT id FROM monsters"),
      visible(map.monsters, (m) => m.monsterId),
    ],
    [
      "resource",
      ids("SELECT id FROM gathering_resources"),
      visible(map.gathering, (r) => r.resourceId),
    ],
    ["altar", ids("SELECT id FROM altars"), visible(map.altars, (a) => a.id)],
    ["npc", ids("SELECT id FROM npcs"), npcs],
    [
      "quest",
      ids("SELECT id FROM quests"),
      new Set(
        memberships.filter((m) => npcs.has(m.npc_id)).map((m) => m.quest_id),
      ),
    ],
  ] as const) {
    const result = withLocations(db, kind, rows);
    expect(
      new Set(result.filter((row) => row.hasMap).map((r) => r.id)),
      kind,
    ).toEqual(expected);
  }
});

test("zero coordinates are valid and neither missing axis can enable a quest", () => {
  const db = new Database(":memory:");
  try {
    db.exec(`CREATE TABLE npc_spawns(id TEXT,position_x REAL,position_y REAL);
 CREATE TABLE npc_quest_memberships(quest_id TEXT,npc_spawn_id TEXT,role TEXT);
 INSERT INTO npc_spawns VALUES ('a',NULL,0),('c',1,NULL),('b',0,0);
 INSERT INTO npc_quest_memberships VALUES ('one','a','offer'),('one','c','offer'),('two','a','offer'),('two','b','complete');`);
    expect(
      withLocations(db, "quest", [
        { id: "one" },
        { id: "two" },
        { id: "three" },
      ]).map((q) => q.hasMap),
    ).toEqual([false, true, false]);
  } finally {
    db.close();
  }
});
