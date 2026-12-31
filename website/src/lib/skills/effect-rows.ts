import type {
  LinearValue,
  SkillDetailView,
  SkillStatField,
} from "#lib/types/skills.ts";
import { formatPercent } from "#lib/utils/format.ts";
import { maxRankDuration } from "#lib/utils/formatSkillEffect.ts";
import { statField, statFieldName } from "#lib/stats.ts";
import { paladinValues } from "./paladin-rules.ts";
import {
  formatDuration,
  formatLinear,
  formatLinearPercent,
  hasLinearValue,
} from "./skill-format.ts";
import type { SkillFacts } from "./skill-facts.ts";
import { healthTickName } from "./skill-scaling.ts";

export interface EffectRow {
  label: string;
  value: string;
}

export interface EffectRows {
  /** Damage type and duration, which stand beside the cast time and the range. */
  basics: EffectRow[];
  damage: EffectRow[];
  healing: EffectRow[];
  crowdControl: EffectRow[];
  buff: EffectRow[];
}

type BuffFormat = "number" | "percent";

const BUFF_FORMATS: Readonly<Record<SkillStatField, BuffFormat>> = {
  health_max_bonus: "number",
  health_max_percent_bonus: "percent",
  mana_max_bonus: "number",
  mana_max_percent_bonus: "percent",
  energy_max_bonus: "number",
  speed_bonus: "number",
  damage_bonus: "number",
  damage_percent_bonus: "percent",
  magic_damage_bonus: "number",
  magic_damage_percent_bonus: "percent",
  defense_bonus: "number",
  ward_bonus: "number",
  magic_resist_bonus: "number",
  poison_resist_bonus: "number",
  fire_resist_bonus: "number",
  cold_resist_bonus: "number",
  disease_resist_bonus: "number",
  haste_bonus: "percent",
  spell_haste_bonus: "percent",
  critical_chance_bonus: "percent",
  critical_resist_bonus: "percent",
  accuracy_bonus: "percent",
  block_chance_bonus: "percent",
  fear_resist_chance_bonus: "percent",
  cooldown_reduction_percent: "percent",
  damage_shield: "number",
  heal_on_hit_percent: "percent",
  healing_per_second_bonus: "number",
  health_percent_per_second_bonus: "percent",
  mana_per_second_bonus: "number",
  mana_percent_per_second_bonus: "percent",
  energy_per_second_bonus: "number",
  energy_percent_per_second_bonus: "percent",
  strength_bonus: "number",
  intelligence_bonus: "number",
  dexterity_bonus: "number",
  constitution_bonus: "number",
  wisdom_bonus: "number",
  charisma_bonus: "number",
};

/** Every stat a skill can change with its format, in the order a reader sees them. */
export const BUFF_FIELDS = Object.entries(BUFF_FORMATS) as [
  SkillStatField,
  BuffFormat,
][];

/** Fields that a mercenary raises by its own ranks, so the skill's value is only the first. */
const MERCENARY_RANK_FIELDS = new Set<SkillStatField>([
  "damage_percent_bonus",
  "magic_damage_percent_bonus",
  "haste_bonus",
  "accuracy_bonus",
]);

// Source: server-scripts/AreaBuffSkill.cs:TryApplyBuff; TargetBuffSkill.cs:TryApplyBuff — cleanse, teleport, bind, mercenary-calling and cooldown-reduction spells apply no buff, so their duration is never used.
function hasTimedEffect(skill: SkillDetailView): boolean {
  return (
    !skill.is_cleanse &&
    !skill.is_teleport &&
    !skill.is_bind_spell &&
    !skill.is_call_heroes &&
    !hasLinearValue(skill.cooldown_reduction_percent) &&
    !skill.is_necromancer_reaper_form &&
    !skill.paladin_aura_kind &&
    !skill.is_toggle_stance &&
    (skill.duration_base > 0 || skill.duration_per_level > 0)
  );
}

