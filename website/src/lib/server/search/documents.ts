import { nameContexts } from "#lib/server/name-context.ts";
import type Database from "better-sqlite3";
import {
  entityRegistry,
  searchableEntities,
  type EntityDef,
  type SearchableEntityId,
} from "#lib/entities/registry.ts";
import { guideCoverage } from "#lib/data/game-guide/coverage.ts";
import { FAQ } from "#lib/data/faq.ts";
import { MECHANICS_GROUPS } from "#lib/data/mechanics.ts";
import { MECHANICS_SECTIONS } from "#lib/data/mechanics-sections.ts";
import type { IndexedDoc } from "#lib/search/engine.ts";
import { FILTERED_LISTS, listHref, listTableLabel } from "#lib/search/lists.ts";
import { nameKey } from "#lib/search/normalize.ts";
import { loadAcquisition } from "#lib/server/acquisition.ts";
import { SEASONS, seasonHref, type Season } from "#lib/data/seasonal-events.ts";
import {
  projectItemSeasons,
  projectQuestSeasons,
} from "#lib/acquisition/projections.ts";
import { marketStallName } from "#lib/acquisition/market.ts";

/** Text of one entity before its destination and artwork are resolved. */
interface EntityText {
  readonly entityId: string;
  readonly name: string;
  /** What the result says it is, where the entity's own label is too broad. */
  readonly label?: string;
  readonly aliases: string;
  readonly keywords: string;
  readonly content: string;
  readonly detail: string | null;
}

type RawRow = Record<string, unknown>;
type Builder = (db: Database.Database) => EntityText[] | Promise<EntityText[]>;

const tableColumnsCache = new Map<string, Set<string>>();

// The game names some sub-zones like their zone in other letter case or without its
// leading "The", such as The Lone-Lands in The Lone-lands and Molten Summit in The
// Molten Summit, so the comparison ignores both.
const LOCATION_SQL =
  "CASE WHEN t.name IS NOT NULL AND lower(t.name) != lower(z.name) AND 'the ' || lower(t.name) != lower(z.name) THEN t.name || ', ' ELSE '' END || z.name";

function tableColumns(db: Database.Database, table: string): Set<string> {
  const cached = tableColumnsCache.get(table);
  if (cached) return cached;
  const columns = new Set(
    (
      db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
    ).map((column) => column.name),
  );
  tableColumnsCache.set(table, columns);
  return columns;
}

function optionalColumn(
  columns: Set<string>,
  candidates: readonly string[],
): string | null {
  return candidates.find((column) => columns.has(column)) ?? null;
}

function plainText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\{[^{}]*\}/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[^\S\u202F]+/g, " ")
    .trim();
}

function textFromRow(row: RawRow): EntityText | null {
  const entityId = String(row.id ?? "");
  const name = String(row.name ?? "").trim();
  if (!entityId || !name) return null;
  return {
    entityId,
    name,
    label: typeof row.label === "string" ? row.label : undefined,
    aliases: "",
    keywords: String(row.keywords ?? "").trim(),
    content: plainText(row.content),
    detail: typeof row.detail === "string" ? row.detail : null,
  };
}

function rowsToText(rows: RawRow[]): EntityText[] {
  return rows
    .map(textFromRow)
    .filter((text): text is EntityText => Boolean(text));
}

function tableBuilder(
  table: string,
  contentCandidates: readonly string[] = [
    "tooltip_plain",
    "tooltip_text",
    "tooltip_html",
    "tooltip",
  ],
): Builder {
  return (db) => {
    const columns = tableColumns(db, table);
    const contentFields = contentCandidates.filter((field) =>
      columns.has(field),
    );
    const keywordExpr = columns.has("keywords") ? "keywords" : "NULL";
    const contentExpr = contentFields.length
      ? contentFields
          .map((field) => `COALESCE(${field}, '')`)
          .join(" || ' ' || ")
      : "NULL";
    const nameExpr = columns.has("name") ? "name" : "id";
    return rowsToText(
      db
        .prepare(
          `SELECT id, ${nameExpr} AS name, ${keywordExpr} AS keywords, ${contentExpr} AS content FROM ${table} ORDER BY id`,
        )
        .all() as RawRow[],
    );
  };
}

