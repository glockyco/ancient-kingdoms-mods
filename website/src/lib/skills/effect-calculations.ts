import { songRanks, songRankValue, songMultiplier } from "#lib/skills/song.ts";
import {
  atRank,
  describeInput,
  describeRankScaling,
  formatSeconds as seconds,
  rankWorkingLines,
} from "#lib/calculation/format.ts";
import {
  formatNumber as number,
  formatPercent as percent,
} from "#lib/utils/format.ts";
import { hasNonZeroField, throwsShield } from "#lib/utils/formatSkillEffect.ts";
import {
  WISDOM,
  CONSTITUTION,
  CHARISMA,
  INTELLIGENCE,
  STRENGTH,
  DEXTERITY,
  MAX_HEALTH,
  situational,
} from "#lib/calculation/inputs.ts";
import { multiplyF32, iround } from "#lib/calculation/unity-math.ts";
import type {
  Calculation,
  CalculationInput,
  CalculationStep,
} from "#lib/types/calculation.ts";
import type {
  SkillDetailView,
  BuffBonusAttrSource,
  DebuffBonusAttrKind,
  HealBonusKind,
  LinearSkillField,
  LinearValue,
} from "#lib/types/skills.ts";
import { casterInputs } from "./damage-calculations";
import { casterRankInputs } from "./example-ranks";
import {
  ATTRIBUTE_RATES,
  BUFF_SHARES,
  DAMAGE_OVER_TIME_SHARES,
  DEBUFF_SHARES,
  RANGER_ATTRIBUTE_MULTIPLIER,
  RELIC_ATTRIBUTE_PER_LEVEL,
  SONG_POWER_BONUS_CAP,
  SONG_POWER_PER_CHARISMA,
  WISDOM_BUFF_SHARES,
  WISDOM_HEAL_CAP,
  WISDOM_DIRECT_HEAL_SHARE,
  WISDOM_HEAL_OVER_TIME_SHARE,
} from "#lib/calculation/attribute-rules.ts";
import {
  attributeBuff,
  bardBonus,
  buffSongPower,
  wisdomHeal,
} from "#lib/calculation/combat.ts";
import { hitThreat } from "#lib/calculation/combat-rules.ts";
import {
  formatStat,
  statName,
  statField,
  statFieldName,
  statFieldPhraseName,
  formatStatField,
} from "#lib/stats.ts";
import { STATS } from "#lib/generated/stat-vocabulary.ts";

const zero = { base_value: 0, bonus_per_level: 0 };
/** The share a relic's short heal over time gains per character level. */
const levelHealShare = percent(
  RELIC_ATTRIBUTE_PER_LEVEL * WISDOM_HEAL_OVER_TIME_SHARE,
  { decimals: 2 },
);
function linear(skill: SkillDetailView, key: LinearSkillField): LinearValue {
  return skill[key] ?? zero;
}

/** The share of a heal each point of the caster's Wisdom adds, or null when Wisdom does not apply. */
// Source: server-scripts/TargetHealSkill.cs:GetHealingAmount,Apply; AreaHealSkill.cs:Apply; Wisdom.cs:GetHealBonus — players add 0.3% per point of Wisdom, Rangers three times that, and mercenaries 0.3% of their own. Scroll heals skip it unless a player restores a pet.
export function healWisdomShare(
  skill: SkillDetailView,
  kind: HealBonusKind,
): number | null {
  if (!skill.heals_health || kind === "none") return null;
  // Source: server-scripts/TargetHealSkill.cs:Apply,GetHealingAmount; AreaHealSkill.cs:Apply — only player-cast target pet/mercenary restoration bypasses the scroll Wisdom exclusion.
  const petRestoration =
    skill.skill_type === "target_heal" &&
    (skill.is_pet_skill || skill.is_mercenary_skill) &&
    (kind === "player_other" || kind === "player_ranger");
  if (skill.is_scroll && !petRestoration) return null;
  return kind === "player_ranger"
    ? WISDOM_DIRECT_HEAL_SHARE * RANGER_ATTRIBUTE_MULTIPLIER
    : WISDOM_DIRECT_HEAL_SHARE;
}

