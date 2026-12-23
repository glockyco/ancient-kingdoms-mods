import type { GatheringOdds } from "#lib/acquisition/gathering.ts";
import { formatPercent, formatRange } from "./format";

export function gatheringPercent(value: number | null): string {
  if (value === null) return "Unknown";
  if (value > 0 && value < 0.0005) return "under 0.1%";
  if (value < 1 && value >= 0.9995) return "over 99.9%";
  return formatPercent(value, { decimals: 1, trailingZeros: true });
}
export function gatheringRange(min: number | null, max: number | null) {
  if (min === null || max === null) return "Unknown";
  const low = gatheringPercent(min),
    high = gatheringPercent(max);
  return low === high ? low : formatRange(low, high);
}
export function gatheringLabel(odds: GatheringOdds) {
  switch (odds.kind) {
    case "fishing":
      return gatheringRange(odds.min, odds.max) + " per cast";
    case "radiant":
      return (
        gatheringRange(odds.min, odds.max) +
        ` per attempt at ${formatRange(0, "100%")} Radiant Seeker`
      );
    case "fixed":
      return gatheringPercent(odds.attempt) + " per attempt";
    default: {
      const setup =
        odds.kind === "mining" ? "0% Mining, Common pickaxe" : "0% Herbalism";
      const attempt = odds.qualified
        ? gatheringPercent(odds.attempt) + " per attempt"
        : "Cannot attempt";
      return (
        attempt +
        " (" +
        setup +
        "). " +
        gatheringPercent(odds.reward) +
        " on success."
      );
    }
  }
}
