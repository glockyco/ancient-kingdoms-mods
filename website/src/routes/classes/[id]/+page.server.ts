import { query } from "#lib/db.server.ts";
import { learningRanksFor } from "#lib/skills/learning.server.ts";
import {
  SKILL_DETAIL_COLUMNS,
  SKILL_DETAIL_JOINS,
  skillDetailFromRow,
} from "#lib/skills/skillDetail.ts";
import {
  scalingColumns,
  computeScalingValue,
} from "#lib/skills/skill-scaling.ts";
import {
  getClassById,
  getClassSkills,
  getClassItemsWithSources,
  getClassQuests,
  getClassVisualAsset,
} from "#lib/queries/classes.server.ts";
import { CLASS_GUIDES } from "#lib/data/classes/guide.ts";
import type { ClassName } from "#lib/utils/classes.ts";
import { error } from "@sveltejs/kit";
import { validateClassName } from "#lib/utils/validateClassName.ts";
import { classDescription } from "#lib/server/meta-description.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export const load: PageServerLoad = async ({ params }) => {
  const className = validateClassName(params.id);
  const classData = getClassById(className);

  if (!classData) {
    throw error(404, `Class not found: ${className}`);
  }

  const rawItems = await getClassItemsWithSources(classData.id);

  // Precompute parsed stat key arrays at build time (avoids JSON.parse on client)
  const itemStatKeys: Record<string, string[]> = {};
  for (const item of rawItems) {
    itemStatKeys[item.id] = JSON.parse(item.stat_keys) as string[];
  }

  // Strip stat_keys from items before sending to client
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const items = rawItems.map(({ stat_keys: _, ...item }) => item);

  const skills = getClassSkills(classData.id);

  // Generate meta description
  const description = classDescription({
    name: classData.name,
    description: classData.description,
    primary_role: classData.primary_role,
    secondary_role: classData.secondary_role ?? null,
    resource_type: classData.resource_type,
  });

  return {
    class: classData,
    guide: CLASS_GUIDES[className as ClassName],
    skills,
    progression:
      classData.id === "rogue"
        ? query<Record<string, unknown>>(
            `SELECT ${SKILL_DETAIL_COLUMNS} FROM skills s ${SKILL_DETAIL_JOINS} WHERE s.max_level>0 AND s.id IN (SELECT value FROM json_each(?)) ORDER BY s.name`,
            [JSON.stringify(skills.map((s) => s.id))],
          ).map((row) => {
            const skill = skillDetailFromRow(row);
            const columns = scalingColumns(skill);
            const ranks = learningRanksFor(row, skill);
            return {
              id: skill.id,
              learned: skill.learn_default,
              ranks,
              changes: columns.map((column) => ({
                label: column.label,
                values: Array.from({ length: skill.max_level }, (_, i) =>
                  computeScalingValue(column, i + 1),
                ),
              })),
            };
          })
        : [],
    items,
    itemStatKeys,
    quests: getClassQuests(classData.id),
    classIcon: getClassVisualAsset(classData.id),
    description,
  };
};
