import { WILD_STRIKE_SHARE_PER_RANK } from "#lib/calculation/attribute-rules.ts";
import { ceilToInt, addF32, multiplyF32 } from "#lib/calculation/unity-math.ts";
import { paladinValues } from "./paladin-rules.ts";
import { songRanks, songRankValue } from "./song.ts";
import type {
  LinearSkillField,
  LinearValue,
  SkillDetailView,
  SkillStatField,
} from "#lib/types/skills.ts";
import { formatNumber, formatPercent, formatRange } from "#lib/utils/format.ts";
import type { StatField } from "#lib/generated/stat-vocabulary.ts";
import { statField, statFieldName, formatStatField } from "#lib/stats.ts";

// Level scaling table: columns for fields with non-zero bonus_per_level
export interface ScalingColumn {
  label: string;
  field: LinearValue;
  /** Added at the highest rank only. */
  maxRankBonus?: { rank: number; value: number };
  energyReduction?: number;
  songPoints?: number[];
  isPercent: boolean;
  suffix: string;
  signed?: boolean;
  stat?: StatField;
}

/** Every stat a skill can change, in the order of the rank table's columns. */
const STAT_COLUMNS: Readonly<Record<SkillStatField, true>> = {
  health_max_bonus: true,
  health_max_percent_bonus: true,
  mana_max_bonus: true,
  mana_max_percent_bonus: true,
  energy_max_bonus: true,
  defense_bonus: true,
  ward_bonus: true,
  magic_resist_bonus: true,
  damage_bonus: true,
  damage_percent_bonus: true,
  magic_damage_bonus: true,
  magic_damage_percent_bonus: true,
  haste_bonus: true,
  spell_haste_bonus: true,
  speed_bonus: true,
  critical_chance_bonus: true,
  critical_resist_bonus: true,
  accuracy_bonus: true,
  block_chance_bonus: true,
  fear_resist_chance_bonus: true,
  damage_shield: true,
  cooldown_reduction_percent: true,
  heal_on_hit_percent: true,
  healing_per_second_bonus: true,
  health_percent_per_second_bonus: true,
  mana_per_second_bonus: true,
  mana_percent_per_second_bonus: true,
  energy_per_second_bonus: true,
  energy_percent_per_second_bonus: true,
  strength_bonus: true,
  intelligence_bonus: true,
  dexterity_bonus: true,
  constitution_bonus: true,
  wisdom_bonus: true,
  charisma_bonus: true,
  poison_resist_bonus: true,
  fire_resist_bonus: true,
  cold_resist_bonus: true,
  disease_resist_bonus: true,
};

const SCALING_FIELDS: Array<{
  key: LinearSkillField;
  label: string;
  isPercent: boolean;
  suffix: string;
  stat?: StatField;
}> = [
  {
    key: "health_cost_percent",
    label: "Hit Points Cost (% of Maximum)",
    isPercent: true,
    suffix: "",
  },
  {
    key: "mana_restored_percent",
    label: "Mana Restored (% of Maximum)",
    isPercent: true,
    suffix: "",
  },
  {
    key: "healing_percent",
    label: "Healing Percentage",
    isPercent: true,
    suffix: "",
  },
  {
    key: "lifetap_healing_percent_bonus",
    label: "Lifetap Healing Bonus",
    isPercent: true,
    suffix: "",
  },
  {
    key: "damage_over_time_execute_bonus",
    label: "Damage-over-Time Execute Bonus",
    isPercent: true,
    suffix: "",
  },
  { key: "damage", label: "Skill Damage", isPercent: false, suffix: "" },
  {
    key: "damage_percent",
    label: "Damage %",
    isPercent: true,
    suffix: "",
  },
  { key: "mana_cost", label: "Mana Cost", isPercent: false, suffix: "" },
  {
    key: "energy_cost",
    label: "Rage Cost",
    isPercent: false,
    suffix: "",
  },
  { key: "cast_time", label: "Cast Time", isPercent: false, suffix: "s" },
  { key: "cooldown", label: "Cooldown", isPercent: false, suffix: "s" },
  { key: "cast_range", label: "Range", isPercent: false, suffix: "" },
  {
    key: "heals_health",
    label: "Heals Hit Points",
    isPercent: false,
    suffix: "",
  },
  {
    key: "heals_mana",
    label: "Heals Mana",
    isPercent: false,
    suffix: "",
  },
  { key: "aggro", label: "Threat", isPercent: false, suffix: "" },
  {
    key: "lifetap_percent",
    label: "Lifetap",
    isPercent: true,
    suffix: "",
  },
  {
    key: "stun_chance",
    label: "Stun Chance",
    isPercent: true,
    suffix: "",
  },
  {
    key: "stun_time",
    label: "Stun Duration",
    isPercent: false,
    suffix: "s",
  },
  {
    key: "fear_chance",
    label: "Fear Chance",
    isPercent: true,
    suffix: "",
  },
  {
    key: "fear_time",
    label: "Fear Duration",
    isPercent: false,
    suffix: "s",
  },
  {
    key: "knockback_chance",
    label: "Knockback Chance",
    isPercent: true,
    suffix: "",
  },
  ...(Object.keys(STAT_COLUMNS) as SkillStatField[]).map((key) => {
    const stat = statField("skill", key);
    return {
      key,
      label: statFieldName(stat),
      stat,
      isPercent: false,
      suffix: "",
    };
  }),
];

/**
 * The name of a skill's Hit Points per-second field. A negative value is damage of the
 * debuff's type on a debuff and a drain on the caster otherwise.
 */