// Source: server-scripts/TargetHealSkill.cs:GetHealingAmount,Apply; AreaHealSkill.cs:Apply; Wisdom.cs:GetHealBonus — round the capped Wisdom bonus separately, then add the base.
// Source: server-scripts/TargetHealSkill.cs:Apply; AreaHealSkill.cs:Apply — resource restoration uses the rank's amount without Wisdom. A critical player-cast pet restoration rolls its resource multiplier separately.
export function healingCalculation(
  skill: SkillDetailView,
  kind: HealBonusKind,
): Calculation {
  const health = !!skill.heals_health;
  const share = healWisdomShare(skill, kind);
  const wisdom = share !== null;
  const resource = health ? skill.heals_mana : null;
  const ranger = kind === "player_ranger";
  const inputs = casterInputs(
    [
      ...casterRankInputs(skill.max_level, kind === "merc"),
      ...(wisdom ? [WISDOM] : []),
    ],
    kind === "merc",
  );
  return {
    steps: [
      {
        name: wisdom
          ? "Skill Healing"
          : health
            ? `${statName("health")} Restored`
            : `${statName("mana")} or ${statName("rage")} Restored`,
        expression: describeRankScaling(
          (health ? skill.heals_health : skill.heals_mana) ?? zero,
          skill.max_level,
          number,
        ),
      },
      ...(share !== null
        ? [
            {
              name: `${statName("wisdom")} Percentage`,
              expression: `${percent(share, { decimals: 2, preserveNonzero: true })} per point of Wisdom above 0`,
              limit: `at most ${percent(WISDOM_HEAL_CAP, { decimals: 2, preserveNonzero: true })}`,
            },
            {
              name: `${statName("wisdom")} Healing`,
              expression: "Skill Healing × Wisdom Percentage",
              rounding: "nearest" as const,
            },
          ]
        : []),
      ...(wisdom
        ? [
            {
              name: `${statName("health")} Restored`,
              expression: "Skill Healing + Wisdom Healing",
            },
          ]
        : []),
      ...(resource
        ? [
            {
              name: `${statName("mana")} or ${statName("rage")} Restored`,
              expression: describeRankScaling(
                resource,
                skill.max_level,
                number,
              ),
            },
          ]
        : []),
    ],
    ...(kind !== "none" ? { inputs } : {}),
    example(values) {
      const rank = values.rank ?? 1;
      const base = atRank(
        (health ? skill.heals_health : skill.heals_mana) ?? zero,
        rank,
      );
      const scaled = wisdom
        ? wisdomHeal(base, values.wisdom, ranger)
        : { rawShare: 0, share: 0, bonus: 0, total: base };
      return {
        given: inputs.map((input) =>
          describeInput(input, values[input.key] ?? rank),
        ),
        result: `Restores ${number(scaled.total)} ${health ? "Hit Points" : "Mana or Rage"}${resource ? ` and ${number(atRank(resource, rank))} Mana or Rage` : ""}${health ? " before critical heals" : ""}`,
        working: [
          ...rankWorkingLines(
            wisdom
              ? "Skill Healing"
              : health
                ? `${statName("health")} Restored`
                : `${statName("mana")} or ${statName("rage")} Restored`,
            (health ? skill.heals_health : skill.heals_mana) ?? zero,
            rank,
            number,
          ),
          ...(share !== null
            ? [
                `Wisdom Percentage: ${formatStat("wisdom", Math.max(0, values.wisdom))} × ${percent(share, { decimals: 2, preserveNonzero: true })} = ${percent(scaled.rawShare, { decimals: 2, preserveNonzero: true })}${scaled.rawShare !== scaled.share ? `, limited to ${percent(scaled.share, { decimals: 2, preserveNonzero: true })}` : ""}`,
                `Wisdom Healing: ${number(base)} × ${percent(scaled.share, { decimals: 2, preserveNonzero: true })} = ${number(scaled.bonus)}, rounded`,
                `Hit Points Restored: ${number(base)} + ${number(scaled.bonus)} = ${number(scaled.total)}`,
              ]
            : []),
          ...(resource
            ? rankWorkingLines("Mana or Rage Restored", resource, rank, number)
            : []),
        ],
      };
    },
  };
}

/** A listed effect an attribute can scale. */
export type Effect = {
  key: LinearSkillField;
  name: string;
  chance?: boolean;
  factor?: number;
};
const resistEffects: Effect[] = [
  {
    key: "defense_bonus",
    name: statFieldName(statField("skill", "defense_bonus")),
    factor: BUFF_SHARES.armorClass,
  },
  {
    key: "magic_resist_bonus",
    name: statFieldName(statField("skill", "magic_resist_bonus")),
    factor: BUFF_SHARES.resist,
  },
  {
    key: "poison_resist_bonus",
    name: statFieldName(statField("skill", "poison_resist_bonus")),
    factor: BUFF_SHARES.resist,
  },
  {
    key: "fire_resist_bonus",
    name: statFieldName(statField("skill", "fire_resist_bonus")),
    factor: BUFF_SHARES.resist,
  },
  {
    key: "cold_resist_bonus",
    name: statFieldName(statField("skill", "cold_resist_bonus")),
    factor: BUFF_SHARES.resist,
  },
  {
    key: "disease_resist_bonus",
    name: statFieldName(statField("skill", "disease_resist_bonus")),
    factor: BUFF_SHARES.resist,
  },
];
const ordinaryEffects: Effect[] = [
  {
    key: "health_max_bonus",
    name: statFieldName(statField("skill", "health_max_bonus")),
    factor: BUFF_SHARES.health,
  },
  ...resistEffects,
  {
    key: "ward_bonus",
    name: statFieldName(statField("skill", "ward_bonus")),
  },
  {
    key: "damage_shield",
    name: statFieldName(statField("skill", "damage_shield")),
    factor: BUFF_SHARES.shield,
  },
  {
    key: "healing_per_second_bonus",
    name: statFieldName(statField("skill", "healing_per_second_bonus")),
  },
  {
    key: "damage_bonus",
    name: statFieldName(statField("skill", "damage_bonus")),
    factor: BUFF_SHARES.leadership,
  },
  {
    key: "magic_damage_bonus",
    name: statFieldName(statField("skill", "magic_damage_bonus")),
    factor: BUFF_SHARES.leadership,
  },
];
const songEffects: Effect[] = [
  ...ordinaryEffects.filter((effect) => effect.key !== "damage_shield"),
  {
    key: "mana_max_bonus",
    name: statFieldName(statField("skill", "mana_max_bonus")),
  },
  {
    key: "energy_max_bonus",
    name: statFieldName(statField("skill", "energy_max_bonus")),
  },
  {
    key: "mana_per_second_bonus",
    name: statFieldName(statField("skill", "mana_per_second_bonus")),
  },
  {
    key: "energy_per_second_bonus",
    name: statFieldName(statField("skill", "energy_per_second_bonus")),
  },
  ...(
    [
      "health_max_percent_bonus",
      "damage_percent_bonus",
      "magic_damage_percent_bonus",
      "block_chance_bonus",
      "fear_resist_chance_bonus",
      "critical_resist_bonus",
      "accuracy_bonus",
      "critical_chance_bonus",
      "haste_bonus",
      "spell_haste_bonus",
      "health_percent_per_second_bonus",
      "mana_percent_per_second_bonus",
      "energy_percent_per_second_bonus",
      "cooldown_reduction_percent",
    ] satisfies LinearSkillField[]
  ).map((key) => ({
    key,
    name: statFieldName(statField("skill", key)),
    chance: [
      "block_chance_bonus",
      "fear_resist_chance_bonus",
      "critical_chance_bonus",
      // Source: server-scripts/Combat.cs:accuracy,GetProbResistMagic — Accuracy is an additive percentage-point modifier.
      "accuracy_bonus",
    ].includes(key),
  })),
];