const builders: Record<SearchableEntityId, Builder> = {
  item: tableBuilder("items"),
  monster: (db) =>
    rowsToText(
      db
        .prepare(
          `
    SELECT m.id, m.name, m.keywords, NULL AS content,
      (SELECT group_concat(location, ', ') FROM (
        SELECT DISTINCT ${LOCATION_SQL} AS location
        FROM monster_spawns s JOIN zones z ON z.id = s.zone_id
        LEFT JOIN zone_triggers t ON t.id = s.sub_zone_id
        WHERE s.monster_id = m.id ORDER BY location
      )) AS detail
    FROM monsters m ORDER BY m.id
  `,
        )
        .all() as RawRow[],
    ),
  npc: (db) =>
    rowsToText(
      db
        .prepare(
          `SELECT id, name, keywords, NULL AS content,
             CASE WHEN is_notable THEN 'Notable' END AS detail
           FROM npcs ORDER BY id`,
        )
        .all() as RawRow[],
    ),
  // A zone also answers to the names of its areas, such as its towns.
  zone: (db) => {
    const areas = db.prepare(
      `SELECT zt.name FROM zone_triggers zt
       JOIN zones z ON z.zone_id = zt.zone_id
       WHERE z.id = ? ORDER BY zt.name`,
    );
    return rowsToText(
      db
        .prepare(
          "SELECT id, name, description AS content FROM zones ORDER BY id",
        )
        .all() as RawRow[],
    ).map((zone) => {
      const zoneKey = nameKey(zone.name).replace(/^the /, "");
      const areaNames = (areas.all(zone.entityId) as Array<{ name: string }>)
        .map((area) => area.name)
        .filter((name) => nameKey(name).replace(/^the /, "") !== zoneKey);
      return { ...zone, aliases: areaNames.join(" ") };
    });
  },
  quest: tableBuilder("quests", [
    "tooltip_complete_plain",
    "tooltip_complete_html",
    "tooltip_complete",
    "tooltip_html",
    "tooltip",
  ]),
  chest: (db) =>
    rowsToText(
      db
        .prepare(
          `
    SELECT c.id, 'Chest' AS name, c.keywords,
      ${LOCATION_SQL} AS detail
    FROM chests c JOIN zones z ON z.id = c.zone_id
    LEFT JOIN zone_triggers t ON t.id = c.sub_zone_id
    ORDER BY c.id
  `,
        )
        .all() as RawRow[],
    ),
  gathering_resource: async (db) => {
    const rows = db
      .prepare(
        `
      SELECT r.id, r.name, r.keywords, r.description AS content, r.is_fishing_spot,
        (SELECT group_concat(name, ', ') FROM (
          SELECT DISTINCT z.name AS name
          FROM gathering_resource_spawns s JOIN zones z ON z.id = s.zone_id
          WHERE s.resource_id = r.id ORDER BY z.name
        )) AS detail
      FROM gathering_resources r ORDER BY r.id
    `,
      )
      .all() as RawRow[];
    const spawns = db
      .prepare(
        `
      SELECT s.id, s.resource_id FROM gathering_resource_spawns s
      JOIN gathering_resources r ON r.id = s.resource_id
      WHERE r.is_fishing_spot = 1 ORDER BY s.id
    `,
      )
      .all() as { id: string; resource_id: string }[];

    const model = await loadAcquisition(db, {
      kind: "providers",
      providers: spawns.map((spawn) => ({
        kind: "resource_spawns",
        id: spawn.id,
      })),
    });
    const resourceBySpawn = new Map(
      spawns.map((spawn) => [spawn.id, spawn.resource_id]),
    );
    const catches = new Map<string, Map<string, number>>();
    for (const method of model.methodViews.values()) {
      if (method.ruleId !== "fishing" || !method.rooted) continue;
      const binding = model.rows.facts.acquisition_method_fishing_rules.find(
        (row) => row.method_id === method.methodId,
      );
      const fishingRule = model.rows.facts.loot_fishing_rules.find(
        (row) => row.id === binding?.fishing_rule_id,
      );
      if (!fishingRule)
        throw new Error(`Missing fishing rule for ${method.methodId}`);
      const primary =
        model.entriesByPool.get(String(fishingRule.primary_pool_id)) ?? [];
      for (const provider of method.providers) {
        if (provider.ref.kind !== "resource_spawns") continue;
        const resourceId = resourceBySpawn.get(provider.ref.id);
        if (!resourceId) continue;
        const outcomes = catches.get(resourceId) ?? new Map<string, number>();
        catches.set(resourceId, outcomes);
        for (const entry of primary) {
          if (!entry.item_id || entry.withheld || entry.probability <= 0)
            continue;
          outcomes.set(
            entry.item_id,
            Math.max(outcomes.get(entry.item_id) ?? 0, entry.probability),
          );
        }
      }
    }
    return rowsToText(
      rows.map((row) => {
        const outcomes = catches.get(String(row.id));
        const names = [...(outcomes ?? [])]
          .map(([id, probability]) => ({
            name: String(model.entities.get("items")?.get(id)?.name ?? id),
            probability,
          }))
          .sort(
            (a, b) =>
              b.probability - a.probability || a.name.localeCompare(b.name),
          )
          .slice(0, 3)
          .map((item) => item.name);
        return {
          ...row,
          detail: [
            row.detail,
            names.length ? `Catches: ${names.join(", ")}` : null,
          ]
            .filter(Boolean)
            .join(". "),
        };
      }),
    );
  },
  skill: (db) => {
    const columns = tableColumns(db, "skills");
    const keywordExpr = columns.has("keywords")
      ? "keywords"
      : "trim(coalesce(damage_type, '') || ' ' || coalesce(buff_category, '') || ' ' || coalesce(player_classes, '') || ' ' || coalesce(skill_aggro_message, ''))";
    const tooltip = optionalColumn(columns, [
      "tooltip_plain",
      "tooltip_text",
      "tooltip_template",
    ]);
    return rowsToText(
      db
        .prepare(
          `SELECT id, name, ${keywordExpr} AS keywords, ${tooltip ? `${tooltip} AS content` : "NULL AS content"} FROM skills ORDER BY id`,
        )
        .all() as RawRow[],
    );
  },
  class: tableBuilder("classes", ["description"]),
  altar: (db) =>
    rowsToText(
      db
        .prepare(
          `
    SELECT a.id, a.name, a.keywords,
      ${LOCATION_SQL} AS detail
    FROM altars a JOIN zones z ON z.id = a.zone_id
    LEFT JOIN zone_triggers t ON t.id = a.sub_zone_id
    ORDER BY a.id
  `,
        )
        .all() as RawRow[],
    ),
  faction: tableBuilder("factions", ["description"]),
  profession: tableBuilder("professions", ["description"]),
  trap: tableBuilder("traps", ["description"]),
  house: tableBuilder("houses", ["description"]),
  market_stall: (db) =>
    rowsToText(
      db
        .prepare<[], { id: string; stall_index: number; detail: string }>(
          `
        SELECT s.id, s.stall_index, ${LOCATION_SQL} AS detail
        FROM market_stalls s JOIN zones z ON z.id = s.zone_id
        LEFT JOIN zone_triggers t ON t.id = s.sub_zone_id
        ORDER BY s.stall_index
      `,
        )
        .all()
        .map((row) => ({ ...row, name: marketStallName(row.stall_index) })),
    ),
  // Each virtue has two shrines of one name, so the zone tells them apart.
  virtue_shrine: (db) =>
    rowsToText(
      db
        .prepare(
          `
    SELECT s.id, s.name, 'shrine virtue blessing ' || v.name AS keywords,
      ${LOCATION_SQL} AS detail
    FROM virtue_shrines s JOIN virtues v ON v.id = s.virtue_id
    JOIN zones z ON z.id = s.zone_id
    LEFT JOIN zone_triggers t ON t.id = s.sub_zone_id
    ORDER BY s.id
  `,
        )
        .all() as RawRow[],
    ),
  crafting_station: tableBuilder("crafting_stations"),
  alchemy_table: tableBuilder("alchemy_tables"),
  scribing_table: tableBuilder("scribing_tables"),
  portal: (db) =>
    rowsToText(
      db
        .prepare(
          `
        SELECT
          p.id,
          COALESCE(NULLIF(fs.name, ''), NULLIF(fz.name, ''), 'Unknown origin')
            || ' → ' ||
          CASE WHEN p.destination_withheld = 1 THEN 'Redacted location'
            ELSE COALESCE(NULLIF(ts.name, ''), NULLIF(tz.name, ''), 'Unknown destination')
          END AS name,
          p.keywords,
          trim(COALESCE(fz.name, '') || ' ' || COALESCE(fs.name, '') || ' ' ||
            CASE WHEN p.destination_withheld = 1 THEN ''
              ELSE COALESCE(tz.name, '') || ' ' || COALESCE(ts.name, '')
            END) AS content
        FROM portals p
        LEFT JOIN zone_triggers fs ON fs.id = p.from_sub_zone_id
        LEFT JOIN zone_triggers ts ON ts.id = p.to_sub_zone_id
        LEFT JOIN zones fz ON fz.id = p.from_zone_id
        LEFT JOIN zones tz ON tz.id = p.to_zone_id
        WHERE p.is_template = 0
        ORDER BY p.id
      `,
        )
        .all() as RawRow[],
    ),
  treasure: (db) =>
    rowsToText(
      db
        .prepare(
          `
        SELECT tl.id, COALESCE(i.name, 'Treasure map') AS name,
               NULL AS keywords, NULL AS content
        FROM treasure_locations tl
        LEFT JOIN items i ON i.id = tl.required_map_id
        ORDER BY tl.id
      `,
        )
        .all() as RawRow[],
    ),
  recipe: (db) =>
    rowsToText(
      db
        .prepare(
          `
        SELECT COALESCE(d.crafting_recipe_id, d.alchemy_recipe_id, d.scribing_recipe_id) AS id,
          i.name AS name,
          upper(substr(d.display_kind, 1, 1)) || substr(d.display_kind, 2) || ' Recipe' AS label,
          d.display_kind || ' recipe' AS keywords,
          i.tooltip_html AS content
        FROM acquisition_recipe_details d
        JOIN items i ON i.id = d.declared_result_item_id
        ORDER BY 1
      `,
        )
        .all() as RawRow[],
    ),
  mercenary: (db) =>
    rowsToText(
      db
        .prepare(
          "SELECT id, name, 'mercenary companion' AS keywords, NULL AS content FROM pets WHERE is_mercenary = 1 ORDER BY id",
        )
        .all() as RawRow[],
    ),
  summon: (db) =>
    rowsToText(
      db
        .prepare(
          `
    SELECT p.id, p.name, 'summon companion pet' AS keywords,
      (SELECT group_concat(owner, ', ') FROM (
        SELECT DISTINCT upper(substr(c.value, 1, 1)) || substr(c.value, 2) || ' skill: ' || s.name AS owner
        FROM skills s, json_each(s.player_classes) c WHERE s.pet_id = p.id
        UNION
        SELECT DISTINCT m.name AS owner FROM skills s
        JOIN pet_skills ps ON ps.skill_id = s.id
        JOIN pets m ON m.id = ps.pet_id AND m.is_mercenary = 1
        WHERE p.id IN (s.archer_pet_id, s.reaper_pet_id)
        ORDER BY owner
      )) AS detail
    FROM pets p WHERE p.is_mercenary = 0 ORDER BY p.id
  `,
        )
        .all() as RawRow[],
    ),
  achievement: (db) =>
    rowsToText(
      db
        .prepare(
          "SELECT id, name, NULL AS keywords, description AS content FROM achievements ORDER BY id",
        )
        .all() as RawRow[],
    ),
  guide_topic: (db) => {
    const articles = db
      .prepare("SELECT id, title, body FROM game_guide_articles ORDER BY id")
      .all() as { id: string; title: string; body: string }[];
    return rowsToText(
      articles.map(({ id, title, body }) => ({
        id,
        name: title,
        keywords: "adventurers guide help",
        content: guideCoverage[id]?.searchText ?? body,
      })),
    );
  },
};

