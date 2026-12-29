import type { Calculation } from "#lib/types/calculation.ts";
import {
  addF32,
  ceilToInt,
  divideF32,
  f32,
  iround,
  multiplyF32,
} from "#lib/calculation/unity-math.ts";
import { formatNumber, formatPercent, formatRange } from "#lib/utils/format.ts";
import {
  situational,
  TOTAL_VETERAN_POINTS,
  TOTAL_VETERAN_POINTS_NOTE,
} from "./inputs";

// Source: server-scripts/Experience.cs:_max,deathLossPercent,lateGameExperienceStartLevel,lateGameExperienceGrowth,GetRequiredExperience; server-scripts/ExponentialLong.cs:Get — level costs use float powers and nearest-even rounding.
export function levelExperience(costs: readonly number[]): Calculation {
  return {
    steps: [
      {
        name: `XP to Next Level, Levels ${formatRange(1, 40)}`,
        expression: "78 XP × (125.8% to the power of (your level − 1))",
        rounding: "nearest",
      },
      {
        name: `XP to Next Level, Levels ${formatRange(41, 49)}`,
        expression: `${formatNumber(602060)} XP (the level 40 requirement) × (118% to the power of (your level − 40))`,
        rounding: "nearest",
      },
    ],
    inputs: [
      {
        ...situational("level", "Your Level", 20),
        min: 1,
        max: 49,
        remember: true,
      },
    ],
    example: ({ level }) => ({
      given: [`Level ${level}`],
      result: `${formatNumber(costs[level - 1])} XP to level ${level + 1}`,
      working: [
        level <= 40
          ? `XP to next level: 78 × (125.8% to the power of ${level - 1}) = ${formatNumber(costs[level - 1])} XP, rounded`
          : `XP to next level: ${formatNumber(costs[39])} × (118% to the power of ${level - 40}) = ${formatNumber(costs[level - 1])} XP, rounded`,
      ],
    }),
  };
}

// Source: server-scripts/Experience.cs:max; server-scripts/PlayerSkills.cs:GetTotalVeteranPoints — the maximum-level bar grows with unspent veteran points plus learned base ranks.
export function veteranExperience(): Calculation {
  return {
    note: TOTAL_VETERAN_POINTS_NOTE,
    steps: [
      {
        name: "Next Veteran Point",
        expression: `${formatNumber(1_000_000)} XP + ${formatNumber(20_000)} XP × Total Veteran Points`,
      },
    ],
    inputs: [
      {
        ...TOTAL_VETERAN_POINTS,
        max: 199,
      },
    ],
    example: ({ veteran }) => ({
      given: [`${veteran} total veteran points`],
      result: `${formatNumber(1_000_000 + veteran * 20_000)} XP for the next point`,
      working: [
        `Next Veteran Point: ${formatNumber(1_000_000)} + ${formatNumber(20_000)} × ${veteran} = ${formatNumber(1_000_000 + veteran * 20_000)} XP`,
      ],
    }),
  };
}

const LOWER_LEVEL_REWARDS = [
  1, 0.99, 0.97, 0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.25, 0.2, 0.15, 0.14,
  0.13, 0.12, 0.11, 0.1, 0.08, 0.05,
];
// Source: server-scripts/Experience.cs:BalanceExperienceReward,CalculateExperienceShare — divide and round up before balancing, then round the party bonus separately.
export function evaluateKillExperience(
  base: number,
  level: number,
  monsterLevel: number,
  members: number,
  dungeon: boolean,
) {
  const gap = level - monsterLevel;
  const multiplier =
    gap > 20
      ? 0
      : gap < 0
        ? addF32(1, multiplyF32(Math.min(-gap, 10), 0.05))
        : f32(LOWER_LEVEL_REWARDS[gap]);
  const share = ceilToInt(divideF32(base, members));
  const adjustedMultiplier =
    gap > 20 ? 0 : dungeon ? addF32(multiplier, 0.1) : multiplier;
  const roundedShare = iround(multiplyF32(share, adjustedMultiplier));
  const balanced = gap > 20 ? 0 : Math.max(1, roundedShare);
  const bonus =
    members > 1
      ? iround(multiplyF32(balanced, multiplyF32(members - 1, 1.25)))
      : 0;
  return {
    share,
    multiplier: adjustedMultiplier,
    roundedShare,
    balanced,
    bonus,
    total: balanced + bonus,
  };
}

