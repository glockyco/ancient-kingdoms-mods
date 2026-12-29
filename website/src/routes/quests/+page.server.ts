import type { Stored } from "#lib/types/stored.ts";
import { nameContexts } from "#lib/server/name-context.ts";
import { withLocations } from "#lib/server/list-locations.ts";
import { getDb } from "#lib/db.server.ts";
import { createListPagination } from "#lib/server/list-pagination.ts";
import type { PageServerLoad } from "./$types";
import type { QuestsPageData, QuestListView } from "#lib/types/quests.ts";
import { loadAcquisition } from "#lib/server/acquisition.ts";
import { projectQuestSeasons } from "#lib/acquisition/projections.ts";
import { getEntityImagePaths } from "#lib/server/entity-image-paths.ts";

export const prerender = true;

const loadData = async (): Promise<
  QuestsPageData & { giverImagePaths: Record<string, string | null> }
> => {
  const db = getDb();
  const memberships = db
    .prepare(
      `
    SELECT DISTINCT m.quest_id, n.id, n.name,z.name as zone FROM npc_quest_memberships m
    JOIN npcs n ON n.id = m.npc_id LEFT JOIN npc_spawns s ON s.id=m.npc_spawn_id LEFT JOIN zones z ON z.id=s.zone_id WHERE m.role = 'offer' ORDER BY n.name, n.id
  `,
    )
    .all() as Array<{
    quest_id: string;
    id: string;
    name: string;
    zone: string | null;
  }>;
  const classes = db
    .prepare(
      `
    SELECT r.quest_id, c.name FROM quest_class_requirements r
    JOIN classes c ON c.id = r.class_id ORDER BY r.quest_id, r.ordinal
  `,
    )
    .all() as Array<{ quest_id: string; name: string }>;
  const rows = db
    .prepare(
      `
    SELECT id, name, COALESCE(display_type, quest_type) AS display_type,
      level_required, level_recommended, veteran_level_recommended,
      is_main_quest, is_epic_quest, is_adventurer_quest, is_repeatable
    FROM quests ORDER BY name, id
  `,
    )
    .all() as Array<
    Omit<
      Stored<QuestListView>,
      | "class_requirements"
      | "seasons"
      | "offerZones"
      | "quest_giver_id"
      | "quest_giver_name"
      | "quest_giver_count"
    >
  >;
  const model = await loadAcquisition(db, {
    kind: "requirements",
    entities: rows.map((row) => ({ kind: "quest", id: row.id })),
  });
  const contexts = nameContexts(db, "quest");
  const quests: QuestListView[] = rows.map((q) => ({
    ...q,
    name: contexts.has(q.id)
      ? q.name + " (" + contexts.get(q.id) + ")"
      : q.name,
    seasons: projectQuestSeasons(model, q.id),
    is_main_quest: Boolean(q.is_main_quest),
    is_epic_quest: Boolean(q.is_epic_quest),
    is_adventurer_quest: Boolean(q.is_adventurer_quest),
    is_repeatable: Boolean(q.is_repeatable),
    class_requirements: classes
      .filter((row) => row.quest_id === q.id)
      .map((row) => row.name),
    offerZones: [
      ...new Set(
        memberships.flatMap((row) =>
          row.quest_id === q.id && row.zone ? [row.zone] : [],
        ),
      ),
    ].sort(),
    quest_giver_id:
      memberships.find((row) => row.quest_id === q.id)?.id ?? null,
    quest_giver_name:
      memberships.find((row) => row.quest_id === q.id)?.name ?? null,
    quest_giver_count: new Set(
      memberships.filter((row) => row.quest_id === q.id).map((row) => row.id),
    ).size,
  }));
  return {
    quests: withLocations(db, "quest", quests),
    giverImagePaths: getEntityImagePaths(
      db,
      "npc",
      quests.flatMap((quest) =>
        quest.quest_giver_id ? [quest.quest_giver_id] : [],
      ),
    ),
  };
};

export const _pagination = createListPagination(
  "/quests",
  20,
  loadData,
  (data) => data.quests.length,
);
export const load = _pagination.load satisfies PageServerLoad;
