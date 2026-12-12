import { statName } from "#lib/stats.ts";
import type { Calculation } from "#lib/types/calculation.ts";
import { iround, multiplyF32 } from "#lib/calculation/unity-math.ts";
import { formatNumber } from "#lib/utils/format.ts";
import { MAX_HEALTH, MAX_MANA, situational } from "./inputs";

// Source: server-scripts/Player.cs:15832-15839,17023-17027; server-scripts/EnergyResource.cs:22-36 — XP fractions and resurrection resources round to even, restored Mana is capped independently.
export function deathRecovery(): Calculation {
  return {
    steps: [
      {
        name: "Remains XP Recovery",
        expression: "50% of XP Lost",
        rounding: "nearest",
      },
      {
        name: "Resurrection XP Recovery",
        expression: "75% of XP Lost",
        rounding: "nearest",
      },
      {
        name: `${statName("health")} After Resurrection`,
        expression: "60% of maximum Hit Points",
        rounding: "nearest",
      },
      {
        name: `${statName("mana")} After Resurrection`,
        expression: "20% of maximum Hit Points",
        rounding: "nearest",
        limit: "at most maximum Mana",
      },
    ],
    inputs: [
      situational("lostXp", "XP Lost on Death", 101),
      MAX_HEALTH,
      MAX_MANA,
    ],
    example: ({ lostXp, maxHealth, maxMana }) => {
      const remains = iround(multiplyF32(lostXp, 0.5));
      const resurrection = iround(multiplyF32(lostXp, 0.75));
      const health = iround(multiplyF32(maxHealth, 0.6));
      const uncappedMana = iround(multiplyF32(maxHealth, 0.2));
      const mana = Math.min(maxMana, uncappedMana);
      return {
        given: [
          `${formatNumber(lostXp)} XP lost`,
          `${formatNumber(maxHealth)} maximum Hit Points`,
          `${formatNumber(maxMana)} maximum Mana`,
        ],
        result: `${formatNumber(remains)} XP from remains, or ${formatNumber(resurrection)} XP, ${formatNumber(health)} Hit Points and ${formatNumber(mana)} Mana from Resurrection`,
        working: [
          `Remains XP Recovery: 50% × ${formatNumber(lostXp)} = ${formatNumber(remains)} XP, rounded`,
          `Resurrection XP Recovery: 75% × ${formatNumber(lostXp)} = ${formatNumber(resurrection)} XP, rounded`,
          `${statName("health")} After Resurrection: 60% × ${formatNumber(maxHealth)} = ${formatNumber(health)} Hit Points, rounded`,
          `${statName("mana")} After Resurrection: 20% × ${formatNumber(maxHealth)} = ${formatNumber(uncappedMana)} Mana, rounded${mana < uncappedMana ? `, limited to ${formatNumber(mana)} Mana` : ""}`,
        ],
      };
    },
  };
}