// Source: server-scripts/Experience.cs:BalanceExperienceReward,CalculateExperienceShare; server-scripts/Monster.cs:OnDeath — nearby party players share XP using their highest level, with the 20-level cutoff before the dungeon bonus.
export function killExperience(): Calculation {
  return {
    steps: [
      {
        name: "Base Share",
        expression:
          "Monster's base XP ÷ nearby party players, including dead players",
        rounding: "up",
      },
      {
        name: "Level Adjustment",
        expression:
          "Use the highest-level nearby party player to find the level-difference percentage. In a dungeon, add 10% to that percentage unless the monster is more than 20 levels lower",
      },
      {
        name: "Adjusted Share",
        expression: "Base Share × Level Adjustment",
        rounding: "nearest",
        limit:
          "0 XP if the monster is more than 20 levels lower, otherwise at least 1 XP",
      },
      {
        name: "Party Bonus",
        expression: "Adjusted Share × 125% × other nearby party players",
        rounding: "nearest",
      },
      {
        name: "XP per Living Player",
        expression: "Adjusted Share + Party Bonus",
      },
    ],
    inputs: [
      situational("baseXp", "Monster's Base XP", 1000),
      {
        ...situational(
          "level",
          "Highest Level Among Nearby Party Players (Your Level When Alone)",
          20,
        ),
        min: 1,
        max: 50,
      },
      { ...situational("monsterLevel", "Monster Level", 20), min: 1, max: 100 },
      { ...situational("members", "Nearby Party Players", 3), min: 1, max: 5 },
      {
        ...situational("dungeon", "Inside a Dungeon", 0),
        max: 1,
        choices: [
          { value: 0, label: "No" },
          { value: 1, label: "Yes" },
        ],
      },
    ],
    example: ({ baseXp, level, monsterLevel, members, dungeon }) => {
      const result = evaluateKillExperience(
        baseXp,
        level,
        monsterLevel,
        members,
        dungeon === 1,
      );
      const levelShare = dungeon
        ? addF32(result.multiplier, -0.1)
        : result.multiplier;
      return {
        given: [
          `${formatNumber(baseXp)} base XP`,
          `Highest nearby party level ${level}, monster level ${monsterLevel}`,
          `${members} nearby party players`,
          dungeon ? "Dungeon" : "Outside a dungeon",
        ],
        result: `${formatNumber(result.total)} XP per living player before Double XP and Forgotten Altar bonuses`,
        working: [
          `Base Share: ${formatNumber(baseXp)} ÷ ${members} = ${formatNumber(result.share)} XP, rounded up`,
          level - monsterLevel > 20
            ? "Level Adjustment: monster more than 20 levels lower = 0%, no XP"
            : `Level Adjustment: ${dungeon ? `${formatPercent(levelShare, { decimals: 2 })} for the level difference + 10% for a dungeon` : `percentage for level ${level} against monster level ${monsterLevel}`} = ${formatPercent(result.multiplier, { decimals: 2, preserveNonzero: true })}`,
          `Adjusted Share: ${formatNumber(result.share)} × ${formatPercent(result.multiplier, { decimals: 2, preserveNonzero: true })} = ${formatNumber(result.roundedShare)} XP, rounded${result.balanced !== result.roundedShare ? (level - monsterLevel > 20 ? ", limited to 0 XP by the 20-level cutoff" : ", limited to 1 XP") : ""}`,
          `Party Bonus: ${formatNumber(result.balanced)} × 125% × ${members - 1} = ${formatNumber(result.bonus)} XP, rounded`,
          `XP per Living Player: ${formatNumber(result.balanced)} + ${formatNumber(result.bonus)} = ${formatNumber(result.total)} XP`,
        ],
      };
    },
  };
}

// Source: server-scripts/Experience.cs:Death; server-scripts/Player.cs:OnDeath — round 10% of the bar requirement, then cap by current XP.
export function deathExperience(): Calculation {
  return {
    steps: [
      {
        name: "Death Penalty",
        expression: "10% of your current experience bar's requirement",
        rounding: "nearest",
      },
      {
        name: "XP Lost",
        expression: "Death Penalty",
        limit: "at most your current XP progress",
      },
    ],
    inputs: [
      situational("requiredXp", "Current Bar's XP Requirement", 60650),
      situational("currentXp", "Current XP Progress", 10000),
    ],
    example: ({ requiredXp, currentXp }) => {
      const penalty = iround(multiplyF32(requiredXp, 0.1));
      const lost = Math.min(penalty, currentXp);
      return {
        given: [
          `${formatNumber(requiredXp)} XP to next level or veteran point`,
          `${formatNumber(currentXp)} current XP`,
        ],
        result: `${formatNumber(lost)} XP lost`,
        working: [
          `Death Penalty: 10% × ${formatNumber(requiredXp)} = ${formatNumber(penalty)} XP, rounded`,
          `XP Lost: smaller of ${formatNumber(penalty)} and ${formatNumber(currentXp)} = ${formatNumber(lost)} XP`,
        ],
      };
    },
  };
}