function effectFormat(effect: Effect, value: number): string {
  if (effect.chance) {
    const points = formatStatField(
      statField("skill", effect.key),
      value,
    ).replace("%", "");
    return `${points} percentage ${Math.abs(Number(points.replace("−", "-"))) === 1 ? "point" : "points"}`;
  }
  return formatStatField(statField("skill", effect.key), value);
}

function effectRankDescription(
  effect: Effect,
  field: LinearValue,
  maxRank: number,
): string {
  if (!effect.chance || field.bonus_per_level === 0 || maxRank <= 1)
    return describeRankScaling(field, maxRank, (value) =>
      effectFormat(effect, value),
    );
  return `${effectFormat(effect, field.base_value)} at rank 1, ${field.bonus_per_level > 0 ? "+" : "−"}${formatStatField(statField("skill", effect.key), Math.abs(field.bonus_per_level)).replace("%", "")} per rank (${formatStatField(statField("skill", effect.key), atRank(field, maxRank)).replace("%", "")} at rank ${maxRank})`;
}

function effectRankWorkingLines(
  name: string,
  effect: Effect,
  field: LinearValue,
  rank: number,
): string[] {
  if (!effect.chance)
    return rankWorkingLines(name, field, rank, (value) =>
      effectFormat(effect, value),
    );
  if (field.bonus_per_level === 0) return [];
  return [
    `${name}: ${formatStatField(statField("skill", effect.key), field.base_value).replace("%", "")} ${field.bonus_per_level > 0 ? "+" : "−"} ${formatStatField(statField("skill", effect.key), Math.abs(field.bonus_per_level)).replace("%", "")} × (${rank} − 1) = ${effectFormat(effect, atRank(field, rank))}`,
  ];
}

function effectIsFraction(effect: Effect): boolean {
  const field = statField("skill", effect.key);
  return (
    STATS[field.stat].format === "percent" ||
    field.modifier === "percent" ||
    field.modifier === "percent_of_max_per_second"
  );
}

function attributeInputs(
  source: BuffBonusAttrSource | DebuffBonusAttrKind,
): CalculationInput[] {
  if (source === "player_wis_con_cha_half")
    return [WISDOM, CONSTITUTION, CHARISMA];
  if (source === "player_wis_con_avg") return [WISDOM, CONSTITUTION];
  if (source === "player_level")
    return [
      {
        ...situational("level", "Character Level", 50),
        max: 100,
        remember: true,
      },
    ];
  if (source.includes("cha")) return [CHARISMA];
  if (source.includes("int")) return [INTELLIGENCE];
  if (source === "dex") return [DEXTERITY];
  if (source === "str") return [STRENGTH];
  if (source === "none") return [];
  return [WISDOM];
}

function attributeExpression(
  source: BuffBonusAttrSource | DebuffBonusAttrKind,
): string {
  if (source === "player_wis_con_cha_half")
    return "(Wisdom + Constitution + Charisma) ÷ 2";
  if (source === "player_wis_con_avg") return "(Wisdom + Constitution) ÷ 2";
  if (source === "player_level")
    return `Character Level × ${RELIC_ATTRIBUTE_PER_LEVEL}`;
  const name = attributeInputs(source)[0]?.label ?? "0";
  return source.startsWith("player_ranger")
    ? `${name} × ${RANGER_ATTRIBUTE_MULTIPLIER}`
    : name;
}

function attributeValue(
  source: BuffBonusAttrSource | DebuffBonusAttrKind,
  values: Record<string, number>,
): number {
  if (source === "player_wis_con_cha_half")
    return iround(
      multiplyF32(values.wisdom + values.constitution + values.charisma, 0.5),
    );
  if (source === "player_wis_con_avg")
    return iround(multiplyF32(values.wisdom + values.constitution, 0.5));
  if (source === "player_level")
    return values.level * RELIC_ATTRIBUTE_PER_LEVEL;
  const input = attributeInputs(source)[0];
  return input
    ? values[input.key] *
        (source.startsWith("player_ranger") ? RANGER_ATTRIBUTE_MULTIPLIER : 1)
    : 0;
}

