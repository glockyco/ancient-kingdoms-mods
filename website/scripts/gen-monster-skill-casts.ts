/**
 * Writes every monster skill, resolved at the monster's runtime rank, for Pocket
 * Compendium's Bestiary tests.
 *
 * Each cast carries the monster's exported combat stats, the skill's delivery data
 * and the fields that Pocket Compendium's `SkillEffectInput` reads. Each cast is
 * written on its own line, so a diff reads as one line per skill.
 *
 * Output: `tests/PocketCompendium.Tests/Fixtures/monster-skill-casts.json`
 *
 * Run: `pnpm --filter website gen:monster-skill-casts` (needs website/data/compendium.db).
 * The lefthook pre-commit drift guard re-runs this and fails on any diff.
 */
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { query } from "#lib/db.server.ts";
import type { Skill } from "#lib/utils/formatSkillEffect.ts";
import { skillEffectInputs } from "#lib/skills/skillEffects.server.ts";

/** The fields of the mod's `SkillEffectInput`, without the duration's rank step, which is resolved here. */
const INPUT_FIELDS = [
  "id",
  "skill_type",
  "damage_type",
  "damage_over_time_type",
  "damage_shield_type",
  "area_projectile",
  "damage",
  "damage_percent",
  "monster_damage_terms",
  "lifetap_percent",
  "knockback_chance",
  "knockback_distance",
  "stun_chance",
  "stun_time",
  "fear_chance",
  "fear_time",
  "is_manaburn_skill",
  "break_armor_prob",
  "heals_health",
  "heals_mana",
  "is_balance_health",
  "health_max_bonus",
  "health_max_percent_bonus",
  "mana_max_bonus",
  "mana_max_percent_bonus",
  "energy_max_bonus",
  "defense_bonus",
  "ward_bonus",
  "magic_resist_bonus",
  "poison_resist_bonus",
  "fire_resist_bonus",
  "cold_resist_bonus",
  "disease_resist_bonus",
  "damage_bonus",
  "damage_percent_bonus",
  "magic_damage_bonus",
  "magic_damage_percent_bonus",
  "haste_bonus",
  "spell_haste_bonus",
  "speed_bonus",
  "critical_chance_bonus",
  "critical_resist_bonus",
  "accuracy_bonus",
  "block_chance_bonus",
  "fear_resist_chance_bonus",
  "damage_shield",
  "heal_on_hit_percent",
  "healing_per_second_bonus",
  "health_percent_per_second_bonus",
  "mana_per_second_bonus",
  "mana_percent_per_second_bonus",
  "energy_per_second_bonus",
  "energy_percent_per_second_bonus",
  "strength_bonus",
  "intelligence_bonus",
  "dexterity_bonus",
  "constitution_bonus",
  "wisdom_bonus",
  "charisma_bonus",
  "duration_base",
  "is_permanent",
  "is_cleanse",
  "is_dispel",
  "is_blindness",
  "is_enrage",
  "summoned_monster_id",
  "summoned_monster_name",
  "summoned_monster_level",
  "summon_count_per_cast",
  "max_active_summons",
  "pet_name",
  "affects_random_target",
  "area_object_size",
  "area_objects_to_spawn",
  "is_poison_debuff",
  "is_fire_debuff",
  "is_cold_debuff",
  "is_disease_debuff",
  "is_melee_debuff",
  "is_magic_debuff",
  "prob_ignore_cleanse",
] as const satisfies readonly (keyof Skill)[];

/** Numeric fields whose 0 the mod reads differently from an absent value. */
const MEANINGFUL_ZEROS: Partial<Record<string, true>> = {
  summon_count_per_cast: true,
  summoned_monster_level: true,
  max_active_summons: true,
};

/** The input fields that differ from the mod's defaults. */
function castInput(input: Skill): Partial<Skill> {
  return Object.fromEntries(
    INPUT_FIELDS.map((field) => [field, input[field]] as const).filter(
      ([field, value]) =>
        value !== null &&
        value !== undefined &&
        value !== false &&
        value !== "" &&
        !(value === 0 && !MEANINGFUL_ZEROS[field]) &&
        !(Array.isArray(value) && value.length === 0),
    ),
  );
}

interface MonsterSkillRow {
  monster_id: string;
  damage: number;
  magic_damage: number;
  skill_id: string;
  skill_index: number;
  runtime_level: number;
  cast_time: string;
  cooldown: string;
  cast_range: string;
  is_aura: number;
  area_object_delay_damage: number;
}

function atRank(json: string, rank: number): number {
  const curve = JSON.parse(json) as {
    base_value: number;
    bonus_per_level: number;
  };
  return curve.base_value + curve.bonus_per_level * (rank - 1);
}

const rows = query<MonsterSkillRow>(`SELECT
  v.monster_id, c.damage, c.magic_damage,
  ms.skill_id, ms.skill_index, ms.runtime_level,
  s.cast_time, s.cooldown, s.cast_range, s.is_aura, s.area_object_delay_damage
  FROM monster_variant_skills ms
  JOIN monster_variants v ON v.id = ms.variant_id
  JOIN (
    SELECT variant_id, damage, magic_damage, MIN(level) FROM monster_creatures GROUP BY variant_id
  ) c ON c.variant_id = v.id
  JOIN skills s ON s.id = ms.skill_id
  GROUP BY v.monster_id, ms.skill_id, ms.skill_index, c.damage, c.magic_damage
  ORDER BY ms.skill_id, v.monster_id, ms.skill_index, c.damage, c.magic_damage`);
const inputs = skillEffectInputs(
  rows.map((row) => ({ id: row.skill_id, runtimeLevel: row.runtime_level })),
);
const casts = rows.map((row, index) => ({
  skill_id: row.skill_id,
  monster_id: row.monster_id,
  monster: { damage: row.damage, magicDamage: row.magic_damage },
  delivery: {
    skill_index: row.skill_index,
    cast_time: atRank(row.cast_time, row.runtime_level),
    cooldown: atRank(row.cooldown, row.runtime_level),
    cast_range: atRank(row.cast_range, row.runtime_level),
    is_aura: row.is_aura !== 0,
    area_object_delay_damage: row.area_object_delay_damage,
  },
  input: castInput(inputs[index]),
}));

const outPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../tests/PocketCompendium.Tests/Fixtures/monster-skill-casts.json",
);
writeFileSync(
  outPath,
  `[\n${casts.map((cast) => "  " + JSON.stringify(cast)).join(",\n")}\n]\n`,
  "utf8",
);
console.log(`Wrote ${casts.length} monster skill casts to ${outPath}`);
