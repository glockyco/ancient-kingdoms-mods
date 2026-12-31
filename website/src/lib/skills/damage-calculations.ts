import {
  atRank,
  describeInput,
  describeRankScaling,
  rankWorkingLines,
} from "#lib/calculation/format.ts";
import {
  formatNumber as number,
  formatPercent as percent,
} from "#lib/utils/format.ts";
import {
  DAMAGE,
  MAGIC_DAMAGE,
  DEXTERITY,
  CHARISMA,
  situational,
} from "#lib/calculation/inputs.ts";
import {
  addF32,
  multiplyF32,
  iround,
  ceilToInt,
  clamp,
} from "#lib/calculation/unity-math.ts";
import type {
  Calculation,
  CalculationInput,
  CalculationStep,
} from "#lib/types/calculation.ts";
import type {
  Caster,
  DamageContext,
  DamageDeduction,
  DamageFormulaKind,
  SkillDetailView,
} from "#lib/types/skills.ts";
import { ACTIVE_SONGS, melodyBonus } from "#lib/calculation/bard.ts";
import {
  ATTRIBUTE_RATES,
  BOW_DEXTERITY_SHARE,
  POISON_DEXTERITY_SHARE,
  SONG_POWER_BONUS_CAP,
  SONG_POWER_PER_CHARISMA,
  attributeShare,
} from "#lib/calculation/attribute-rules.ts";
import {
  bardBonus,
  buffSongPower,
  songValue,
} from "#lib/calculation/combat.ts";
import { ALL_CLASS_IDS, formatClassName } from "#lib/utils/classes.ts";
import { hasNonZeroField } from "#lib/utils/formatSkillEffect.ts";
import { damageFormulaStats } from "#lib/utils/skillMechanics.ts";
import { formatStat, statName } from "#lib/stats.ts";
import { casterRankInputs, fixedCasterExampleRank } from "./example-ranks";

/** Attribute a calculation's quantities to a mercenary instead of the reader, so its values are labelled as the mercenary's and never remembered as the reader's. */
export function casterInputs(
  inputs: CalculationInput[],
  mercenary: boolean,
): CalculationInput[] {
  return mercenary
    ? inputs.map((input) =>
        input.options
          ? input
          : {
              ...input,
              label: `Mercenary's ${input.label}`,
              phrase: input.phrase ?? input.label,
              owner: "the mercenary",
              remember: false,
            },
      )
    : inputs;
}

/** Whether a caster group's values belong to a mercenary rather than the reader. */
export function isMercenaryGroup(casters: Caster[]): boolean {
  return casters.some((caster) => caster.kind === "mercenary");
}

/** Share one calculation for identical player contexts, without mixing remembered player values with mercenary values. */
export function calculationCasters(
  casters: Caster[],
  skill?: SkillDetailView,
): Caster[][] {
  const groups = new Map<string, Caster[]>();
  for (const caster of casters) {
    let key: string =
      caster.kind === "player" || caster.kind === "any_player"
        ? "player"
        : caster.kind;
    if (caster.kind === "player" && skill) {
      if (
        caster.classId === "ranger" &&
        ["target_damage", "frontal_damage"].includes(skill.skill_type)
      )
        key = "ranger";
      else if (
        caster.classId === "rogue" &&
        skill.skill_type === "target_damage"
      )
        key = "rogue";
    }
    const group = groups.get(key) ?? [];
    group.push(caster);
    groups.set(key, group);
  }
  return [...groups.values()];
}

function casterName(caster: Caster): string {
  switch (caster.kind) {
    case "player":
      return `${formatClassName(caster.classId)} (Player)`;
    case "any_player":
      return "Player";
    case "mercenary":
      return `${caster.className} Mercenary`;
    case "weapon_effect":
      return "Player or Mercenary (Weapon Effect on Hit)";
    case "monster":
      return "Monster or NPC";
    case "companion":
      return "Companion";
    case "familiar":
      return "Familiar";
  }
}

const CLASS_LIST = new Intl.ListFormat("en", {
  style: "long",
  type: "conjunction",
});

/** Name a caster group, listing player classes without repeating their caster category on every name. */
export function calculationCasterLabel(casters: Caster[]): string {
  const classIds = casters.flatMap((caster) =>
    caster.kind === "player" ? [caster.classId] : [],
  );
  if (classIds.length < casters.length)
    return casters.map(casterName).join(", ");
  if (ALL_CLASS_IDS.every((id) => classIds.includes(id))) return "Players";
  classIds.sort(
    (first, second) =>
      ALL_CLASS_IDS.indexOf(first as (typeof ALL_CLASS_IDS)[number]) -
      ALL_CLASS_IDS.indexOf(second as (typeof ALL_CLASS_IDS)[number]),
  );
  return CLASS_LIST.format(classIds.map(formatClassName));
}

