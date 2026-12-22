import {
  addF32,
  multiplyF32,
  divideF32,
  f32,
  clamp,
} from "#lib/calculation/unity-math.ts";
interface Song {
  is_mercenary_skill?: boolean;
  mercenary_rank_bonuses?: number[];
  mercenary_spell_haste_rank_bonuses?: number[];
  charisma_power_bonus_multiplier?: number;
  spell_haste_charisma_multiplier?: number;
}
// Source: server-scripts/BardSongSkill.cs:GetCombatPercentBonus — combat bonuses interpolate between song ranks, with separate spell haste values.
export function songRanks(skill: Song, key: string) {
  if (!skill.is_mercenary_skill) return;
  switch (key) {
    case "spell_haste_bonus":
      return skill.mercenary_spell_haste_rank_bonuses;
    case "accuracy_bonus":
    case "damage_percent_bonus":
    case "magic_damage_percent_bonus":
    case "haste_bonus":
      return skill.mercenary_rank_bonuses;
  }
}
export function songMultiplier(skill: Song, key: string) {
  return (
    (key === "spell_haste_bonus"
      ? skill.spell_haste_charisma_multiplier
      : undefined) ??
    skill.charisma_power_bonus_multiplier ??
    1
  );
}
export function songRankValue(base: number, points: number[], rank: number) {
  const [a, b, c] = points;
  const [start, end, t] =
    rank <= 10
      ? [base, a, divideF32(rank - 1, 9)]
      : rank <= 20
        ? [a, b, divideF32(rank - 10, 10)]
        : [b, c, divideF32(rank - 20, 10)];
  return addF32(start, multiplyF32(addF32(end, -f32(start)), clamp(t, 0, 1)));
}
