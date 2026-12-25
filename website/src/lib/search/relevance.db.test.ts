import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { buildSearchDocuments } from "#lib/server/search/documents.ts";
import { ROLE_CONFIG } from "#lib/utils/roles.ts";
import { missingAnchors } from "#lib/testing/route-anchors.ts";
import { describe, expect, test } from "vitest";
import {
  createSearchPayload,
  loadSearchIndex,
  PLACEMENT_KINDS,
  rankSearch,
  type SearchPayload,
  type SearchScope,
} from "./engine";
import {
  DEVELOPMENT_CASES,
  HELD_OUT_CASES,
  TUNING_CASES,
  type JudgedCase,
} from "./judged/cases";
import { FILTERED_LISTS } from "./lists";
import { nameKey, tokenize } from "./normalize";

const db = new Database("data/compendium.db", { readonly: true });
const docs = await buildSearchDocuments(db);
// Round-trip through JSON so the tests load exactly what the browser loads.
const serialized = JSON.stringify(createSearchPayload(docs));
const loaded = loadSearchIndex(JSON.parse(serialized) as SearchPayload);

function search(text: string, scope: SearchScope = "palette", limit = 10) {
  return rankSearch(loaded, text, { scope, limit }).map(({ doc }) => doc);
}

/** Every word that names three or more section headings of one page. */
function sectionWords(): string[] {
  const counts = new Map<string, number>();
  for (const doc of docs) {
    if (doc.kind !== "section") continue;
    const page = doc.href.split("#")[0];
    for (const word of new Set(tokenize(doc.name))) {
      const key = `${page} ${word}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return [
    ...new Set(
      [...counts]
        .filter(([, count]) => count > 2)
        .map(([key]) => key.split(" ")[1]),
    ),
  ];
}

function passing(cases: readonly JudgedCase[]): JudgedCase[] {
  return cases.filter((judged) =>
    search(judged.q, "palette", Math.max(10, judged.k))
      .slice(0, judged.k)
      .some((doc) => judged.expect.includes(doc.href)),
  );
}

/** Sampled entities whose every query variant passes, out of all sampled. */
const RECORDED_ENTITY_PASSES = {
  development: { entities: 36, passes: 33 },
  heldOut: { entities: 35, passes: 31 },
};

/** The entity variants, which the recorded pass counts above cover. */
const SAMPLED_INTENTS: ReadonlySet<string> = new Set([
  "exact",
  "prefix",
  "typo",
]);

/** Hand-written cases that miss their rank. Remove a query once it passes. */
const RECORDED_MISSES: Record<string, readonly string[]> = {
  // Items and quests named after a town rank above the zone that holds it.
  development: ["Bonebreach", "Urord Nog"],
  heldOut: [],
};

describe("judged relevance", () => {
  // Sampled cases come in variants of one entity: its exact name, a prefix,
  // and a typo. An entity passes only when every variant passes.
  test.each([
    ["development", DEVELOPMENT_CASES],
    ["heldOut", HELD_OUT_CASES],
  ] as const)(
    "%s sampled entities keep their recorded pass count",
    (name, cases) => {
      const passed = new Set(passing(cases));
      // An exact-name case exists for every sampled entity. A typo case accepts
      // the same destinations, and a prefix case accepts one of them.
      const entities = new Map<string, JudgedCase[]>(
        cases
          .filter((judged) => judged.intent === "exact")
          .map((judged) => [judged.expect.join(" "), [judged]]),
      );
      const orphans: string[] = [];
      for (const judged of cases) {
        if (judged.intent !== "typo" && judged.intent !== "prefix") continue;
        const key =
          judged.intent === "typo"
            ? judged.expect.join(" ")
            : [...entities.keys()].find((candidate) =>
                candidate.split(" ").includes(judged.expect[0]),
              );
        const variants = key ? entities.get(key) : undefined;
        if (variants) variants.push(judged);
        else orphans.push(judged.q);
      }
      expect(orphans).toEqual([]);
      const failed = [...entities]
        .filter(
          ([, variants]) => !variants.every((judged) => passed.has(judged)),
        )
        .map(([key]) => key);
      expect({
        entities: entities.size,
        passes: entities.size - failed.length,
        failed,
      }).toMatchObject(RECORDED_ENTITY_PASSES[name]);
    },
  );
  test.each([
    [
      "development",
      DEVELOPMENT_CASES,
      ["category", "concept", "page", "role", "subzone", "synonym"],
    ],
    ["heldOut", HELD_OUT_CASES, ["concept", "list", "page", "subzone"]],
  ] as const)(
    "%s hand-written cases pass except the recorded misses",
    (name, cases, intents) => {
      const written = cases.filter(
        ({ intent }) => !SAMPLED_INTENTS.has(intent) && intent !== "seasonal",
      );
      expect([...new Set(written.map(({ intent }) => intent))].sort()).toEqual(
        intents,
      );
      const passed = new Set(passing(written));
      expect(
        written.filter((judged) => !passed.has(judged)).map(({ q }) => q),
      ).toEqual(RECORDED_MISSES[name]);
    },
  );
  test.each([
    ["development", DEVELOPMENT_CASES],
    ["tuning", TUNING_CASES],
    ["held-out", HELD_OUT_CASES],
  ] as const)("%s seasonal cases all pass", (_name, cases) => {
    const seasonal = cases.filter((judged) => judged.intent === "seasonal");
    expect(seasonal.length).toBe(10);
    const passed = new Set(passing(seasonal));
    expect(seasonal.filter((judged) => !passed.has(judged))).toEqual([]);
  });

  test("Hardcore search covers permanent death without the obsolete unlock", () => {
    const modes = docs.find(
      (doc) => doc.kind === "guide_topic" && doc.id === "world.game-modes",
    );
    expect(modes?.content).toMatch(/permanent death/i);
    expect(modes?.content).not.toMatch(/level[- ]?50|saved characters/i);
  });

  test("every guide article title returns its own section first three", () => {
    const articles = db
      .prepare("SELECT id, title FROM game_guide_articles")
      .all() as Array<{ id: string; title: string }>;
    const guideDocs = docs.filter((doc) => doc.kind === "guide_topic");
    const missing = articles.filter(({ id, title }) => {
      const href = guideDocs.find((doc) => doc.id === id)?.href;
      return !search(title)
        .slice(0, 3)
        .some((doc) => doc.kind === "guide_topic" && doc.href === href);
    });
    expect(missing.map(({ title }) => title)).toEqual([]);
  });
});

describe("ranking contract", () => {
  test("a word inside a name finds the name", () => {
    const names = search("sword").map((doc) => doc.name);
    expect(names).toEqual(
      expect.arrayContaining(["Iron Sword", "Rusty Sword"]),
    );
  });

  test("a full name with two adjacent letters swapped comes first", () => {
    expect(search("Depsair")[0]).toMatchObject({
      kind: "zone",
      name: "Despair",
    });
  });

  test("an abbreviation opens its page", () => {
    expect(search("xp").map((doc) => doc.href)).toContain(
      "/mechanics/experience",
    );
  });

  test("a service query opens the filtered list before similar words", () => {
    const results = search("banker");
    expect(results[0].href).toBe("/npcs?npcs.role_keys=is_bank");
    const firstUnrelated = results.findIndex((doc) =>
      /barber|soul binder/i.test(doc.name),
    );
    expect(firstUnrelated).toBe(-1);
  });

  test("a guide title opens its section", () => {
    expect(search("Need, Greed")[0]).toMatchObject({
      name: "Need, Greed, and Pass",
      href: "/mechanics/party#loot-rolls",
    });
  });

  test("an entity or guide article ranks above a section of the same name", () => {
    const misplaced = docs
      .filter((doc) => doc.kind === "section")
      .filter((section) => {
        const results = search(section.name, "palette", 20);
        const sectionAt = results.findIndex((doc) => doc.href === section.href);
        const twinAt = results.findIndex(
          (doc) =>
            doc.kind !== "section" &&
            nameKey(doc.name) === nameKey(section.name),
        );
        return twinAt !== -1 && sectionAt !== -1 && sectionAt < twinAt;
      })
      .map((section) => section.name);
    expect(misplaced).toEqual([]);
  });

  test("a word shared by headings of one page shows at most two of them", () => {
    const flooded = sectionWords().filter((word) => {
      const shown = new Map<string, number>();
      for (const doc of search(word, "palette", 20)) {
        if (doc.kind !== "section") continue;
        const page = doc.href.split("#")[0];
        shown.set(page, (shown.get(page) ?? 0) + 1);
      }
      return [...shown.values()].some((count) => count > 2);
    });
    expect(flooded).toEqual([]);
  });

  test("a section ranks below its own page when the page matches too", () => {
    const misplaced = sectionWords().filter((word) => {
      const results = search(word, "palette", 20);
      return results.some((doc, at) => {
        if (doc.kind !== "section" || nameKey(doc.name) === nameKey(word)) {
          return false;
        }
        const pageAt = results.findIndex(
          (other) =>
            other.kind === "page" && other.href === doc.href.split("#")[0],
        );
        return pageAt > at;
      });
    });
    expect(misplaced).toEqual([]);
  });

  test("an area name finds its zone", () => {
    expect(search("Milldenn").map((doc) => doc.href)).toContain(
      "/zones/crescent_coast",
    );
  });
});

describe("search scopes", () => {
  test("the palette leaves out map placements, and the map keeps them", () => {
    const palette = search("Milldenn", "palette", 50);
    expect(palette.filter((doc) => PLACEMENT_KINDS.has(doc.kind))).toEqual([]);
    // The map search shows 20 results.
    const map = search("Milldenn", "map", 20);
    expect(map.filter((doc) => doc.kind === "portal").length).toBeGreaterThan(
      0,
    );
  });

  test("the map keeps each placement, even where they share a destination", () => {
    const portals = search("Twisted Haunt", "map", 100).filter(
      (doc) => doc.kind === "portal",
    );
    expect(portals.length).toBeGreaterThan(1);
  });

  test("every non-template portal placement has its own document", () => {
    const placements = db
      .prepare("SELECT id FROM portals WHERE is_template = 0 ORDER BY id")
      .all() as Array<{ id: string }>;
    expect(placements.length).toBeGreaterThan(0);
    expect(
      docs
        .filter((doc) => doc.kind === "portal")
        .map((doc) => doc.id)
        .sort(),
    ).toEqual(placements.map((placement) => placement.id));
  });

  test("the map scope finds an entity of every map category by name", () => {
    const mapKinds = [
      "monster",
      "npc",
      "zone",
      "gathering_resource",
      "chest",
      "treasure",
      "altar",
      "house",
      "market_stall",
      "trap",
      "crafting_station",
      "alchemy_table",
      "scribing_table",
      "portal",
      "item",
      "quest",
    ] as const;
    const missing = mapKinds.filter((kind) => {
      const doc = docs.find((candidate) => candidate.kind === kind);
      if (!doc) return true;
      return !rankSearch(loaded, doc.name, { scope: "map", limit: 100 }).some(
        ({ doc: found }) => found.kind === kind && found.id === doc.id,
      );
    });
    expect(missing).toEqual([]);
  });

  test("the map scope finds houses by their keywords", () => {
    const houses = search("housing", "map", 50).filter(
      (doc) => doc.kind === "house",
    );
    expect(houses.length).toBeGreaterThan(0);
  });

  test("finds all eight Milldenn Market stalls only in map search", () => {
    const text = "Milldenn Market Stall";
    expect(
      search(text, "palette", 50).some((doc) => doc.kind === "market_stall"),
    ).toBe(false);
    const stalls = search(text, "map", 20).filter(
      (doc) => doc.kind === "market_stall",
    );
    expect(stalls.map((doc) => doc.id).sort()).toEqual(
      Array.from({ length: 8 }, (_, i) => `market_stall_${i}`),
    );
  });
});

describe("indexed content", () => {
  test("seasonal entities carry season terms and result details", () => {
    for (const [kind, id, season] of [
      ["monster", "pumpkin_head", "Halloween"],
      ["monster", "witch", "Halloween"],
      ["npc", "santa_claus", "Winter Festival"],
      ["quest", "keeping_the_winter_peace", "Winter Festival"],
      ["item", "spook_token", "Halloween"],
      ["item", "winter_festival_coin", "Winter Festival"],
    ]) {
      const doc = docs.find((doc) => doc.kind === kind && doc.id === id);
      expect(doc, `${kind}:${id}`).toMatchObject({ detail: season });
      expect(doc?.keywords.toLowerCase()).toContain(season.toLowerCase());
      if (season === "Winter Festival")
        expect(doc?.keywords).toContain("christmas");
    }
    expect(
      docs.find(
        (doc) => doc.id === "christmas_deer_costume" && doc.kind === "item",
      ),
    ).toMatchObject({ detail: null });
  });
  test("every Notable NPC is found and carries its classification", () => {
    const notable = (
      db.prepare("SELECT id FROM npcs WHERE is_notable = 1").all() as Array<{
        id: string;
      }>
    ).map(({ id }) => id);
    expect(notable.length).toBeGreaterThan(0);
    const rows = search("notable", "palette", 50).filter(
      (doc) => doc.kind === "npc",
    );
    for (const id of notable) {
      expect(rows.find((doc) => doc.id === id)).toMatchObject({
        detail: "Notable",
      });
    }
  });

  test("barber searches return barbers and no bank-only NPC", () => {
    const npcs = search("barber", "palette", 50).filter(
      (doc) => doc.kind === "npc",
    );
    const roles = new Map(
      (
        db.prepare("SELECT id, roles FROM npcs").all() as Array<{
          id: string;
          roles: string | null;
        }>
      ).map(({ id, roles }) => [id, JSON.parse(roles ?? "{}")]),
    );
    expect(npcs.length).toBeGreaterThan(0);
    expect(npcs.filter((doc) => !roles.get(doc.id)?.is_barber)).toEqual([]);
  });

  test("item comments are not searchable", async () => {
    // A word that occurs only in the comment proves the comment is unindexed.
    const fixture = new Database(":memory:");
    fixture.exec(readFileSync("../build-pipeline/schema.sql", "utf8"));
    // An older database can still contain private developer notes.
    fixture.exec("ALTER TABLE items ADD COLUMN comments TEXT");
    fixture
      .prepare("INSERT INTO zones (id, zone_id, name) VALUES (?, ?, ?)")
      .run("unknown", 0, "Unknown");
    fixture
      .prepare(
        "INSERT INTO items (id, name, item_type, tooltip, comments) VALUES (?, ?, ?, ?, ?)",
      )
      .run(
        "soul_ember",
        "Soul Ember",
        "general",
        "Glowing fragments from defeated bosses.",
        "Used to buy skins in Skin Vendor",
      );
    const index = loadSearchIndex(
      createSearchPayload(await buildSearchDocuments(fixture)),
    );
    fixture.close();
    const found = (text: string) =>
      rankSearch(index, text, { scope: "palette", limit: 10 }).map(
        ({ doc }) => doc.id,
      );
    expect(found("glowing")).toContain("soul_ember");
    expect(found("skins")).not.toContain("soul_ember");
  });

  test("portal searches retain both endpoint areas and zones for every placement", async () => {
    const fixture = new Database(":memory:");
    fixture.exec(readFileSync("../build-pipeline/schema.sql", "utf8"));
    try {
      fixture.exec(`
        INSERT INTO zones (id, zone_id, name) VALUES
          ('crescent_coast', 4, 'Crescent Coast'),
          ('twilight_forest', 1, 'Twilight Forest');
        INSERT INTO zone_triggers (id, name, zone_id) VALUES
          ('milldenn', 'Milldenn', 4),
          ('twisted_haunt', 'Twisted Haunt', 1);
        INSERT INTO portals
          (id, is_template, from_zone_id, from_sub_zone_id, to_zone_id, to_sub_zone_id)
        VALUES
          ('portal_one', 0, 'crescent_coast', 'milldenn', 'twilight_forest', 'twisted_haunt'),
          ('portal_two', 0, 'crescent_coast', 'milldenn', 'twilight_forest', 'twisted_haunt'),
          ('portal_template', 1, 'crescent_coast', 'milldenn', 'twilight_forest', 'twisted_haunt');
        INSERT INTO portals
          (id, is_template, from_zone_id, from_sub_zone_id, destination_withheld)
        VALUES ('portal_withheld', 0, 'crescent_coast', 'milldenn', 1);
      `);
      const portalDocs = (await buildSearchDocuments(fixture)).filter(
        (doc) => doc.kind === "portal",
      );
      const index = loadSearchIndex(createSearchPayload(portalDocs));
      const found = (text: string) =>
        rankSearch(index, text, { scope: "map", limit: 20 })
          .map(({ doc }) => doc.id)
          .sort();
      const visible = ["portal_one", "portal_two"];
      const all = [...visible, "portal_withheld"];
      expect(portalDocs.map((doc) => doc.id)).toEqual(all);
      expect(found("Milldenn")).toEqual(all);
      expect(found("Crescent Coast")).toEqual(all);
      expect(found("Twisted Haunt")).toEqual(visible);
      expect(found("Twilight Forest")).toEqual(visible);
      expect(portalDocs.find((doc) => doc.id === "portal_withheld")?.name).toBe(
        "Milldenn → Redacted location",
      );
    } finally {
      fixture.close();
    }
  });

  test("every page and filtered list opens a route that exists", () => {
    const hrefs = docs
      .filter((doc) => doc.kind === "page" || doc.kind === "list")
      // The FAQ page renders its anchors from the same data as these results.
      .map((doc) => doc.href.split("?")[0].replace(/^\/faq#.*/, "/faq"));
    expect(missingAnchors(hrefs)).toEqual([]);
  });

  test("every NPC service role has a filtered list", () => {
    const listed = new Set(
      FILTERED_LISTS.filter((list) => list.filter.kind === "npc-role").map(
        (list) => list.filter.value,
      ),
    );
    expect(
      ROLE_CONFIG.map((role) => role.key).filter((key) => !listed.has(key)),
    ).toEqual([]);
  });

  test("every filtered list matches rows in the data", () => {
    const countRows = (sql: string, value: string): number => {
      const n: unknown = db.prepare(sql).pluck().get(value);
      if (typeof n !== "number") throw new Error(`Not a count: ${String(n)}`);
      return n;
    };
    const count: Record<string, (value: string) => number> = {
      "item-slot": (value) =>
        countRows("SELECT count(*) FROM items WHERE slot = ?", value),
      // The item list files armor set bonuses under their own type.
      "item-type": (value) =>
        countRows(
          `SELECT count(*) FROM items WHERE CASE
             WHEN item_type = 'augment' AND augment_armor_set_name != ''
             THEN 'armor_set_bonus' ELSE item_type END = ?`,
          value,
        ),
      "npc-role": (value) =>
        countRows(
          "SELECT count(*) FROM npcs WHERE json_extract(roles, '$.' || ?) = 1",
          value,
        ),
      "monster-class": (value) =>
        countRows(
          `SELECT count(*) FROM monsters WHERE CASE
             WHEN is_fabled THEN 'fabled' WHEN is_boss THEN 'boss'
             WHEN is_elite THEN 'elite' ELSE 'regular' END = ?`,
          value,
        ),
      "item-season": (value) =>
        countRows(
          "SELECT count(*) FROM item_seasons WHERE season_id = ?",
          value,
        ),
      "monster-season": (value) =>
        countRows("SELECT count(*) FROM monsters WHERE season = ?", value),
      "npc-season": (value) =>
        countRows("SELECT count(*) FROM npcs WHERE season = ?", value),
      "quest-season": (value) =>
        countRows(
          "SELECT count(DISTINCT m.quest_id) FROM npc_quest_memberships m JOIN npcs n ON n.id = m.npc_id WHERE m.role = 'offer' AND n.season = ?",
          value,
        ),
    };
    const empty = FILTERED_LISTS.filter(
      (list) => count[list.filter.kind](list.filter.value) === 0,
    ).map((list) => list.name);
    expect(empty).toEqual([]);
  });

  test("no removed entity is named in the index", () => {
    const ledger = JSON.parse(
      readFileSync("../redactions.lock.json", "utf8"),
    ) as { removed: Record<string, unknown> };
    const removed = Object.keys(ledger.removed).map((key) =>
      key.split(":").slice(1).join(":"),
    );
    expect(removed.length).toBeGreaterThan(0);
    const alternatives = [...new Set(removed)].map((id) =>
      id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    );
    // The stored documents carry every identifier and link. The term dictionary
    // lowercases prose, so a published quest text naming a removed weapon would
    // match that weapon's identifier, and prose naming withheld content stays.
    const named = new RegExp(
      `(?:^|[^A-Za-z0-9_])(${alternatives.join("|")})(?=[^A-Za-z0-9_]|$)`,
    ).exec(JSON.stringify(docs))?.[1];
    expect(named).toBeUndefined();
  });
});

test.each([
  ["do timers run offline", "timers-offline"],
  ["where is my save", "save-files"],
  ["steam cloud", "save-files"],
  ["rare not spawning", "rare-spawn"],
  ["reset skills", "reset"],
  ["merc potions", "mercenary-potions"],
  ["haste cap", "haste"],
  ["where next after krom razz", "next-dungeon"],
  ["best merc comp", "best-mercenaries"],
])("%s finds its answer in the FAQ", (query, id) => {
  expect(search(query, "palette", 3).map((doc) => doc.href)).toContain(
    `/faq#${id}`,
  );
});

test("evidence pages can be found through the player search index", () => {
  expect(search("bug").map((doc) => doc.href)).toContain("/known-bugs");
  expect(search("source coverage").map((doc) => doc.href)).toContain(
    "/source-coverage",
  );
});