export function healthTickName(
  skill: SkillDetailView,
  key: "healing_per_second_bonus" | "health_percent_per_second_bonus",
): string {
  const field = statField("skill", key);
  if ((skill[key]?.base_value ?? 0) >= 0) return statFieldName(field);
  return statFieldName(
    field,
    "character",
    skill.skill_type === "target_debuff" || skill.skill_type === "area_debuff"
      ? {
          damageType:
            skill.damage_over_time_type !== "Unknown"
              ? (skill.damage_over_time_type ?? undefined)
              : undefined,
        }
      : { drain: true },
  );
}

export function scalingColumns(
  skill: SkillDetailView,
  scrollOnly = false,
): ScalingColumn[] {
  const cols: ScalingColumn[] = [];

  // Duration has its own format (not a LinearValue)
  if (
    !skill.is_necromancer_reaper_form &&
    !skill.is_toggle_stance &&
    skill.duration_per_level > 0
  ) {
    cols.push({
      label: "Duration",
      field: {
        base_value: skill.duration_base,
        bonus_per_level: skill.duration_per_level,
      },
      maxRankBonus: skill.max_rank_duration_bonus
        ? { rank: skill.max_level, value: skill.max_rank_duration_bonus }
        : undefined,
      isPercent: false,
      suffix: "s",
    });
  }

  // Source: server-scripts/DamageSkill.cs:GetWildStrikeDamageBonus — the empowered auto attack deals 20% more damage per buff rank, a constant in code rather than a skill field.
  if (skill.id === "wild_strike") {
    cols.push({
      label: "Auto Attack Damage Bonus",
      field: {
        base_value: WILD_STRIKE_SHARE_PER_RANK,
        bonus_per_level: WILD_STRIKE_SHARE_PER_RANK,
      },
      isPercent: true,
      suffix: "",
      signed: true,
    });
  }

  for (const { label, value, unit } of paladinValues(skill)) {
    if (value.bonus_per_level === 0) continue;
    cols.push({ label, field: value, isPercent: false, suffix: unit });
  }

  for (const def of SCALING_FIELDS) {
    // Source: server-scripts/ScrollItem.cs:UseAfterCast; server-scripts/PlayerInventory.cs:StartScrollCast — scrolls apply directly, without skill costs or timers.
    if (
      scrollOnly &&
      ["mana_cost", "energy_cost", "cast_time", "cooldown"].includes(def.key)
    )
      continue;
    const sharedConversion =
      skill.is_necromancer_blood_pact &&
      skill.health_cost_percent?.base_value ===
        skill.mana_restored_percent?.base_value &&
      skill.health_cost_percent?.bonus_per_level ===
        skill.mana_restored_percent?.bonus_per_level;
    if (sharedConversion && def.key === "mana_restored_percent") continue;
    const val = skill[def.key];
    const points = songRanks(skill, def.key);
    if (
      val &&
      (val.bonus_per_level !== 0 || (points && val.base_value !== 0))
    ) {
      const damageTick =
        (def.key === "healing_per_second_bonus" ||
          def.key === "health_percent_per_second_bonus") &&
        val.base_value < 0
          ? def.key
          : null;
      const field = damageTick
        ? { base_value: -val.base_value, bonus_per_level: -val.bonus_per_level }
        : val;
      const label = damageTick
        ? healthTickName(skill, damageTick)
        : sharedConversion && def.key === "health_cost_percent"
          ? "Conversion (% of Maximum Hit Points and Mana)"
          : def.label;

      cols.push({
        label,
        field,
        songPoints: points,
        energyReduction:
          def.key === "energy_cost" ? skill.energy_cost_reduction : undefined,
        isPercent: damageTick
          ? damageTick === "health_percent_per_second_bonus"
          : def.isPercent,
        suffix: def.suffix,
        stat: damageTick ? undefined : def.stat,
      });
    }
  }

  return cols;
}

// Source: server-scripts/ScriptableSkill.cs:GetEnergyCost — apply cost reduction once per cast after rank scaling.
export function rageCost(raw: number, reduction = 0) {
  return reduction > 0
    ? ceilToInt(multiplyF32(raw, addF32(1, -reduction)))
    : raw;
}
export function rageCostLabel(
  field: LinearValue,
  reduction: number,
  max: number,
) {
  const first = rageCost(field.base_value, reduction);
  const last = rageCost(
    field.base_value + field.bonus_per_level * (max - 1),
    reduction,
  );
  return first === last
    ? formatNumber(first)
    : `${formatRange(first, last)} by rank`;
}
export function computeScalingValue(col: ScalingColumn, level: number): string {
  const linear =
    col.field.base_value +
    col.field.bonus_per_level * (level - 1) +
    (col.maxRankBonus?.rank === level ? col.maxRankBonus.value : 0);
  const raw = col.songPoints
    ? songRankValue(col.field.base_value, col.songPoints, level)
    : rageCost(linear, col.energyReduction);
  if (col.stat) return formatStatField(col.stat, raw, { signed: true });
  if (col.isPercent) {
    const percent = formatPercent(raw, { decimals: 2, preserveNonzero: true });
    return col.signed && raw > 0 ? `+${percent}` : percent;
  }
  return `${formatNumber(col.suffix === "s" ? Math.max(0, raw) : raw)}${col.suffix}`;
}

export function showLevelScaling(
  skill: SkillDetailView,
  columns: ScalingColumn[],
  hasScrollMasteryScaling: boolean,
): boolean {
  return skill.max_level > 1 && (columns.length > 0 || hasScrollMasteryScaling);
}