/** The handler's character-window stats, before its skill-specific additions and deductions. Dexterity shares are separate calculation steps. */
export function damageStatInputs(
  skill: SkillDetailView,
  kind: DamageFormulaKind,
): CalculationInput[] {
  return damageFormulaStats(skill, kind).flatMap((stat) =>
    stat === "spell_power"
      ? [MAGIC_DAMAGE]
      : stat === "attack_power"
        ? [DAMAGE]
        : [],
  );
}

// Source: server-scripts/BardFinalCadenceSkill.cs:Apply — round Charisma scaling, then round Melody scaling independently.
export function cadenceCalculation(
  skill: SkillDetailView,
  mercenary: boolean,
): Calculation {
  const amounts = [
    {
      field: skill.damage!,
      baseName: "Skill Damage",
      scaledName: mercenary ? "Starting Damage" : "Damage Before Melody",
      finalName: "Starting Damage",
    },
    {
      field: skill.heals_health!,
      baseName: "Skill Healing",
      scaledName: mercenary ? "Healing" : "Healing Before Melody",
      finalName: "Healing",
    },
  ];
  const inputs = casterInputs(
    [
      ...casterRankInputs(skill.max_level, mercenary),
      CHARISMA,
      ...(!mercenary ? [ACTIVE_SONGS] : []),
    ],
    mercenary,
  );
  return {
    steps: [
      ...amounts.map((amount) => ({
        name: amount.baseName,
        expression: describeRankScaling(amount.field, skill.max_level, number),
      })),
      {
        name: "Song Power",
        expression: `100% + ${ATTRIBUTE_RATES.songPowerPerCharisma} per point of Charisma above 0`,
        limit: `at most ${ATTRIBUTE_RATES.maxSongPower}`,
      },
      ...amounts.map((amount) => ({
        name: amount.scaledName,
        expression: `${amount.baseName} × Song Power`,
        rounding: "nearest" as const,
      })),
      ...(!mercenary
        ? [
            {
              name: "Melody Bonus",
              expression: `3 active songs give 0%, 4 give ${percent(melodyBonus(4), { decimals: 2 })}, 5 give ${percent(melodyBonus(5), { decimals: 2 })}, and 6 or more give ${percent(melodyBonus(6), { decimals: 2 })}`,
            },
            ...amounts.map((amount) => ({
              name: amount.finalName,
              expression: `${amount.scaledName} × (100% + Melody Bonus)`,
              rounding: "nearest" as const,
            })),
          ]
        : []),
    ],
    inputs,
    example(values) {
      const rank = values.rank ?? 1;
      const melody = mercenary ? 0 : melodyBonus(values.songs);
      const evaluated = amounts.map((amount) => ({
        ...amount,
        base: atRank(amount.field, rank),
        value: songValue(atRank(amount.field, rank), values.charisma, melody),
      }));
      const power = evaluated[0].value.power;
      const bonus = bardBonus(values.charisma);
      const working = evaluated.flatMap((amount) =>
        rankWorkingLines(amount.baseName, amount.field, rank, number),
      );
      working.push(
        `Song Power: 100% + ${number(Math.max(0, values.charisma))} × ${ATTRIBUTE_RATES.songPowerPerCharisma} = ${percent(addF32(1, bonus.raw), { decimals: 2, preserveNonzero: true })}${bonus.raw !== bonus.limited ? `, limited to ${percent(power, { decimals: 2, preserveNonzero: true })}` : ""}`,
      );
      for (const amount of evaluated)
        working.push(
          `${amount.scaledName}: ${number(amount.base)} × ${percent(power, { decimals: 2, preserveNonzero: true })} = ${number(amount.value.scaled)}, rounded`,
        );
      if (!mercenary) {
        working.push(
          `Melody Bonus: ${number(values.songs)} active songs = ${percent(melody, { decimals: 2, preserveNonzero: true })}`,
        );
        for (const amount of evaluated)
          working.push(
            `${amount.finalName}: ${number(amount.value.scaled)} × ${percent(addF32(1, melody), { decimals: 2, preserveNonzero: true })} = ${number(amount.value.total)}, rounded`,
          );
      }
      return {
        given: inputs.map((input) => describeInput(input, values[input.key])),
        result: `${number(evaluated[0].value.total)} starting damage and ${number(evaluated[1].value.total)} Hit Points restored before critical heals and the missing-Hit-Points cap`,
        working,
      };
    },
  };
}