/** How the caster's attribute changes one listed effect of a buff or debuff. */
export interface EffectScaling {
  effect: Effect;
  /**
   * `song` multiplies by song power, `flat` adds `factor` per attribute point,
   * `healing` adds Wisdom healing (a share of the heal below 60s, `factor` per point
   * from 60s), `dot` adds `factor` per point of damage over time, and `ward`
   * adds `factor` per point to the capacity.
   */
  mode: "song" | "flat" | "healing" | "dot" | "ward";
  factor: number;
}

// Source: server-scripts/Buff.cs:Buff; BuffSkill.cs:ScaleFearResistChanceBonus,ScaleHealingPerSecondBonus,GetBuffPowerAttribute,GetDebuffPowerAttribute,GetDamageOverTimeAttributeBonus; Wisdom.cs:GetHealingPerSecondBuffBonus; AreaBuffSkill.cs:GetLeadershipAttributeBonus,TryApplyBuff; TargetBuffSkill.cs:TryApplyBuff — which listed effects an attribute scales, and how.
/** The listed effects of a buff or debuff that its caster's attribute scales. */
export function effectScalings(
  skill: SkillDetailView,
  debuff: boolean,
): EffectScaling[] {
  const song = skill.scales_with_charisma;
  const wisdomDefense = usesWisdomForDefensiveBonuses(skill, debuff);
  return (song ? songEffects : ordinaryEffects)
    .filter((effect) => {
      const field = linear(skill, effect.key);
      if (field.base_value === 0 && field.bonus_per_level === 0) return false;
      if (
        !song &&
        !debuff &&
        ["damage_bonus", "magic_damage_bonus"].includes(effect.key)
      )
        return skill.id === "leadership";
      if (
        !song &&
        debuff &&
        ["health_max_bonus", "ward_bonus", "damage_shield"].includes(effect.key)
      )
        return false;
      return true;
    })
    .map((effect) => {
      const field = linear(skill, effect.key);
      let mode: EffectScaling["mode"] = song ? "song" : "flat";
      let factor = effect.factor ?? 0;
      if (effect.key === "ward_bonus") {
        mode = "ward";
        factor = skill.ward_per_attribute;
      } else if (wisdomDefense && effect.key === "health_max_bonus")
        factor = WISDOM_BUFF_SHARES.health;
      else if (wisdomDefense && effect.key === "defense_bonus")
        factor = WISDOM_BUFF_SHARES.armorClass;
      else if (wisdomDefense && effect.key.endsWith("_resist_bonus"))
        factor = WISDOM_BUFF_SHARES.resist;
      else if (effect.key === "healing_per_second_bonus") {
        if (field.base_value < 0) {
          mode = "dot";
          factor = song
            ? skill.damage_over_time_bonus_per_charisma_point
            : debuff
              ? skill.is_melee_debuff
                ? DAMAGE_OVER_TIME_SHARES.strength
                : (skill.is_poison_debuff || skill.is_disease_debuff) &&
                    !skill.poison_disease_scales_with_intelligence
                  ? DAMAGE_OVER_TIME_SHARES.dexterity
                  : skill.damage_over_time_bonus_per_intelligence_point
              : 0;
        } else if (!song) {
          mode = "healing";
          factor =
            skill.duration_base >= 60
              ? BUFF_SHARES.longHeal
              : BUFF_SHARES.shortHeal;
        }
      } else if (!song && debuff) {
        factor =
          effect.key === "damage_bonus" || effect.key === "magic_damage_bonus"
            ? DEBUFF_SHARES.power
            : effect.key === "defense_bonus"
              ? skill.is_melee_debuff
                ? DEBUFF_SHARES.physicalArmorClass
                : DEBUFF_SHARES.armorClass
              : DEBUFF_SHARES.resist;
      }
      return { effect, mode, factor };
    });
}

// Source: server-scripts/BuffSkill.cs:UsesWisdomForDefensiveBonuses — targeted buffs and ordinary area buffs use the Wisdom shares, while Intelligence, Charisma, scroll, relic and mercenary buffs keep the full ones.
function usesWisdomForDefensiveBonuses(
  skill: SkillDetailView,
  debuff: boolean,
): boolean {
  if (debuff || skill.scales_with_charisma) return false;
  if (skill.scales_with_intelligence || skill.is_scroll) return false;
  if (skill.skill_type === "target_buff") return true;
  return (
    skill.skill_type === "area_buff" &&
    !skill.is_relic &&
    !skill.is_mercenary_skill
  );
}

