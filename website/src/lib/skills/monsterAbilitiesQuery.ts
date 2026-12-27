import { SKILL_LIST_COLUMNS, SKILL_LIST_JOINS } from "./skillsListQuery";

/**
 * A monster's ability table, ordered as the game lists it.
 *
 * Composed from the shared list columns, plus the slot index the game casts
 * from, the rank MonsterSkills assigns, the number of spawns that have
 * a skill if some don't, and the cast time and cooldown shown
 * in the ability table.
 */
export const MONSTER_ABILITIES_QUERY = `SELECT
    ms.skill_index,
    ms.runtime_level,
    CASE WHEN ms.spawn_count < (
      SELECT COUNT(*) FROM monster_spawns spawn WHERE spawn.monster_id = ms.monster_id
    ) THEN ms.spawn_count END AS spawn_count,
    s.cooldown,
    s.cast_time,
    ${SKILL_LIST_COLUMNS}
    FROM monster_skills ms
    JOIN skills s ON s.id = ms.skill_id
    ${SKILL_LIST_JOINS}
    WHERE ms.monster_id = ?
    ORDER BY ms.skill_index, spawn_count DESC, s.name`;
