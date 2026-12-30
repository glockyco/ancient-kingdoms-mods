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
  test("Retribution adds 120% of a player's Wisdom and 90% of a mercenary's, rounded", () => {
    expect(auraPower(aura("Retribution", 25, 25), 6, 131).total).toBe(
      150 + 157,
    );
    const mercenary = aura("Retribution", 10, 2, { is_mercenary_skill: true });
    expect(auraPower(mercenary, 30, 131).total).toBe(68 + 118);
  });

  test("Sanctuary counts only full steps of 20 Wisdom, or 25 for a mercenary", () => {
    expect(auraPower(aura("Sanctuary", 10, 10), 1, 49).total).toBe(12);
    const mercenary = aura("Sanctuary", 10, 10, { is_mercenary_skill: true });
    expect(auraPower(mercenary, 1, 49).total).toBe(11);
  });

  test("Devotion adds its percent per point of Wisdom", () => {
    const devotion = aura("Devotion", 2, 2, {
      paladin_aura_percent_per_wisdom: 0.005,
    });
    expect(auraPower(devotion, 5, 200).total).toBeCloseTo(11, 5);
  });

  test("the rate per point of Wisdom keeps enough digits to give the shown bonus", () => {
    const devotion = aura("Devotion", 1, 0.25, {
      is_mercenary_skill: true,
      paladin_aura_percent_per_wisdom: 0.006666667,
    });
    expect(
      auraCalculation(devotion).example!({ rank: 1, wisdom: 100 }).working,
    ).toContain("Wisdom Bonus: 100 × 0.00667% = 0.667%");
  });

  test("only a player's aura shows an empowered value", () => {
    const values = { rank: 1, wisdom: 100 };
    expect(
      auraCalculation(aura("Retribution", 25, 25)).example!(values).result,
    ).toBe("145 Reflected Damage, or 290 while empowered");
    expect(
      auraCalculation(aura("Retribution", 10, 2, { is_mercenary_skill: true }))
        .example!(values).result,
    ).toBe("100 Reflected Damage");
  });
});