async function entityDocs(db: Database.Database): Promise<IndexedDoc[]> {
  const imagePath = db.prepare(
    `SELECT public_path FROM visual_assets
     WHERE domain = ? AND entity_id = ? AND kind = ?`,
  );
  const imageFor = (def: EntityDef, entityId: string): string | null => {
    if (!def.imageDomain || !def.imageKind) return null;
    const row = imagePath.get(def.imageDomain, entityId, def.imageKind) as
      { public_path: string } | undefined;
    return row ? `/${row.public_path}` : null;
  };
  const seasonsByEntity = new Map<string, readonly Season[]>();
  for (const [kind, table] of [
    ["monster", "monsters"],
    ["npc", "npcs"],
  ] as const) {
    const seasonal = db
      .prepare(`SELECT id, season FROM ${table} WHERE season IS NOT NULL`)
      .all() as Array<{ id: string; season: Season }>;
    for (const row of seasonal)
      seasonsByEntity.set(`${kind}:${row.id}`, [row.season]);
  }
  const itemIds = (
    db
      .prepare("SELECT DISTINCT item_id FROM item_seasons ORDER BY item_id")
      .all() as Array<{ item_id: string }>
  ).map((row) => row.item_id);
  const questIds = (
    db
      .prepare(
        `SELECT DISTINCT m.quest_id FROM npc_quest_memberships m JOIN npcs n ON n.id = m.npc_id WHERE m.role = 'offer' AND n.season IS NOT NULL ORDER BY m.quest_id`,
      )
      .all() as Array<{ quest_id: string }>
  ).map((row) => row.quest_id);

  const itemModel = await loadAcquisition(db, { kind: "items", itemIds });
  for (const id of itemIds)
    seasonsByEntity.set(`item:${id}`, projectItemSeasons(itemModel, id));
  const questModel = await loadAcquisition(db, {
    kind: "requirements",
    entities: questIds.map((id) => ({ kind: "quest", id })),
  });
  for (const id of questIds)
    seasonsByEntity.set(`quest:${id}`, projectQuestSeasons(questModel, id));

  const docs: IndexedDoc[] = [];
  for (const kind of searchableEntities) {
    const def = entityRegistry[kind];
    const contexts =
      kind === "quest" || kind === "skill" ? nameContexts(db, kind) : null;
    for (const text of await builders[kind](db)) {
      const context = contexts?.get(text.entityId);
      const seasons = seasonsByEntity.get(`${kind}:${text.entityId}`) ?? [];
      const seasonNames = seasons
        .map((season) => SEASONS[season].name)
        .join(", ");
      const seasonTerms = seasons
        .map((season) => `${SEASONS[season].name} ${season}`)
        .join(" ");
      docs.push({
        kind,
        id: text.entityId,
        name: text.name,
        // A season also names its actors, not just the rewards they provide.
        aliases:
          `${text.aliases} ${kind === "monster" || kind === "npc" ? seasonTerms : ""}`.trim(),
        href: def.detailHref(text.entityId),
        label: text.label ?? def.label,
        detail:
          [context, seasonNames || text.detail].filter(Boolean).join(" · ") ||
          null,
        image: imageFor(def, text.entityId),
        keywords:
          `${text.keywords} ${context ?? ""} ${text.detail ?? ""} ${seasonTerms}`.trim(),
        content: text.content,
      });
    }
  }
  return docs;
}

