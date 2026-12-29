// Source: server-scripts/Monster.cs:OnDeath — isHunt adds hunterLevel / 2 to the drop chance of items above Common quality.
// Both the input and result are fractions. Only non-boss hunt rolls use this bonus.
export function huntingBonus(skill: number) {
  return skill / 2;
}

export function huntingDropChance(
  base: number,
  quality: number | null,
  skill: number,
) {
  return Math.min(1, base + (Number(quality) > 0 ? huntingBonus(skill) : 0));
}
