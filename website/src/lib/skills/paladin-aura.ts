import {
  atRank,
  describeInput,
  describeRankScaling,
  rankWorkingLines,
} from "#lib/calculation/format.ts";
import { WISDOM } from "#lib/calculation/inputs.ts";
import { iround, multiplyF32 } from "#lib/calculation/unity-math.ts";
import type { Calculation } from "#lib/types/calculation.ts";
import type { PaladinAuraKind, SkillDetailView } from "#lib/types/skills.ts";
import { formatNumber as number } from "#lib/utils/format.ts";
import { casterInputs } from "./damage-calculations";
import { casterRankInputs } from "./example-ranks";
import {
  AURA_BLOCK_CHANCE,
  AURA_LABELS,
  AURA_MERCY_HEALING,
  AURA_RESISTS,
  AURA_RETRIBUTION_FACTOR,
  MERCENARY_RETRIBUTION_WISDOM_SHARE,
  SANCTUARY_WISDOM_PER_POINT,
} from "./paladin-rules";

/** The value an aura gives before it is empowered. */
// Source: server-scripts/PaladinAuraSkill.cs:Power,WisdomBonus — the listed value plus Wisdom: all of it for a player's Retribution, 75% rounded for a mercenary's, 1 per 25 points for Sanctuary, and percentBonusPerWisdom for Devotion and Mercy.
export function auraPower(
  skill: Pick<
    SkillDetailView,
    | "paladin_aura_kind"
    | "paladin_aura_strength"
    | "paladin_aura_percent_per_wisdom"
    | "is_mercenary_skill"
  >,
  rank: number,
  wisdom: number,
): { listed: number; bonus: number; total: number } {
  const listed = atRank(skill.paladin_aura_strength!, rank);
  const bonus = auraWisdomBonus(skill, wisdom);
  return { listed, bonus, total: listed + bonus };
}

function auraWisdomBonus(
  skill: Pick<
    SkillDetailView,
    | "paladin_aura_kind"
    | "paladin_aura_percent_per_wisdom"
    | "is_mercenary_skill"
  >,
  wisdom: number,
): number {
  switch (skill.paladin_aura_kind) {
    case "Retribution":
      return skill.is_mercenary_skill
        ? iround(multiplyF32(wisdom, MERCENARY_RETRIBUTION_WISDOM_SHARE))
        : wisdom;
    case "Sanctuary":
      return Math.trunc(wisdom / SANCTUARY_WISDOM_PER_POINT);
    default:
      return multiplyF32(wisdom, skill.paladin_aura_percent_per_wisdom);
  }
}

/** What an aura gives its party at a rank and Wisdom, with the empowered value for a player's aura. */
export function auraCalculation(skill: SkillDetailView): Calculation {
  const kind = skill.paladin_aura_kind!;
  const mercenary = skill.is_mercenary_skill;
  const { label, unit } = AURA_LABELS[kind];
  const amount = (value: number) => `${number(value, { decimals: 3 })}${unit}`;
  const empowered = mercenary ? null : empoweredAura(kind);
  const inputs = casterInputs(
    [...casterRankInputs(skill.max_level, mercenary), WISDOM],
    mercenary,
  );
  const wisdomStep =
    kind === "Retribution"
      ? {
          expression: mercenary ? "75% of Wisdom" : "100% of Wisdom",
          ...(mercenary ? { rounding: "nearest" as const } : {}),
        }
      : kind === "Sanctuary"
        ? {
            expression: `Wisdom ÷ ${SANCTUARY_WISDOM_PER_POINT}`,
            rounding: "down" as const,
          }
        : {
            expression: `${amount(skill.paladin_aura_percent_per_wisdom)} per point of Wisdom`,
          };
  return {
    steps: [
      {
        name: "Listed Value",
        expression: describeRankScaling(
          skill.paladin_aura_strength!,
          skill.max_level,
          amount,
        ),
      },
      { name: "Wisdom Bonus", ...wisdomStep },
      { name: label, expression: "Listed Value + Wisdom Bonus" },
      ...(empowered
        ? [
            {
              name: `Empowered ${label}`,
              expression: `${label} ${empowered.operator} ${empowered.operator === "×" ? empowered.value : amount(empowered.value)}`,
            },
          ]
        : []),
    ],
    inputs,
    example(values) {
      const rank = values.rank ?? 1;
      const power = auraPower(skill, rank, values.wisdom);
      const strong = empowered?.apply(power.total);
      return {
        given: inputs.map((input) => describeInput(input, values[input.key])),
        result: `${amount(power.total)} ${label}${strong === undefined ? "" : `, or ${amount(strong)} while empowered`}`,
        working: [
          ...rankWorkingLines(
            "Listed Value",
            skill.paladin_aura_strength!,
            rank,
            amount,
          ),
          kind === "Retribution"
            ? `Wisdom Bonus: ${number(values.wisdom)} × ${mercenary ? "75%" : "100%"} = ${amount(power.bonus)}${mercenary ? ", rounded" : ""}`
            : kind === "Sanctuary"
              ? `Wisdom Bonus: ${number(values.wisdom)} ÷ ${SANCTUARY_WISDOM_PER_POINT} = ${amount(power.bonus)}, rounded down`
              : `Wisdom Bonus: ${number(values.wisdom)} × ${amount(skill.paladin_aura_percent_per_wisdom)} = ${amount(power.bonus)}`,
          `${label}: ${amount(power.listed)} + ${amount(power.bonus)} = ${amount(power.total)}`,
          ...(empowered && strong !== undefined
            ? [
                `Empowered ${label}: ${amount(power.total)} ${empowered.operator} ${empowered.operator === "×" ? empowered.value : amount(empowered.value)} = ${amount(strong)}`,
              ]
            : []),
        ],
      };
    },
  };
}

/** How empowering changes an aura's own value. Devotion's value stays the same. */
// Source: server-scripts/PaladinAuraSkill.cs:Power — empowering doubles Retribution, adds 50 to Sanctuary and 4 to Mercy.
function empoweredAura(kind: PaladinAuraKind): {
  operator: "×" | "+";
  value: number;
  apply: (power: number) => number;
} | null {
  switch (kind) {
    case "Devotion":
      return null;
    case "Retribution":
      return {
        operator: "×",
        value: AURA_RETRIBUTION_FACTOR,
        apply: (power) => power * AURA_RETRIBUTION_FACTOR,
      };
    case "Sanctuary":
      return {
        operator: "+",
        value: AURA_RESISTS,
        apply: (power) => power + AURA_RESISTS,
      };
    case "Mercy":
      return {
        operator: "+",
        value: AURA_MERCY_HEALING,
        apply: (power) => power + AURA_MERCY_HEALING,
      };
  }
}

/** What empowering a player's aura does, as the predicate of "Empowering it ...". */
export function empoweredAuraText(kind: PaladinAuraKind): string {
  switch (kind) {
    case "Devotion":
      return `gives you ${AURA_BLOCK_CHANCE}% Block Chance`;
    case "Retribution":
      return "doubles the reflected damage";
    case "Sanctuary":
      return `adds ${AURA_RESISTS} to each resist`;
    case "Mercy":
      return `heals everyone the aura reaches for ${AURA_MERCY_HEALING}% of their maximum Hit Points and adds ${AURA_MERCY_HEALING}% healing received`;
  }
}