function pageDocs(db: Database.Database): IndexedDoc[] {
  // A page's subtitle names what the page covers, so it counts as an alias.
  const page = (name: string, href: string, aliases: string): IndexedDoc => ({
    kind: "page",
    id: href,
    name,
    href,
    label: "Page",
    detail: null,
    image: null,
    aliases,
    keywords: "",
    content: "",
  });
  const overviews = new Map<string, IndexedDoc>();
  for (const kind of searchableEntities) {
    const { overviewHref, pluralLabel } = entityRegistry[kind];
    if (overviewHref === "/map" || overviewHref === "/mechanics") continue;
    if (!overviews.has(overviewHref)) {
      overviews.set(overviewHref, page(pluralLabel, overviewHref, "list all"));
    }
  }
  // A mechanics entry that points into an overview page, such as the
  // mercenary rules on /mercenaries, is the same page as that overview.
  const docs = MECHANICS_GROUPS.flatMap((group) =>
    group.pages
      .filter((mechanics) => !overviews.has(mechanics.href.split("#")[0]))
      .map((mechanics) =>
        page(
          mechanics.title,
          mechanics.href,
          `mechanics rules ${mechanics.description}`,
        ),
      ),
  );
  docs.push(...overviews.values());
  const classes = db
    .prepare("SELECT id,name FROM classes ORDER BY id")
    .all() as { id: string; name: string }[];
  for (const entry of classes) {
    docs.push({
      ...page(
        entry.name + " Armor",
        "/items?items.item_type=equipment&items.class=" +
          encodeURIComponent(entry.id),
        entry.name + " armour equipment gear wearable",
      ),
      kind: "list",
      label: "Equipment",
    });
  }
  docs.push(
    page(
      "How to fish",
      "/professions/fishing#how-it-works",
      "catch fish fishing rod reel bite",
    ),
    page(
      "Starting quests",
      "/quests#how-quests-work",
      "first quest start accept track hand in beginner",
    ),
    page(
      "Leveling",
      "/mechanics/experience#levels",
      "where to level gain experience level up xp",
    ),
  );
  docs.push(
    page(
      "Item Source Coverage",
      "/source-coverage",
      "unknown unresolved sources possible chest rewards",
    ),
    page(
      "Known Bugs",
      "/known-bugs",
      "bug game defects workarounds screenshots",
    ),
    // The navigation calls the page Mods, and its title names the mod.
    page("Mods", "/mods", "mod download addon plugin"),
    page(
      "Pocket Compendium",
      "/mods",
      "mod mods download addon plugin quality of life",
    ),
    page(
      "Install Pocket Compendium",
      "/mods/install",
      "mod mods installation setup melonloader uninstall update",
    ),
    page(
      "Pocket Compendium Changelog",
      "/mods/changelog",
      "mod mods versions releases history",
    ),
    page(
      "FAQ",
      "/faq",
      "frequently asked questions help answers beginner new player",
    ),
    ...FAQ.flatMap((topic) =>
      topic.entries.map((entry) => ({
        ...page(entry.question, `/faq#${entry.id}`, entry.terms),
        detail: "FAQ",
        content: entry.answer,
      })),
    ),
    page(
      "Where to Go Next",
      "/guides/where-to-go-next",
      "progression guide order dungeon boss vet veteran level gear up endgame level 50 wf vov ms tov ov krom sunken",
    ),
    page(
      "Choosing Mercenaries",
      "/guides/choosing-mercenaries",
      "best merc mercs party team comp composition setup solo guide merc gear stats which mercenary pull",
    ),
    page("Map", "/map", "interactive world map locations"),
    page("Mechanics", "/mechanics", "rules reference"),
  );
  return docs;
}

