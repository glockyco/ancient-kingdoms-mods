import type { Calculation } from "#lib/types/calculation.ts";
import { ceilToInt, divideF32 } from "#lib/calculation/unity-math.ts";
import { formatNumber } from "#lib/utils/format.ts";
import { situational } from "./inputs";

// Source: server-scripts/PlayerLooting.cs:UserCode_CmdTakeItem__Entity__Int32__Boolean — each nearby player receives the float-divided share rounded upward.
export function partyGold(): Calculation {
  return {
    steps: [
      {
        name: "Gold per Nearby Player",
        expression: "Gold Collected ÷ Nearby Party Players",
        rounding: "up",
      },
    ],
    inputs: [
      situational("gold", "Gold Collected", 100),
      { ...situational("members", "Nearby Party Players", 3), min: 1, max: 5 },
    ],
    example: ({ gold, members }) => {
      const share = ceilToInt(divideF32(gold, members));
      return {
        given: [
          `${formatNumber(gold)} gold collected`,
          `${members} nearby players`,
        ],
        result: `${formatNumber(share)} gold per nearby player`,
        working: [
          `Gold per Nearby Player: ${formatNumber(gold)} ÷ ${members} = ${formatNumber(share)} gold, rounded up`,
        ],
      };
    },
  };
}
