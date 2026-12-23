import { levelingExamples } from "#lib/queries/leveling.server.ts";
import { getDb } from "#lib/db.server.ts";
import type Database from "better-sqlite3";
import type { PageServerLoad } from "./$types";
import { getAchievementsLinkingTo } from "#lib/queries/achievements.server.ts";
import type { LinkedAchievement } from "#lib/types/achievements.ts";
import {
  getItemLinkData,
  type ItemLinkData,
} from "#lib/server/entity-image-paths.ts";

export const prerender = true;

export interface ItemRef {
  id: string;
  name: string;
  quality: number;
  tooltip_html: string | null;
  visual_public_path: string | null;
}

interface NamedRef {
  id: string;
  name: string;
}

interface ExperiencePageData {
  examples: ReturnType<typeof levelingExamples>;
  redemptionToken: ItemRef | null;
  maxLevelReward: ItemRef | null;
  xpScrolls: Array<NamedRef & ItemLinkData & { xp: number }>;
  veteranMaster: NamedRef | null;
  discoveryCities: Array<NamedRef & { zoneId: string | null }>;
  maxLevel: number;
  maxVeteranPoints: number;
  attributeGains: Array<{ className: string; gains: string[] }>;
  achievements: LinkedAchievement[];
}

// Source: the export's game_config.json special_items — the game resolves these two
// items through GameManager.redemptionToken and GameManager.RewardMaxLevelItem
// (mods/DataExporter/Exporters/GameConfigExporter.cs:82-83). The export is not loaded
// into the database, so the ids are pinned here and the display data comes from items.
const REDEMPTION_TOKEN_ID = "token_of_redemption";
const MAX_LEVEL_REWARD_ID = "scroll_of_knowledge_v";

const XP_SCROLLS = [
  { id: "scroll_of_knowledge_i", name: "Scroll of Knowledge I", xp: 250 },
  { id: "scroll_of_knowledge_ii", name: "Scroll of Knowledge II", xp: 1_000 },
  { id: "scroll_of_knowledge_iii", name: "Scroll of Knowledge III", xp: 5_000 },
  { id: "scroll_of_knowledge_iv", name: "Scroll of Knowledge IV", xp: 25_000 },
  { id: MAX_LEVEL_REWARD_ID, name: "Scroll of Knowledge V", xp: 100_000 },
  {
    id: "scroll_of_illumination",
    name: "Scroll of Illumination",
    xp: 1_500_000,
  },
];

function getItem(db: Database.Database, id: string): ItemRef | null {
  const row = db
    .prepare(
      `
      SELECT i.id, i.name, i.quality, i.tooltip_html,
             va.public_path AS visual_public_path
      FROM items i
      LEFT JOIN visual_assets va
        ON va.domain = 'item' AND va.entity_id = i.id AND va.kind = 'icon'
      WHERE i.id = ?
    `,
    )
    .get(id) as ItemRef | undefined;
  return row ?? null;
}

export const load: PageServerLoad = (): ExperiencePageData => {
  const db = getDb();

  const redemptionToken = getItem(db, REDEMPTION_TOKEN_ID);
  const maxLevelReward = getItem(db, MAX_LEVEL_REWARD_ID);
  const scrollLinks = getItemLinkData(
    db,
    XP_SCROLLS.map(({ id }) => id),
  );
  const veteranMaster = db
    .prepare(
      "SELECT id, name FROM npcs WHERE json_extract(roles, '$.is_veteran_master') = 1 ORDER BY name LIMIT 1",
    )
    .get() as NamedRef | undefined;
  // Source: server-scripts/ZoneTrigger.cs:NewZoneDiscovered — per-area discovery XP is derived by the pipeline.
  const discoveryCities = db
    .prepare(
      `SELECT t.id, t.name, z.id AS zoneId
       FROM zone_triggers t
       LEFT JOIN zones z ON z.zone_id = t.zone_id
       WHERE t.discovery_exp = 10
       ORDER BY t.name`,
    )
    .all() as ExperiencePageData["discoveryCities"];

  const rules = db
    .prepare(
      "SELECT max_level, max_veteran_points FROM progression_rules WHERE id = 1",
    )
    .get() as { max_level: number; max_veteran_points: number } | undefined;
  if (!rules)
    throw new Error(
      "Missing progression_rules.max_level and max_veteran_points",
    );
  const attributes = [
    "strength",
    "constitution",
    "dexterity",
    "intelligence",
    "wisdom",
    "charisma",
  ] as const;
  type ProgressionRow = {
    class_id: string;
    class_name: string;
    level: number;
  } & Record<(typeof attributes)[number], number>;
  const progression = db
    .prepare(
      `SELECT p.*, c.id AS class_id, c.name AS class_name FROM classes c LEFT JOIN class_level_progression p ON c.id = p.class_id ORDER BY c.rowid, p.level`,
    )
    .all() as ProgressionRow[];
  const byClass = new Map<string, ProgressionRow[]>();
  for (const row of progression) {
    const rows = byClass.get(row.class_id);
    if (rows) rows.push(row);
    else byClass.set(row.class_id, [row]);
  }
  const attributeGains = [...byClass].map(([classId, rows]) => {
    if (
      rows.length !== rules.max_level ||
      rows.some((row, index) => row.level !== index + 1)
    ) {
      throw new Error(
        `Missing class_level_progression levels for ${classId}: ${rows.map((row) => row.level).join(", ")}`,
      );
    }
    const byCadence = new Map<number, string[]>();
    for (const attribute of attributes) {
      const increases = rows.filter(
        (row, index) =>
          row[attribute] !== (index === 0 ? 0 : rows[index - 1][attribute]),
      );
      const cadence = increases[0]?.level;
      if (
        !cadence ||
        increases.length !== Math.floor(rules.max_level / cadence) ||
        increases.some(
          (row, index) =>
            row.level !== (index + 1) * cadence ||
            row[attribute] -
              (row.level === 1 ? 0 : rows[row.level - 2][attribute]) !==
              1,
        )
      ) {
        throw new Error(
          `Invalid class_level_progression cadence for ${classId}.${attribute}: levels ${increases.map((row) => row.level).join(", ")}`,
        );
      }
      const name = attribute[0].toUpperCase() + attribute.slice(1);
      const names = byCadence.get(cadence);
      if (names) names.push(name);
      else byCadence.set(cadence, [name]);
    }
    const cadences = [...byCadence.keys()].sort((a, b) => a - b);
    if (
      cadences.length !== 5 ||
      cadences.some((cadence, index) => cadence !== index + 2)
    ) {
      throw new Error(
        `Unsupported class_level_progression cadence for ${classId}: ${cadences.join(", ")}`,
      );
    }
    return {
      className: rows[0].class_name,
      gains: cadences.map((cadence) => byCadence.get(cadence)!.join(", ")),
    };
  });
  if (attributeGains.length === 0)
    throw new Error("Missing class_level_progression");

  return {
    redemptionToken,
    maxLevelReward,
    xpScrolls: XP_SCROLLS.map((scroll) => ({
      ...scroll,
      ...scrollLinks[scroll.id],
    })),
    veteranMaster: veteranMaster ?? null,
    discoveryCities,
    examples: levelingExamples(db).filter(
      (row) => row.level > 0 && row.level < rules.max_level,
    ),
    maxLevel: rules.max_level,
    maxVeteranPoints: rules.max_veteran_points,
    attributeGains,
    achievements: [
      ...getAchievementsLinkingTo("/mechanics/experience"),
      ...getAchievementsLinkingTo("/mechanics/experience#veteran-points"),
    ],
  };
};
