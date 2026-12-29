import { statName } from "#lib/stats.ts";
import type { Calculation } from "#lib/types/calculation.ts";
import {
  ATTRIBUTE_RATES,
  attributeShare,
  perPoint,
} from "#lib/calculation/attribute-rules.ts";
import { iround, multiplyF32 } from "#lib/calculation/unity-math.ts";
import { CLASSES, RACES, veteranMultiplier } from "#lib/utils/merc-stats.ts";
import type { ClassResult, Curves } from "#lib/utils/merc-stats.ts";
import { formatNumber, formatPercent } from "#lib/utils/format.ts";

// Source: server-scripts/Player.cs:UserCode_CmdBuyMercenary__Int32__Int64__String__Boolean,UserCode_CmdReloadMercenary__Int32__String__Boolean__String__String__String__String__String__Single__Single__Int32__MercenaryLoadouts__String__Int32__String__Int32__String__Int32__String__Int32__Boolean__Boolean__Boolean__Boolean__Boolean__Boolean,UpdateMercStatsByLevel; server-scripts/Health.cs:MaxBeforeRealmScaling; server-scripts/Mana.cs:max; server-scripts/Strength.cs:GetDamageBonus; server-scripts/Intelligence.cs:GetMagicDamageBonus — saved multipliers and shared combat rolls combine with current attributes and veteran totals.
export function mercenaryStats(
  result: ClassResult,
  level: number,
  veteran: number,
  curves: Curves,
  race: string,
): Calculation {
  const cls = result.cls;
  const row = result.rows.find((entry) => entry.race === race)!;
  const bands = RACES[race];
  const healthMultiplier = veteranMultiplier(bands.hp[0], veteran);
  const scaledHealth = iround(multiplyF32(result.hpCurve, healthMultiplier));
  const manaMultiplier = veteranMultiplier(bands.mana[0], veteran);
  const scaledMana = iround(multiplyF32(result.manaCurve, manaMultiplier));
  const spellBonus = attributeShare(
    result.attrs.INT,
    perPoint("spell_power", "intelligence"),
  );
  const combatCeiling = iround(multiplyF32(level, bands.bc));
  const curve = curves[CLASSES[cls].type];
  return {
    steps: [
      {
        name: statName("constitution"),
        expression: `Current level ÷ ${CLASSES[cls].div.CON} for ${cls}`,
        rounding: "down",
      },
      {
        name: statName("intelligence"),
        expression: `Current level ÷ ${CLASSES[cls].div.INT} for ${cls}`,
        rounding: "down",
      },
      {
        name: statName("strength"),
        expression: `Current level ÷ ${CLASSES[cls].div.STR} for ${cls}`,
        rounding: "down",
      },
      {
        name: `Base ${statName("health")}`,
        expression: `Level 1 Hit Points for ${cls} + Hit Points gained per level × (current level − 1)`,
      },
      ...(result.hasMana
        ? [
            {
              name: `Base ${statName("mana")}`,
              expression: `Level 1 Mana for ${cls} + Mana gained per level × (current level − 1)`,
            },
          ]
        : []),
      {
        name: `${statName("health")} Hire Roll`,
        expression: `Random percentage between ${formatPercent(bands.hp[0], { decimals: 2, preserveNonzero: true })} and ${formatPercent(bands.hp[1], { decimals: 2, preserveNonzero: true })}, saved when hired`,
      },
      ...(result.hasMana
        ? [
            {
              name: `${statName("mana")} Hire Roll`,
              expression: `Random percentage between ${formatPercent(bands.mana[0], { decimals: 2, preserveNonzero: true })} and ${formatPercent(bands.mana[1], { decimals: 2, preserveNonzero: true })}, saved when hired`,
            },
          ]
        : []),
      {
        name: `${statName("health")} Scaling Percentage`,
        expression: "Hit Points Hire Roll + 0.25% × Total Veteran Points",
      },
      ...(result.hasMana
        ? [
            {
              name: `${statName("mana")} Scaling Percentage`,
              expression: "Mana Hire Roll + 0.25% × Total Veteran Points",
            },
          ]
        : []),
      {
        name: `Scaled ${statName("health")}`,
        expression: "Base Hit Points × Hit Points Scaling Percentage",
        rounding: "nearest",
      },
      ...(result.hasMana
        ? [
            {
              name: `Scaled ${statName("mana")}`,
              expression: "Base Mana × Mana Scaling Percentage",
              rounding: "nearest" as const,
            },
          ]
        : []),
      {
        name: statName("health"),
        expression: `Scaled Hit Points + ${ATTRIBUTE_RATES.healthPerConstitution} × Constitution`,
      },
      ...(result.hasMana
        ? [
            {
              name: statName("mana"),
              expression: `Scaled Mana + ${ATTRIBUTE_RATES.manaPerIntelligence} × Intelligence`,
            },
          ]
        : []),
      {
        name: "Highest Combat Hire Roll",
        expression: `Round (hiring level × ${formatPercent(bands.bc, { decimals: 2, preserveNonzero: true })} for ${race}), then subtract 1`,
      },
      {
        name: "Combat Hire Roll",
        expression:
          "Random whole number from 0 through the Highest Combat Hire Roll, saved when hired",
      },
      {
        name: statName("attack_power"),
        expression: "Combat Hire Roll + Total Veteran Points + Strength",
      },
      {
        name: `${statName("intelligence")} Contribution`,
        expression: `${ATTRIBUTE_RATES.spellPowerPerIntelligence} of Intelligence`,
        rounding: "nearest",
      },
      {
        name: statName("spell_power"),
        expression:
          "Combat Hire Roll + Total Veteran Points + Intelligence Contribution",
      },
    ],
    example: () => ({
      given: [
        `${race} ${cls} (class and race from Hiring odds & cost), level ${level}, ${veteran} total veteran points`,
        `Lowest Hit Points${result.hasMana ? " and Mana" : ""} hire rolls and a combat hire roll of 0`,
        "No equipment",
      ],
      result: `${formatNumber(row.hp![0])} maximum Hit Points${row.mana ? `, ${formatNumber(row.mana[0])} maximum Mana` : ""}, ${formatNumber(row.atk![0])} Attack Power and ${formatNumber(row.spell![0])} Spell Power`,
      working: [
        `${statName("constitution")}: ${level} ÷ ${CLASSES[cls].div.CON} = ${result.attrs.CON}, rounded down`,
        `${statName("intelligence")}: ${level} ÷ ${CLASSES[cls].div.INT} = ${result.attrs.INT}, rounded down`,
        `${statName("strength")}: ${level} ÷ ${CLASSES[cls].div.STR} = ${result.attrs.STR}, rounded down`,
        `Base ${statName("health")}: ${formatNumber(curve.hp_base)} + ${formatNumber(curve.hp_per)} × (${level} − 1) = ${formatNumber(result.hpCurve)}`,
        ...(result.hasMana
          ? [
              `Base ${statName("mana")}: ${formatNumber(curve.mana_base)} + ${formatNumber(curve.mana_per)} × (${level} − 1) = ${formatNumber(result.manaCurve)}`,
            ]
          : []),
        `${statName("health")} Hire Roll: lowest allowed percentage = ${formatPercent(bands.hp[0], { decimals: 2, preserveNonzero: true })}`,
        ...(result.hasMana
          ? [
              `${statName("mana")} Hire Roll: lowest allowed percentage = ${formatPercent(bands.mana[0], { decimals: 2, preserveNonzero: true })}`,
            ]
          : []),
        `${statName("health")} Scaling Percentage: ${formatPercent(bands.hp[0], { decimals: 2, preserveNonzero: true })} + 0.25% × ${veteran} = ${formatPercent(healthMultiplier, { decimals: 2, preserveNonzero: true })}`,
        ...(result.hasMana
          ? [
              `${statName("mana")} Scaling Percentage: ${formatPercent(bands.mana[0], { decimals: 2, preserveNonzero: true })} + 0.25% × ${veteran} = ${formatPercent(manaMultiplier, { decimals: 2, preserveNonzero: true })}`,
            ]
          : []),
        `Scaled ${statName("health")}: ${formatNumber(result.hpCurve)} × ${formatPercent(healthMultiplier, { decimals: 2, preserveNonzero: true })} = ${formatNumber(scaledHealth)}, rounded`,
        ...(result.hasMana
          ? [
              `Scaled ${statName("mana")}: ${formatNumber(result.manaCurve)} × ${formatPercent(manaMultiplier, { decimals: 2, preserveNonzero: true })} = ${formatNumber(scaledMana)}, rounded`,
            ]
          : []),
        `${statName("health")}: ${formatNumber(scaledHealth)} + ${ATTRIBUTE_RATES.healthPerConstitution} × ${result.attrs.CON} = ${formatNumber(row.hp![0])}`,
        ...(result.hasMana
          ? [
              `${statName("mana")}: ${formatNumber(scaledMana)} + ${ATTRIBUTE_RATES.manaPerIntelligence} × ${result.attrs.INT} = ${formatNumber(row.mana![0])}`,
            ]
          : []),
        `Highest Combat Hire Roll: round (${level} × ${formatPercent(bands.bc, { decimals: 2, preserveNonzero: true })}) − 1 = ${combatCeiling - 1}`,
        `Combat Hire Roll: chosen within 0 through ${combatCeiling - 1} = 0`,
        `${statName("attack_power")}: 0 + ${veteran} + ${result.attrs.STR} = ${formatNumber(row.atk![0])}`,
        `${statName("intelligence")} Contribution: ${ATTRIBUTE_RATES.spellPowerPerIntelligence} × ${result.attrs.INT} = ${spellBonus}, rounded`,
        `${statName("spell_power")}: 0 + ${veteran} + ${spellBonus} = ${formatNumber(row.spell![0])}`,
      ],
    }),
  };
}