/** What a skill does, as labelled values. */
export function skillEffectRows(
  skill: SkillDetailView,
  { hasDamage }: Pick<SkillFacts, "hasDamage">,
): EffectRows {
  const kept = (rows: (EffectRow | false | null | undefined | "")[]) =>
    rows.filter((row): row is EffectRow => !!row);
  const number = (label: string, value: LinearValue | null, unit = "") =>
    value && { label, value: formatLinear(value, unit) };
  const percent = (label: string, value: LinearValue | null) =>
    value && { label, value: formatLinearPercent(value) };
  const type = (label: string, value: string | null) =>
    value && value !== "Unknown" && { label, value };
  const chance = (label: string, value: number) =>
    value > 0 && { label, value: formatPercent(value, { decimals: 1 }) };
  const paladin = paladinValues(skill).map(({ label, value, unit }) => ({
    label,
    value: formatLinear(value, unit),
  }));

  return {
    basics: kept([
      hasDamage && type("Damage Type", skill.damage_type),
      hasTimedEffect(skill) && {
        label: "Duration",
        value: `${formatDuration(skill.duration_base, skill.duration_per_level)}${maxRankDuration(skill)}`,
      },
    ]),
    damage: kept([
      number("Skill Damage", skill.damage),
      skill.number_projectiles > 1 && {
        label: "Projectiles",
        value: String(skill.number_projectiles),
      },
      percent("Damage %", skill.damage_percent),
      type("Damage-over-Time Type", skill.damage_over_time_type),
      type("Damage Shield Type", skill.damage_shield_type),
      chance("Extra Damage vs. Undead", skill.paladin_undead_damage_bonus),
      ...paladin,
      hasLinearValue(skill.lifetap_percent) &&
        percent("Lifetap", skill.lifetap_percent),
      number("Threat", skill.aggro),
      chance("Break Armor", skill.break_armor_prob),
    ]),
    healing: kept([
      number("Heals Hit Points", skill.heals_health),
      number("Heals Mana", skill.heals_mana),
      (skill.can_heal_self || skill.can_heal_others) && {
        label: "Target",
        value: !skill.can_heal_others
          ? "Self Only"
          : skill.can_heal_self
            ? "Self & Others"
            : "Others Only",
      },
    ]),
    crowdControl: kept([
      ...(hasLinearValue(skill.stun_chance)
        ? [
            percent("Stun Chance", skill.stun_chance),
            hasLinearValue(skill.stun_time) &&
              number("Stun Duration", skill.stun_time, "s"),
          ]
        : []),
      ...(hasLinearValue(skill.fear_chance)
        ? [
            percent("Fear Chance", skill.fear_chance),
            hasLinearValue(skill.fear_time) &&
              number("Fear Duration", skill.fear_time, "s"),
          ]
        : []),
      hasLinearValue(skill.knockback_chance) &&
        percent("Knockback Chance", skill.knockback_chance),
    ]),
    buff: kept([
      ...paladin,
      ...BUFF_FIELDS.map(([key, format]) => buffRow(skill, key, format)),
    ]),
  };
}

function buffRow(
  skill: SkillDetailView,
  key: SkillStatField,
  format: BuffFormat,
): EffectRow | null {
  const value = skill[key];
  if (!value) return null;
  const write = format === "percent" ? formatLinearPercent : formatLinear;
  if (
    key === "healing_per_second_bonus" ||
    key === "health_percent_per_second_bonus"
  ) {
    // The label says whether the value heals or hurts, so the number has no sign.
    return {
      label: healthTickName(skill, key),
      value: write({
        base_value: Math.abs(value.base_value),
        bonus_per_level: Math.abs(value.bonus_per_level),
      }),
    };
  }
  const firstRankOnly =
    (skill.mercenary_rank_bonuses && MERCENARY_RANK_FIELDS.has(key)) ||
    (skill.mercenary_spell_haste_rank_bonuses && key === "spell_haste_bonus");
  const cap =
    key === "fear_resist_chance_bonus" && skill.fear_resist_chance_bonus_cap > 0
      ? ` (max ${formatPercent(skill.fear_resist_chance_bonus_cap, { decimals: 1 })})`
      : "";
  return {
    label: statFieldName(statField("skill", key)),
    value: `${write(value)}${firstRankOnly ? " at rank 1" : ""}${cap}`,
  };
}