// Source: server-scripts/Buff.cs:Buff; BuffSkill.cs:ScaleFearResistChanceBonus,ScaleHealingPerSecondBonus,GetBuffPowerAttribute,GetDebuffPowerAttribute,GetDamageOverTimeAttributeBonus; Wisdom.cs:GetHealingPerSecondBuffBonus; AreaBuffSkill.cs:GetLeadershipAttributeBonus,TryApplyBuff; TargetBuffSkill.cs:TryApplyBuff — signed stat getters, separate rounded attribute bonuses, and ward contribution transformation.
export function effectScalingCalculation(
  skill: SkillDetailView,
  source: BuffBonusAttrSource | DebuffBonusAttrKind,
  debuff = false,
  mercenary = false,
): Calculation {
  const song = skill.scales_with_charisma;
  const scalings = effectScalings(skill, debuff);
  const average =
    source === "player_wis_con_avg" || source === "player_wis_con_cha_half";
  const ward =
    !song &&
    !debuff &&
    !!skill.ward_bonus &&
    (skill.ward_bonus.base_value !== 0 ||
      skill.ward_bonus.bonus_per_level !== 0);
  const levelPercentage =
    source === "player_level" &&
    !ward &&
    scalings.every(({ mode }) => mode === "healing") &&
    skill.duration_base < 60;
  const derivedAttribute =
    average || source === "player_level" || source.startsWith("player_ranger");
  const attributeName = source.startsWith("player_ranger")
    ? `Tripled ${attributeInputs(source)[0].label}`
    : source === "player_level"
      ? "Level Contribution"
      : derivedAttribute
        ? "Attribute Contribution"
        : (attributeInputs(source)[0]?.label ?? "Attribute Contribution");
  const contributionName = ward ? statName("ward") : attributeName;
  const sourceName = ward
    ? statName("ward")
    : source === "player_level"
      ? "Level"
      : attributeInputs(source)
          .map((input) => input.label)
          .join(" / ") || attributeName;
  const descriptions = scalings.map(({ effect, mode, factor }) => {
    const field = linear(skill, effect.key);
    const name =
      effect.key === "healing_per_second_bonus" && field.base_value < 0
        ? debuff
          ? "Damage per Second"
          : "Hit Points Lost per Second"
        : `${effect.name}${debuff && field.base_value < 0 ? " Reduction" : ""}`;
    // The result puts the value first, so it names the stat without repeating the percent sign.
    const phrase =
      effect.key === "healing_per_second_bonus" && field.base_value < 0
        ? debuff
          ? "damage per second"
          : "Hit Points lost per second"
        : `${statFieldPhraseName(statField("skill", effect.key))}${debuff && field.base_value < 0 ? " reduction" : ""}`;
    const magnitude = mode === "dot" || (debuff && field.base_value < 0);
    const displayField =
      magnitude && field.base_value < 0
        ? {
            base_value: -field.base_value,
            bonus_per_level: -field.bonus_per_level,
          }
        : field;
    const baseName =
      mode === "ward" && ward
        ? "Skill Ward"
        : mode === "dot" && factor === 0 && !song
          ? name
          : `Skill ${name}`;
    const bonusName = `${song ? "Charisma" : sourceName} ${
      mode === "dot" ? "Damage" : mode === "healing" ? "Healing" : name
    }`;
    return {
      effect,
      displayField,
      mode,
      factor,
      name,
      phrase,
      baseName,
      bonusName,
    };
  });
  // Source: server-scripts/BuffSkill.cs:ScaleHealingPerSecondBonus; Skills.cs:GetFinalDamageDoT — flat buff drains use no attribute, and additive Charisma DoT uses no song multiplier.
  const usesAttribute = descriptions.some(
    ({ mode, factor }) => song || mode !== "dot" || factor !== 0,
  );
  const usesSongMultiplier =
    song &&
    descriptions.some(
      ({ mode, factor }) =>
        mode === "song" || mode === "ward" || (mode === "dot" && factor === 0),
    );
  const inputs = casterInputs(
    [
      ...casterRankInputs(skill.max_level, mercenary),
      ...(usesAttribute ? attributeInputs(source) : []),
    ],
    mercenary,
  );
  const healingPercentageName = `${sourceName} Percentage`;
  const steps: CalculationStep[] = [
    ...(derivedAttribute && usesAttribute && !levelPercentage
      ? [
          {
            name: attributeName,
            expression: attributeExpression(source),
            ...(average ? { rounding: "nearest" as const } : {}),
          },
        ]
      : []),
    ...(usesSongMultiplier
      ? [
          {
            name: "Song Power",
            expression: `100% + ${percent(SONG_POWER_PER_CHARISMA * (skill.charisma_power_bonus_multiplier ?? 1), { decimals: 2, preserveNonzero: true })} per point of Charisma above 0`,
            limit: `at most ${percent(1 + SONG_POWER_BONUS_CAP * (skill.charisma_power_bonus_multiplier ?? 1), { decimals: 2 })}`,
          },
        ]
      : []),
    ...(ward
      ? [
          {
            name: "Skill Ward",
            expression: describeRankScaling(
              skill.ward_bonus!,
              skill.max_level,
              number,
            ),
          },
          {
            name: statName("ward"),
            expression: `Skill Ward + ${attributeName} × ${number(skill.ward_per_attribute)}`,
            ...(Number.isInteger(skill.ward_per_attribute)
              ? {}
              : { rounding: "nearest" as const }),
          },
        ]
      : []),
  ];
  for (const {
    effect,
    displayField,
    mode,
    factor,
    name,
    baseName,
    bonusName,
  } of descriptions) {
    const ranks = songRanks(skill, effect.key);
    const multiplier = songMultiplier(skill, effect.key);
    const separate = song && multiplier !== songMultiplier(skill, "");
    if (separate)
      steps.push({
        name: "Spell Haste Song Power",
        expression: `100% + ${percent(SONG_POWER_PER_CHARISMA * multiplier, { decimals: 2 })} per point of Charisma above 0`,
        limit: `at most ${percent(1 + SONG_POWER_BONUS_CAP * multiplier, { decimals: 2 })}`,
      });
    if (!(mode === "ward" && ward))
      steps.push({
        name: baseName,
        expression: ranks
          ? `Interpolate between ${[displayField.base_value, ...ranks].map((v) => percent(v, { decimals: 2 })).join(" / ")} at ranks 1 / 10 / 20 / 30`
          : effectRankDescription(effect, displayField, skill.max_level),
      });
    if (!song && (mode === "ward" || (mode === "dot" && factor === 0)))
      continue;
    if (
      mode === "song" ||
      (song && mode === "ward") ||
      (song && mode === "dot" && factor === 0)
    ) {
      steps.push({
        name,
        expression: `${baseName} × ${separate ? "Spell Haste " : ""}Song Power`,
        ...(!effectIsFraction(effect) ? { rounding: "nearest" as const } : {}),
        ...(effect.key === "fear_resist_chance_bonus" &&
        skill.fear_resist_chance_bonus_cap > 0
          ? {
              limit: `at most ${effectFormat(effect, skill.fear_resist_chance_bonus_cap)}`,
            }
          : {}),
      });
    } else if (mode === "healing" && skill.duration_base < 60) {
      steps.push({
        name: healingPercentageName,
        expression: levelPercentage
          ? `${levelHealShare} per character level`
          : `${ATTRIBUTE_RATES.healOverTimePerPoint} per point of ${contributionName} above 0`,
        limit: `at most ${ATTRIBUTE_RATES.maxHealBonus}`,
      });
      steps.push({
        name: bonusName,
        expression: `${baseName} × ${healingPercentageName}`,
        rounding: "nearest",
      });
      steps.push({ name, expression: `${baseName} + ${bonusName}` });
    } else if (factor === 1 || factor === 2) {
      steps.push({
        name,
        expression: `${baseName} + ${contributionName}${factor === 2 ? " × 2" : ""}`,
      });
    } else {
      steps.push({
        name: bonusName,
        expression:
          song && mode === "dot"
            ? `${percent(factor, { decimals: 2, preserveNonzero: true })} of Charisma above 0`
            : mode === "healing"
              ? `${percent(factor, { decimals: 2, preserveNonzero: true })} of ${contributionName} above 0`
              : `${contributionName} × ${percent(factor, { decimals: 2, preserveNonzero: true })}`,
        rounding: "nearest",
      });
      steps.push({ name, expression: `${baseName} + ${bonusName}` });
    }
  }
  return {
    steps,
    inputs,
    example(values) {
      const rank = values.rank ?? 1;
      let attribute = usesAttribute ? attributeValue(source, values) : 0;
      const working: string[] = [];
      if (derivedAttribute && usesAttribute && !levelPercentage) {
        const rawInput = attributeInputs(source)[0];
        const arithmetic = average
          ? `(${formatStat("wisdom", values.wisdom)} + ${formatStat("constitution", values.constitution)}${source === "player_wis_con_cha_half" ? ` + ${formatStat("charisma", values.charisma)}` : ""}) ÷ 2`
          : source === "player_level"
            ? `${number(values.level)} × ${RELIC_ATTRIBUTE_PER_LEVEL}`
            : `${number(values[rawInput.key])} × ${RANGER_ATTRIBUTE_MULTIPLIER}`;
        working.push(
          `${attributeName}: ${arithmetic} = ${number(attribute)}${average ? ", rounded" : ""}`,
        );
      }
      const power = song
        ? buffSongPower(attribute, skill.charisma_power_bonus_multiplier)
        : 1;
      if (usesSongMultiplier) {
        const bonus = bardBonus(attribute);
        working.push(
          `Song Power: 100% + ${percent(bonus.limited, { decimals: 2, preserveNonzero: true })} × ${number(skill.charisma_power_bonus_multiplier ?? 1)} = ${percent(power, { decimals: 2, preserveNonzero: true })}`,
        );
      }
      if (ward) {
        const baseWard = atRank(skill.ward_bonus!, rank);
        working.push(
          ...rankWorkingLines("Skill Ward", skill.ward_bonus!, rank, number),
        );
        const originalAttribute = attribute;
        const share = skill.ward_per_attribute;
        attribute = attributeBuff(baseWard, attribute, share).total;
        working.push(
          `Ward: ${number(baseWard)} + ${number(originalAttribute)} × ${number(share)} = ${number(attribute)}${Number.isInteger(originalAttribute * share) ? "" : ", rounded"}`,
        );
      }
      const results = descriptions.map(
        ({
          effect,
          displayField,
          mode,
          factor,
          name,
          phrase,
          baseName,
          bonusName,
        }) => {
          const ranks = songRanks(skill, effect.key);
          const base = ranks
            ? songRankValue(displayField.base_value, ranks, rank)
            : atRank(displayField, rank);
          if (ranks)
            working.push(
              `${baseName} at rank ${rank} = ${percent(base, { decimals: 3 })}`,
            );
          else if (!(mode === "ward" && ward))
            working.push(
              ...effectRankWorkingLines(baseName, effect, displayField, rank),
            );
          let result: number;
          if (
            mode === "song" ||
            (song && mode === "ward") ||
            (song && mode === "dot" && factor === 0)
          ) {
            const multiplier = songMultiplier(skill, effect.key);
            const effectPower = song
              ? buffSongPower(attribute, multiplier)
              : power;
            if (effectPower !== power)
              working.push(
                `Spell Haste Song Power: 100% + ${percent(bardBonus(attribute).limited, { decimals: 2 })} × ${number(multiplier)} = ${percent(effectPower, { decimals: 2 })}`,
              );
            const raw = effectIsFraction(effect)
              ? multiplyF32(base, effectPower)
              : iround(multiplyF32(base, effectPower));
            result =
              effect.key === "fear_resist_chance_bonus" &&
              skill.fear_resist_chance_bonus_cap > 0
                ? Math.min(raw, skill.fear_resist_chance_bonus_cap)
                : raw;
            working.push(
              `${name}: ${effectFormat(effect, base)} × ${percent(effectPower, { decimals: 2, preserveNonzero: true })} = ${effectFormat(effect, raw)}${effectIsFraction(effect) ? "" : ", rounded"}${raw !== result ? `, limited to ${effectFormat(effect, result)}` : ""}`,
            );
          } else if (mode === "ward") {
            result = attribute;
          } else if (mode === "dot" && factor === 0) {
            result = base;
          } else {
            const effectiveAttribute =
              song || mode === "healing" ? Math.max(0, attribute) : attribute;
            const shortHeal = mode === "healing" && skill.duration_base < 60;
            const healing = shortHeal
              ? wisdomHeal(
                  base,
                  effectiveAttribute,
                  false,
                  WISDOM_HEAL_OVER_TIME_SHARE,
                )
              : null;
            const scaled =
              healing ?? attributeBuff(base, effectiveAttribute, factor);
            result = scaled.total;
            if (healing) {
              working.push(
                `${healingPercentageName}: ${levelPercentage ? `${number(values.level)} × ${levelHealShare}` : `${number(effectiveAttribute)} × ${ATTRIBUTE_RATES.healOverTimePerPoint}`} = ${percent(healing.rawShare, { decimals: 2, preserveNonzero: true })}${healing.rawShare !== healing.share ? `, limited to ${percent(healing.share, { decimals: 2, preserveNonzero: true })}` : ""}`,
              );
              working.push(
                `${bonusName}: ${number(base)} × ${percent(healing.share, { decimals: 2, preserveNonzero: true })} = ${number(scaled.bonus)}, rounded`,
              );
            } else if (factor !== 1 && factor !== 2) {
              working.push(
                `${bonusName}: ${number(effectiveAttribute)} × ${percent(factor, { decimals: 2, preserveNonzero: true })} = ${number(scaled.bonus)}, rounded`,
              );
            }
            const addition =
              factor === 1 || factor === 2
                ? `${number(effectiveAttribute)}${factor === 2 ? " × 2" : ""}`
                : number(scaled.bonus);
            working.push(
              `${name}: ${number(base)} + ${addition} = ${number(result)}`,
            );
          }
          return `${effectFormat(effect, result)}${effect.chance ? " of" : ""} ${mode === "dot" && debuff ? "damage per second before the target's defenses" : phrase}`;
        },
      );
      return {
        given: inputs.map((input) =>
          input.key === "level"
            ? `level ${number(values.level)}`
            : describeInput(input, values[input.key] ?? rank),
        ),
        result: results.join(", "),
        working,
      };
    },
  };
}