// Source: server-scripts/TargetDamageSkill.cs:ApplyDamage; FrontalDamageSkill.cs:Apply; TargetProjectileSkill.cs:Apply — a Ranger's single-target and frontal melee lose the bow's Base Damage, a Rogue's single-target melee half the off-hand's (rounded up), and a player's bow shot the main-hand weapon's, each only while that weapon has durability.
/** The Base Damage deductions a damage formula applies for these casters. */
export function damageDeductions(
  skill: Pick<SkillDetailView, "skill_type" | "is_scroll">,
  casters: Caster[],
  kind: DamageFormulaKind,
): DamageDeduction[] {
  if (skill.is_scroll) return [];
  const playerClass = (classId: string) =>
    casters.some(
      (caster) => caster.kind === "player" && caster.classId === classId,
    );
  return [
    ...(playerClass("ranger") &&
    ["target_damage", "frontal_damage"].includes(skill.skill_type)
      ? (["bow"] as const)
      : []),
    ...(playerClass("rogue") && skill.skill_type === "target_damage"
      ? (["off_hand_half"] as const)
      : []),
    ...(kind === "ranged_player" ? (["main_hand"] as const) : []),
  ];
}

// Source: server-scripts/TargetDamageSkill.cs:ApplyDamage; TargetProjectileSkill.cs:Apply; FrontalDamageSkill.cs:Apply; AreaDamageSkill.cs:Apply; FrontalProjectilesSkill.cs:Apply — handler-specific character contribution and skill amount.
export function damageCalculation(
  skill: SkillDetailView,
  context: DamageContext,
  casters: Caster[],
): Calculation {
  const kind = context.formula;
  const mercenary = isMercenaryGroup(casters);
  if (kind === "bard_final_cadence" || kind === "bard_final_cadence_merc")
    return cadenceCalculation(skill, mercenary);
  if (kind === "manaburn") {
    const resourceStat =
      skill.skill_type === "target_projectile" ? "mana" : "rage";
    const resource = statName(resourceStat);
    const factor = resourceStat === "mana" ? 3 : 2;
    return {
      steps: [
        {
          name: "Damage",
          expression: `Current ${resource} × ${factor}`,
        },
      ],
      inputs: [situational("resource", `Current ${resource}`, 100)],
      example: (values) => ({
        given: [
          `${formatStat(resourceStat, values.resource)} current ${resource}`,
        ],
        result: `${number(values.resource * factor)} damage, which the target's defenses do not reduce`,
        working: [
          `Damage: ${formatStat(resourceStat, values.resource)} × ${factor} = ${number(values.resource * factor)}`,
        ],
      }),
    };
  }
  const other = kind === "monster_melee" || kind === "monster_magic";
  const statInputs = damageStatInputs(skill, kind);
  const magic = statInputs[0]?.key === MAGIC_DAMAGE.key;
  const weaponMagic = statInputs.length === 2;
  const dexterity = [
    "poison_rogue",
    "ranged_player",
    "ranged_player_frontal",
    "ranged_merc",
  ].includes(kind);
  const dexterityFactor =
    kind === "poison_rogue" ? POISON_DEXTERITY_SHARE : BOW_DEXTERITY_SHARE;
  const baseDamageDeductions = damageDeductions(skill, casters, kind);
  const subtractBow = baseDamageDeductions.includes("bow");
  const subtractOffhand = baseDamageDeductions.includes("off_hand_half");
  const subtractMelee = baseDamageDeductions.includes("main_hand");
  const scroll = skill.is_scroll;
  const multiplied =
    skill.skill_type !== "frontal_projectiles" &&
    hasNonZeroField(skill.damage_percent);
  // Source: server-scripts/TargetDamageSkill.cs:ApplyDamage — the rank multiplier applies only while it is above 0.
  const multiplierCanLapse =
    multiplied &&
    (atRank(skill.damage_percent!, 1) <= 0 ||
      atRank(skill.damage_percent!, skill.max_level) <= 0);
  // Source: server-scripts/PlayerSkills.cs:StartCast,UpdateChannel; TargetDamageSkill.cs:ApplyDamage — only a player channels; each pulse deals the full damage divided by the pulse count, and the first (damage mod pulses) pulses deal 1 more.
  const pulses = casters.every(
    (caster) => caster.kind === "player" || caster.kind === "any_player",
  )
    ? skill.channel_pulses
    : 0;
  const channeled = pulses > 1;
  // Source: server-scripts/FrontalProjectilesSkill.cs:Apply; ProjectileSkillEffect.cs:FixedUpdate — targets repeat until numberProjectiles is reached, and each projectile deals the full damage as a hit of its own.
  const projectiles = skill.number_projectiles;
  const volley = projectiles > 1;
  const totalName = channeled
    ? "Total Damage"
    : volley
      ? "Damage per Projectile"
      : "Starting Damage";
  const inputs = casterInputs(
    [
      ...casterRankInputs(skill.max_level, mercenary),
      ...(!scroll
        ? [
            ...statInputs,
            ...(dexterity ? [DEXTERITY] : []),
            ...(subtractBow
              ? [
                  {
                    ...situational("bowDamage", "Bow's Base Damage", 30),
                    phrase: "bow Base Damage",
                  },
                ]
              : []),
            ...(subtractOffhand
              ? [
                  {
                    ...situational(
                      "offhandDamage",
                      "Off-Hand Weapon's Base Damage",
                      31,
                    ),
                    phrase: "off-hand weapon Base Damage",
                  },
                ]
              : []),
            ...(subtractMelee
              ? [
                  {
                    ...situational(
                      "meleeDamage",
                      "Main-Hand Weapon's Base Damage",
                      30,
                    ),
                    phrase: "main-hand weapon Base Damage",
                  },
                ]
              : []),
          ]
        : []),
    ],
    mercenary,
  );
  const terms = [
    ...(!scroll
      ? [
          magic ? statName("spell_power") : statName("attack_power"),
          ...(weaponMagic ? [statName("attack_power")] : []),
          ...(dexterity ? ["Dexterity Contribution"] : []),
        ]
      : []),
    ...(skill.damage ? ["Skill Damage"] : []),
  ];
  const deductions = !scroll
    ? `${subtractBow ? " − bow Base Damage" : ""}${subtractOffhand ? " − Off-Hand Deduction" : ""}${subtractMelee ? " − main-hand weapon Base Damage" : ""}`
    : "";
  const arithmetic = `${terms.join(" + ") || "0"}${deductions}`;
  const operationCount =
    terms.length +
    (!scroll && subtractBow ? 1 : 0) +
    (!scroll && subtractOffhand ? 1 : 0) +
    (!scroll && subtractMelee ? 1 : 0);
  const combinedStep = multiplied && operationCount > 1;
  const flatOnly = !multiplied && scroll && !!skill.damage;
  const baseName = flatOnly ? totalName : "Skill Damage";
  const steps: CalculationStep[] = [
    ...(!scroll && dexterity
      ? [
          {
            name: "Dexterity Contribution",
            expression: `${percent(dexterityFactor, { decimals: 2, preserveNonzero: true })} of Dexterity above 0`,
            rounding: "nearest" as const,
          },
        ]
      : []),
    ...(!scroll && subtractOffhand
      ? [
          {
            name: "Off-Hand Deduction",
            expression: "Off-Hand Weapon's Base Damage × 50%",
            rounding: "up" as const,
          },
        ]
      : []),
    ...(skill.damage
      ? [
          {
            name: baseName,
            expression: describeRankScaling(
              skill.damage,
              skill.max_level,
              number,
            ),
          },
        ]
      : []),
    ...(combinedStep
      ? [{ name: "Combined Damage", expression: arithmetic }]
      : []),
    ...(multiplied
      ? [
          {
            name: "Damage %",
            expression: `${describeRankScaling(skill.damage_percent!, skill.max_level, (value) => percent(value, { decimals: 2, preserveNonzero: true }))}${multiplierCanLapse ? ". A Damage % of 0 or less is not applied" : ""}`,
          },
        ]
      : []),
    ...(!flatOnly
      ? [
          {
            name: totalName,
            expression: multiplied
              ? `${combinedStep ? "Combined Damage" : arithmetic} × Damage %${multiplierCanLapse ? ` when it is above 0. Otherwise use ${combinedStep ? "Combined Damage" : arithmetic}` : ""}`
              : arithmetic,
            ...(multiplied ? { rounding: "nearest" as const } : {}),
          },
        ]
      : []),
    ...(volley
      ? [
          {
            name: "Damage to a Single Target",
            expression: `${totalName} × ${projectiles}`,
          },
        ]
      : []),
    ...(channeled
      ? [
          {
            name: "Damage per Pulse",
            expression: `${totalName} ÷ ${pulses}, rounded down. Each point left over adds 1 to one pulse, starting with the first`,
          },
        ]
      : []),
  ];
  return {
    steps,
    ...(!other ? { inputs } : {}),
    example(values) {
      const fixedRank =
        other && casters[0]
          ? fixedCasterExampleRank(skill, casters[0])
          : undefined;
      if (
        other &&
        (fixedRank === undefined ||
          casters.some(
            (caster) => fixedCasterExampleRank(skill, caster) !== fixedRank,
          ))
      )
        throw new Error(`${skill.id} needs separate caster rank examples`);
      const rank = other ? fixedRank! : (values.rank ?? 1);
      const base = atRank(
        skill.damage ?? { base_value: 0, bonus_per_level: 0 },
        rank,
      );
      const multiplier = multiplied ? atRank(skill.damage_percent!, rank) : 0;
      const usesCharacter =
        !scroll &&
        (base > 0 ||
          (skill.skill_type !== "frontal_projectiles" && multiplier > 0));
      const main = usesCharacter
        ? other
          ? 200
          : magic
            ? values.magicDamage
            : values.damage
        : 0;
      const physical =
        usesCharacter && weaponMagic ? (other ? 200 : values.damage) : 0;
      const dex =
        usesCharacter && dexterity
          ? attributeShare(Math.max(0, values.dexterity), dexterityFactor)
          : 0;
      const offhand =
        usesCharacter && subtractOffhand
          ? ceilToInt(multiplyF32(values.offhandDamage, 0.5))
          : 0;
      const bow = usesCharacter && subtractBow ? values.bowDamage : 0;
      const melee = usesCharacter && subtractMelee ? values.meleeDamage : 0;
      const combined = main + physical + dex + base - offhand - bow - melee;
      const result =
        multiplier > 0 ? iround(multiplyF32(combined, multiplier)) : combined;
      const share = channeled ? Math.trunc(result / pulses) : result;
      const extra = channeled ? result % pulses : 0;
      const pulseDamage = Array.from(
        { length: channeled ? pulses : 0 },
        (_, index) => number(share + (index < extra ? 1 : 0)),
      );
      const numberTerms = [
        ...(!scroll
          ? [
              number(main),
              ...(weaponMagic ? [number(physical)] : []),
              ...(dexterity ? [number(dex)] : []),
            ]
          : []),
        ...(skill.damage ? [number(base)] : []),
      ];
      const numberArithmetic = `${numberTerms.join(" + ") || "0"}${!scroll && subtractBow ? ` − ${number(bow)}` : ""}${!scroll && subtractOffhand ? ` − ${number(offhand)}` : ""}${!scroll && subtractMelee ? ` − ${number(melee)}` : ""}`;
      const working = [
        ...(!scroll && dexterity && usesCharacter
          ? [
              `Dexterity Contribution: ${number(Math.max(0, values.dexterity))} × ${percent(dexterityFactor, { decimals: 2, preserveNonzero: true })} = ${number(dex)}, rounded`,
            ]
          : []),
        ...(!scroll && subtractOffhand && usesCharacter
          ? [
              `Off-Hand Deduction: ${number(values.offhandDamage)} × 50% = ${number(offhand)}, rounded up`,
            ]
          : []),
        ...(skill.damage
          ? rankWorkingLines(baseName, skill.damage, rank, number)
          : []),
        ...(combinedStep
          ? [`Combined Damage: ${numberArithmetic} = ${number(combined)}`]
          : []),
        ...(multiplied
          ? rankWorkingLines("Damage %", skill.damage_percent!, rank, (value) =>
              percent(value, { decimals: 2, preserveNonzero: true }),
            )
          : []),
        ...(multiplier > 0
          ? [
              `${totalName}: ${number(combined)} × ${percent(multiplier, { decimals: 2, preserveNonzero: true })} = ${number(result)}, rounded`,
            ]
          : !flatOnly && operationCount > 1
            ? [`${totalName}: ${numberArithmetic} = ${number(result)}`]
            : []),
        ...(volley
          ? [
              `Damage to a Single Target: ${number(result)} × ${projectiles} = ${number(result * projectiles)}`,
            ]
          : []),
        ...(channeled
          ? [
              extra > 0
                ? `Damage per Pulse: ${number(result)} ÷ ${pulses} = ${number(share)}, rounded down, plus 1 on the first ${extra === 1 ? "pulse" : `${extra} pulses`} = ${pulseDamage.join(", ")}`
                : `Damage per Pulse: ${number(result)} ÷ ${pulses} = ${number(share)}`,
            ]
          : []),
      ];
      return {
        given: other
          ? [
              `the caster's 200 ${magic ? statName("spell_power") : statName("attack_power")}${weaponMagic ? ` and 200 ${statName("attack_power")}` : ""}`,
              ...(casters.every((caster) => caster.kind === "familiar")
                ? ["level 50"]
                : []),
              ...((skill.damage?.bonus_per_level ?? 0) !== 0 ||
              (multiplied && skill.damage_percent!.bonus_per_level !== 0)
                ? [`rank ${rank}`]
                : []),
            ]
          : inputs.map((input) => describeInput(input, values[input.key])),
        result: channeled
          ? `Pulses deal ${pulseDamage.slice(0, -1).join(", ")} and ${pulseDamage.at(-1)} starting damage`
          : volley
            ? `${number(result)} starting damage per projectile, or ${number(result * projectiles)} when a single target takes all ${projectiles}`
            : `${number(result)} starting damage`,
        working,
      };
    },
  };
}

