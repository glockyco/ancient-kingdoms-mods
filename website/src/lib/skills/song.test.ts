import { expect, it } from "vitest";
import { songMultiplier, songRanks, songRankValue } from "./song.ts";
it("interpolates mercenary combat bonuses from rank one through thirty without extrapolating", () => {
  const points = [0.05, 0.08, 0.1];
  for (const [rank, value] of [
    [1, 0.01],
    [4, 0.01 + 0.04 / 3],
    [10, 0.05],
    [15, 0.065],
    [20, 0.08],
    [25, 0.09],
    [30, 0.1],
    [31, 0.1],
  ])
    expect(songRankValue(0.01, points, rank)).toBeCloseTo(value, 7);
});
it("separates spell haste from haste for both Bard casters", () => {
  const song = {
    is_mercenary_skill: true,
    mercenary_rank_bonuses: [0.05, 0.08, 0.1],
    mercenary_spell_haste_rank_bonuses: [0.06, 0.08, 0.1],
    charisma_power_bonus_multiplier: 0.7,
    spell_haste_charisma_multiplier: 0.5,
  };
  expect(songMultiplier(song, "spell_haste_bonus")).toBe(0.5);
  expect(songMultiplier(song, "haste_bonus")).toBe(0.7);
  expect(songRanks(song, "spell_haste_bonus")?.[0]).toBe(0.06);
  expect(songRanks(song, "haste_bonus")?.[0]).toBe(0.05);
  expect(
    songRanks({ ...song, is_mercenary_skill: false }, "haste_bonus"),
  ).toBeUndefined();
});