/** The hit the threat example adds, standing in for the skill's starting damage. */
const EXAMPLE_HIT_DAMAGE = 200;

// Source: server-scripts/Combat.cs:DealDamageAt; TargetDamageSkill.cs:ApplyDamage — positive explicit threat adds one third of the caster's maximum Health, rounded, and counts in full, while hit damage and separately rounded control terms are capped at target current Health.
// Source: server-scripts/AreaDamageSkill.cs:Apply; TargetProjectileSkill.cs:Apply — projectile delivery omits the Health contribution, except for a thrown shield.
export function aggroCalculation(
  skill: SkillDetailView,
  caster: "player" | "mercenary" | "other" = skill.player_classes.length > 0
    ? "player"
    : "other",
): Calculation {
  const direct =
    skill.skill_type === "target_damage" ||
    (skill.skill_type === "area_damage" &&
      !skill.is_bard_final_cadence &&
      !skill.area_projectile) ||
    throwsShield(skill);
  const dealsDamage = !!(
    hasNonZeroField(skill.damage) ||
    hasNonZeroField(skill.damage_percent) ||
    skill.is_manaburn_skill ||
    skill.is_assassination_skill
  );
  const stuns = hasNonZeroField(skill.stun_chance);
  const fears = hasNonZeroField(skill.fear_chance);
  const rankChangesThreat =
    skill.max_level > 1 &&
    [
      skill.aggro,
      ...(stuns ? [skill.stun_chance, skill.stun_time] : []),
      ...(fears ? [skill.fear_chance, skill.fear_time] : []),
    ].some((field) => field && field.bonus_per_level !== 0);
  const owner =
    caster === "player"
      ? "Your"
      : caster === "mercenary"
        ? "The mercenary's"
        : "The caster's";
  const inputs = casterInputs(
    [
      ...(rankChangesThreat
        ? casterRankInputs(skill.max_level, caster === "mercenary")
        : []),
      // The hit's starting damage is the Skill Damage result, so the example states one
      // fixed hit instead of asking for a number the reader cannot see.
      ...(direct ? [MAX_HEALTH] : []),
    ],
    caster === "mercenary",
  );
  const skillTerms = [
    "Skill Threat",
    ...(direct ? ["Hit Points Contribution"] : []),
  ];
  const cappedTerms = [
    ...(dealsDamage ? ["Starting Damage"] : []),
    ...(stuns ? ["Stun Threat"] : []),
    ...(fears ? ["Fear Threat"] : []),
  ];
  const cappedName =
    dealsDamage && (stuns || fears)
      ? "Damage and Control Threat"
      : dealsDamage
        ? "Damage Threat"
        : "Control Threat";
  return {
    steps: [
      {
        name: "Skill Threat",
        expression: describeRankScaling(skill.aggro!, skill.max_level, number),
      },
      ...(stuns
        ? [
            {
              name: "Stun Threat",
              expression: "Stun chance × stun duration in seconds × 10",
              rounding: "nearest" as const,
            },
          ]
        : []),
      ...(fears
        ? [
            {
              name: "Fear Threat",
              expression: "Fear chance × fear duration in seconds × 10",
              rounding: "nearest" as const,
            },
          ]
        : []),
      ...(direct
        ? [
            {
              name: `${statName("health")} Contribution`,
              expression: `${owner} maximum Hit Points ÷ 3`,
              rounding: "nearest" as const,
            },
          ]
        : []),
      ...(cappedTerms.length > 0
        ? [
            {
              name: cappedName,
              expression: cappedTerms.join(" + "),
              limit: "at most the target's current Hit Points",
            },
          ]
        : []),
      {
        name: "Threat Added",
        expression: [
          ...skillTerms,
          ...(cappedTerms.length > 0 ? [cappedName] : []),
        ].join(" + "),
      },
    ],
    note:
      caster === "mercenary" && rankChangesThreat
        ? "Use the rank shown under Mercenary Skill Rank."
        : undefined,
    ...(caster !== "other" ? { inputs } : {}),
    example(values) {
      if (caster === "other")
        values = {
          rank: skill.max_level,
          maxHealth: MAX_HEALTH.value,
        };
      const rank = values.rank ?? 1;
      const aggro = atRank(skill.aggro!, rank);
      const stunChance = atRank(skill.stun_chance ?? zero, rank);
      const stunTime = atRank(skill.stun_time ?? zero, rank);
      const fearChance = atRank(skill.fear_chance ?? zero, rank);
      const fearTime = atRank(skill.fear_time ?? zero, rank);
      const health = direct ? values.maxHealth : 0;
      const damage = dealsDamage ? EXAMPLE_HIT_DAMAGE : 0;
      const threat = hitThreat(
        aggro,
        health,
        damage,
        stunChance,
        stunTime,
        fearChance,
        fearTime,
        Infinity,
      );
      const cappedAmounts = [
        ...(dealsDamage ? [damage] : []),
        ...(stuns ? [threat.stun] : []),
        ...(fears ? [threat.fear] : []),
      ];
      const amounts = [
        aggro,
        ...(direct ? [threat.health] : []),
        ...(cappedTerms.length > 0 ? [threat.capped] : []),
      ];
      const healthyTarget =
        cappedTerms.length > 0
          ? [
              `a target with at least ${number(threat.capped)} current Hit Points`,
            ]
          : [];
      return {
        given:
          caster === "other"
            ? [
                ...(rankChangesThreat ? [`rank ${rank}`] : []),
                ...(dealsDamage
                  ? [`a hit of ${number(damage)} starting damage`]
                  : []),
                ...(direct
                  ? [
                      `the caster's ${formatStat("health", values.maxHealth)} maximum Hit Points`,
                    ]
                  : []),
                ...healthyTarget,
              ]
            : [
                ...inputs.map((input) =>
                  describeInput(input, values[input.key] ?? rank),
                ),
                ...(dealsDamage
                  ? [`a hit of ${number(damage)} starting damage`]
                  : []),
                ...healthyTarget,
              ],
        result: `${number(threat.total)} threat`,
        working: [
          ...rankWorkingLines("Skill Threat", skill.aggro!, rank, number),
          ...(stuns
            ? [
                `Stun Threat: ${percent(stunChance, { decimals: 2, preserveNonzero: true })} × ${seconds(stunTime)} × 10 = ${number(threat.stun)}, rounded`,
              ]
            : []),
          ...(fears
            ? [
                `Fear Threat: ${percent(fearChance, { decimals: 2, preserveNonzero: true })} × ${seconds(fearTime)} × 10 = ${number(threat.fear)}, rounded`,
              ]
            : []),
          ...(direct
            ? [
                aggro > 0
                  ? `${statName("health")} Contribution: ${number(health)} ÷ 3 = ${number(threat.health)}, rounded`
                  : `${statName("health")} Contribution: 0, because the Skill Threat is not positive`,
              ]
            : []),
          ...(cappedAmounts.length > 1
            ? [
                `${cappedName}: ${cappedAmounts.map((value) => number(value)).join(" + ")} = ${number(threat.capped)}`,
              ]
            : []),
          `Threat Added: ${amounts.map((value) => number(value)).join(" + ")} = ${number(threat.total)}`,
        ],
      };
    },
  };
}