// Source: server-scripts/BardCharmSongSkill.cs:GetCharmedDamageMultiplier — GetCharmedDamageMultiplier clamps the Charisma-scaled charmedDamagePercent to at most 1.
export function charmDamageCalculation(skill: SkillDetailView): Calculation {
  return {
    steps: [
      {
        name: "Base Damage Share",
        expression: describeRankScaling(
          skill.charmed_damage_percent!,
          skill.max_level,
          (value) => percent(value, { decimals: 2, preserveNonzero: true }),
        ),
      },
      {
        name: "Song Power",
        expression: `100% + ${percent(SONG_POWER_PER_CHARISMA * (skill.charisma_power_bonus_multiplier ?? 1), { decimals: 2, preserveNonzero: true })} per point of Charisma above 0`,
        limit: `at most ${percent(1 + SONG_POWER_BONUS_CAP * (skill.charisma_power_bonus_multiplier ?? 1), { decimals: 2 })}`,
      },
      {
        name: "Charmed Monster's Damage",
        expression: "Base Damage Share × Song Power",
        limit: "at most 100% of its ordinary damage",
      },
    ],
    inputs: [...casterRankInputs(skill.max_level), CHARISMA],
    example(values) {
      const rank = values.rank ?? 1;
      const base = atRank(skill.charmed_damage_percent!, rank);
      const power = buffSongPower(
        values.charisma,
        skill.charisma_power_bonus_multiplier,
      );
      const share = skill.charisma_power_bonus_multiplier ?? 1;
      const bonus = bardBonus(values.charisma);
      const rawPower = addF32(1, multiplyF32(bonus.raw, share));
      const raw = multiplyF32(base, power);
      const result = clamp(raw, 0, 1);
      return {
        given: [
          ...(skill.max_level > 1 ? [`rank ${rank}`] : []),
          `${formatStat("charisma", values.charisma)} Charisma`,
        ],
        result: `The charmed monster deals ${percent(result, { decimals: 2, preserveNonzero: true })} of its ordinary damage`,
        working: [
          ...rankWorkingLines(
            "Base Damage Share",
            skill.charmed_damage_percent!,
            rank,
            (value) => percent(value, { decimals: 2, preserveNonzero: true }),
          ),
          `Song Power: 100% + ${number(Math.max(0, values.charisma))} × ${percent(SONG_POWER_PER_CHARISMA * share, { decimals: 2, preserveNonzero: true })} = ${percent(rawPower, { decimals: 2, preserveNonzero: true })}${bonus.raw > bonus.limited ? `, limited to ${percent(power, { decimals: 2, preserveNonzero: true })}` : ""}`,
          `Charmed Monster's Damage: ${percent(base, { decimals: 2, preserveNonzero: true })} × ${percent(power, { decimals: 2, preserveNonzero: true })} = ${percent(raw, { decimals: 2, preserveNonzero: true })}${raw !== result ? `, limited to ${percent(result, { decimals: 2, preserveNonzero: true })}` : ""}`,
        ],
      };
    },
  };
}
