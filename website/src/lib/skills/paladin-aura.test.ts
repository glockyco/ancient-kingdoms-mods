import { describe, expect, test } from "vitest";
import type { PaladinAuraKind, SkillDetailView } from "#lib/types/skills.ts";
import { auraCalculation, auraPower } from "./paladin-aura";

function aura(
  kind: PaladinAuraKind,
  base: number,
  perRank: number,
  overrides: Partial<SkillDetailView> = {},
): SkillDetailView {
  return {
    paladin_aura_kind: kind,
    paladin_aura_strength: { base_value: base, bonus_per_level: perRank },
    paladin_aura_percent_per_wisdom: 0,
    is_mercenary_skill: false,
    max_level: 6,
    ...overrides,
  } as SkillDetailView;
}

// Source: server-scripts/PaladinAuraSkill.cs:Power,WisdomBonus.
describe("aura power", () => {
  test("a player's Retribution adds all Wisdom, a mercenary's 75% rounded to even", () => {
    expect(auraPower(aura("Retribution", 25, 25), 6, 130).total).toBe(280);
    const mercenary = aura("Retribution", 10, 2, { is_mercenary_skill: true });
    expect(auraPower(mercenary, 30, 130).total).toBe(68 + 98);
  });

  test("Sanctuary counts only full steps of 25 Wisdom", () => {
    expect(auraPower(aura("Sanctuary", 10, 10), 1, 49).total).toBe(11);
  });

  test("Devotion adds its percent per point of Wisdom", () => {
    const devotion = aura("Devotion", 2, 2, {
      paladin_aura_percent_per_wisdom: 0.005,
    });
    expect(auraPower(devotion, 5, 200).total).toBeCloseTo(11, 5);
  });

  test("only a player's aura shows an empowered value", () => {
    const values = { rank: 1, wisdom: 100 };
    expect(
      auraCalculation(aura("Retribution", 25, 25)).example!(values).result,
    ).toBe("125 Reflected Damage, or 250 while empowered");
    expect(
      auraCalculation(aura("Retribution", 10, 2, { is_mercenary_skill: true }))
        .example!(values).result,
    ).toBe("85 Reflected Damage");
  });
});
