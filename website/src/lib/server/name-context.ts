import type Database from "better-sqlite3";

type Kind = "quest" | "skill";

// The published DB is immutable. Compute context once per connection for the
// detail loaders, numbered lists and search. Stable IDs remain the link targets.
const cache = new WeakMap<
  Database.Database,
  Partial<Record<Kind, Map<string, string>>>
>();

export function nameContexts(
  db: Database.Database,
  kind: Kind,
): ReadonlyMap<string, string> {
  const byKind = cache.get(db) ?? {};
  const cached = byKind[kind];
  if (cached) return cached;
  const result = new Map<string, string>();
  if (kind === "quest") {
    const variants = db
      .prepare(
        `SELECT r.quest_id, group_concat(c.name, '/' ORDER BY r.ordinal) AS classes
 FROM quest_class_requirements r JOIN classes c ON c.id=r.class_id
 WHERE r.quest_id IN (SELECT id FROM quests WHERE name IN
 (SELECT name FROM quests GROUP BY name HAVING count(*)>1))
 GROUP BY r.quest_id`,
      )
      .all() as { quest_id: string; classes: string }[];
    for (const variant of variants)
      result.set(variant.quest_id, variant.classes);
  } else {
    // The caster may itself be summoned by a mercenary. is_mercenary_skill
    // is a gameplay flag and cannot establish who owns a localized skill.
    const owners = db
      .prepare(
        `SELECT DISTINCT link.skill_id, p.name, m.name AS summoner
 FROM pet_skills link JOIN pets p ON p.id=link.pet_id
 LEFT JOIN skills summon ON p.id IN (summon.archer_pet_id,summon.reaper_pet_id)
 LEFT JOIN pet_skills source ON source.skill_id=summon.id
 LEFT JOIN pets m ON m.id=source.pet_id AND m.is_mercenary=1
 WHERE m.id IS NOT NULL OR link.skill_id IN (
 SELECT id FROM skills WHERE name IN (SELECT name FROM skills GROUP BY name HAVING count(*)>1))`,
      )
      .all() as { skill_id: string; name: string; summoner: string | null }[];
    const grouped = new Map<string, Set<string>>();
    for (const owner of owners) {
      const labels = grouped.get(owner.skill_id) ?? new Set<string>();
      labels.add(owner.summoner ? "Mercenary's " + owner.name : owner.name);
      grouped.set(owner.skill_id, labels);
    }
    for (const [id, labels] of grouped) {
      if (labels.size === 1) result.set(id, [...labels][0]);
    }
  }
  byKind[kind] = result;
  cache.set(db, byKind);
  return result;
}