// Source: server-scripts/Player.cs:UserCode_CmdBuyMercenary__Int32__Int64__String__Boolean — race selection precedes independent resource rolls and the shared combat roll. Repeated-hire expectations are derived from those probabilities.
export function mercenaryHiringOdds(
  raceChance: number,
  statChance: number,
  price: number,
): Calculation {
  const chance = raceChance * statChance;
  const hires = chance > 0 ? 1 / chance : Number.POSITIVE_INFINITY;
  const roundedHires = Number(hires.toFixed(1));
  const roundedGold = Math.round(hires * price);
  return {
    steps: [
      {
        name: "Qualifying Hire Chance",
        expression:
          "Chance of getting your chosen race × chance of meeting all your stat minimums",
      },
      { name: "Expected Hires", expression: "1 ÷ Qualifying Hire Chance" },
      {
        name: "Expected Gold",
        expression: "Gold per hire ÷ Qualifying Hire Chance",
      },
    ],
    note: "Expected hires and gold are averages, not guarantees. The calculator uses your unrounded chance per hire, then rounds the displayed chances and averages.",
    example: () => ({
      given: [
        `${formatPercent(raceChance, { decimals: 2, preserveNonzero: true })} chance of your chosen race`,
        `${formatPercent(statChance, { decimals: 2, preserveNonzero: true })} chance of meeting all your stat minimums`,
        `${formatNumber(price)} gold per hire`,
      ],
      result:
        chance > 0
          ? `${formatPercent(chance, { decimals: 2, preserveNonzero: true })} chance per hire, averaging about ${formatNumber(roundedHires)} ${roundedHires === 1 ? "hire" : "hires"} and about ${formatNumber(roundedGold)} gold`
          : "No qualifying hire from these choices",
      working: [
        `Qualifying Hire Chance: ${formatPercent(raceChance, { decimals: 2, preserveNonzero: true })} × ${formatPercent(statChance, { decimals: 2, preserveNonzero: true })} = ${formatPercent(chance, { decimals: 2, preserveNonzero: true })}`,
        ...(chance > 0
          ? [
              `Expected Hires: 1 ÷ unrounded Qualifying Hire Chance ≈ ${formatNumber(roundedHires)}`,
              `Expected Gold: ${formatNumber(price)} ÷ unrounded Qualifying Hire Chance ≈ ${formatNumber(roundedGold)} gold`,
            ]
          : [
              "Expected Hires: 1 ÷ 0% = no finite expectation",
              `Expected Gold: ${formatNumber(price)} ÷ 0% = no finite expectation`,
            ]),
      ],
    }),
  };
}
