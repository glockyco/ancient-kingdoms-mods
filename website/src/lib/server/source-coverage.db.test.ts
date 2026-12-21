import Database from "better-sqlite3";
import { expect, test } from "vitest";
import { DB_SOURCE_PATH } from "#lib/constants/constants.ts";
import {
  classifySource,
  sourceNote,
  coverageIndex,
  type CatalogItem,
} from "#lib/acquisition/coverage.ts";
import { loadItemSourceModel } from "./item-sources";
import { publishedGaps } from "./source-coverage";

test("only explicit evidence establishes unavailability and excluded reasons stay private", () => {
  const facts = {
    excluded: false,
    direct: false,
    indirect: false,
    currency: false,
    chests: [],
  };
  expect(classifySource(facts).kind).toBe("unknown");
  expect(classifySource({ ...facts, direct: true }).kind).toBe("direct");
  expect(classifySource({ ...facts, indirect: true }).kind).toBe("indirect");
  expect(
    classifySource({ ...facts, unavailableReason: "Removed in this build." }),
  ).toEqual({ kind: "unavailable", explanation: "Removed in this build." });
  expect(
    classifySource({ ...facts, excluded: true, unavailableReason: "private" }),
  ).toEqual({ kind: "excluded" });
});

test("published gaps agree with the individual item models and omit restricted items", async () => {
  const db = new Database(DB_SOURCE_PATH, { readonly: true });
  try {
    const gaps = await publishedGaps(db);
    const chests = [
      "cleric",
      "druid",
      "necromancer",
      "ranger",
      "rogue",
      "warrior",
      "wizard",
    ].map((name) => "chest_of_" + name);
    expect(gaps.map((gap) => gap.id)).toEqual([
      ...chests,
      "gem_of_abundance",
      "scroll_of_illumination",
    ]);
    const lookup = db.prepare<[string], CatalogItem>(
      "SELECT * FROM items WHERE id=?",
    );
    for (const { id, note } of gaps) {
      const model = await loadItemSourceModel(db, [id]);
      const item = lookup.get(id)!;
      expect(sourceNote(model, item, false)).toEqual(note);
      expect(coverageIndex(model, [item], new Set([id]))).toEqual([]);
      if (note.kind === "contents")
        expect(note.chests.map((c) => c.id)).toEqual(chests);
      expect(note.kind).toBe(chests.includes(id) ? "unknown" : "contents");
    }
    for (const id of ["gold", "iron_ore", "pack_25_arrows"]) {
      const model = await loadItemSourceModel(db, [id]);
      const note = sourceNote(model, lookup.get(id)!, false);
      if (id === "gold") expect(note?.kind).toBe("currency");
      else expect(note).toBeNull();
    }
  } finally {
    db.close();
  }
}, 30000);
