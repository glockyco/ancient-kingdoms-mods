import { skillLearningAtRank } from "#lib/acquisition/conditions.ts";
import type { SkillDetailView } from "#lib/types/skills.ts";
export function learningRanksFor(
  skillRaw: Record<string, unknown>,
  skill: SkillDetailView,
) {
  const learningCurve = (field: "level_requirement" | "skill_point_cost") => {
    const raw = skillRaw[field];
    if (typeof raw !== "string")
      throw new Error(`Missing ${field} for ${skill.id}`);
    const value = JSON.parse(raw) as {
      base_value: number;
      bonus_per_level: number;
    };
    if (
      !Number.isFinite(value.base_value) ||
      !Number.isFinite(value.bonus_per_level)
    ) {
      throw new Error(`Invalid ${field} for ${skill.id}`);
    }
    return value;
  };
  const learningDefinition = {
    maxRank: skill.max_level,
    levelRequirement: learningCurve("level_requirement"),
    skillPointCost: learningCurve("skill_point_cost"),
  };
  const firstLearningRank = skill.learn_default ? 2 : 1;
  return skill.player_classes.length
    ? Array.from(
        { length: Math.max(0, skill.max_level - firstLearningRank + 1) },
        (_, index) => {
          const rank = firstLearningRank + index;
          return { rank, ...skillLearningAtRank(learningDefinition, rank) };
        },
      )
    : [];
}