/**
 * Adds every entry of a mechanics page's contents to `docs`. A guide article
 * that opens the same section already represents it, so the heading becomes
 * one of the article's aliases and the words of its id become keywords, rather
 * than a second result for one destination. Any other section is a result of
 * its own: its page title is a keyword, so a query naming both, such as
 * "combat healing", finds it, and it is labelled like a guide article, because
 * both open a section of a page.
 */
function withSections(docs: readonly IndexedDoc[]): IndexedDoc[] {
  const result = [...docs];
  const articleAt = new Map(
    result.flatMap((doc, at) =>
      doc.kind === "guide_topic" ? [[doc.href, at] as const] : [],
    ),
  );
  const pages = MECHANICS_GROUPS.flatMap((group) => [...group.pages]);
  for (const mechanics of pages) {
    const path = mechanics.href.split("#")[0];
    for (const section of MECHANICS_SECTIONS[mechanics.href]) {
      const href = `${path}#${section.id}`;
      const at = articleAt.get(href);
      const season = (Object.keys(SEASONS) as Season[]).find(
        (season) => seasonHref(season) === href,
      );
      if (at === undefined) {
        result.push({
          kind: "section",
          id: href,
          name: section.label,
          href,
          label: entityRegistry.guide_topic.label,
          detail: mechanics.title,
          image: null,
          aliases: season ?? "",
          keywords: `${mechanics.title} ${season ?? ""}`,
          content: "",
        });
      } else {
        const article = result[at];
        result[at] = {
          ...article,
          aliases:
            `${article.aliases} ${section.label} ${mechanics.title}`.trim(),
          keywords: `${article.keywords} ${section.id.replaceAll("-", " ")}`,
          detail: mechanics.title,
        };
      }
    }
  }
  return result;
}

function listDocs(): IndexedDoc[] {
  return FILTERED_LISTS.map((list) => ({
    kind: "list",
    id: `${list.filter.kind}:${list.filter.value}`,
    name: list.name,
    href: listHref(list.filter),
    label: listTableLabel(list.filter),
    detail: null,
    image: null,
    aliases: list.aliases ?? "",
    keywords: "",
    content: "",
  }));
}

/** Every document of the search index, in a stable order. */
export async function buildSearchDocuments(
  db: Database.Database,
): Promise<IndexedDoc[]> {
  tableColumnsCache.clear();
  return [
    ...withSections([...(await entityDocs(db)), ...pageDocs(db)]),
    ...listDocs(),
  ];
}
