import { formatNumber } from "#lib/utils/format.ts";
import type {
  LinearValue,
  PaladinAuraKind,
  SkillDetailView,
} from "#lib/types/skills.ts";

/*
 * The Paladin rules the game keeps in code rather than in skill data. The
 * effect summary, the skill page and the combat page read them from here.
 */

// Source: server-scripts/PlayerSkills.cs:MaxConviction,GainConviction — Conviction stops at 5.
export const MAX_CONVICTION = 5;

// Source: server-scripts/Combat.cs:blockChance — an empowered Aura of Devotion adds 10% Block Chance to the Paladin alone.
export const AURA_BLOCK_CHANCE = 10;
// Source: server-scripts/PaladinAuraSkill.cs:Power — an empowered aura doubles Retribution, adds 50 to Sanctuary and 4 to Mercy.
export const AURA_RETRIBUTION_FACTOR = 2;
export const AURA_RESISTS = 50;
// Source: server-scripts/PlayerSkills.cs:RefreshPaladinAura — empowering Mercy also heals each recipient for 4% of its maximum Health.
export const AURA_MERCY_HEALING = 4;
// Source: server-scripts/PaladinAuraSkill.cs:WisdomBonus — Retribution adds 120% of the Paladin's Wisdom, a mercenary's 90%.
/** The share of the caster's Wisdom that Aura of Retribution adds to its damage. */
export function retributionWisdomShare(mercenary: boolean): number {
  return mercenary ? 0.9 : 1.2;
}
// Source: server-scripts/PaladinAuraSkill.cs:WisdomBonus — Sanctuary adds 1 for each full 20 Wisdom, a mercenary's for each full 25.
/** The Wisdom that raises each resist of Aura of Sanctuary by 1. */
export function sanctuaryWisdomPerPoint(mercenary: boolean): number {
  return mercenary ? 25 : 20;
}

/** What one point of Wisdom adds to an aura in percent points, such as 0.00667%. */
export function auraWisdomRate(percent: number): string {
  return `${formatNumber(percent, { decimals: 5 })}%`;
}

/** Divides, because 3 / 10 is 0.3 while 3 * 0.1 is not. */
function divided(value: LinearValue, divisor: number): LinearValue {
  return {
    base_value: value.base_value / divisor,
    bonus_per_level: value.bonus_per_level / divisor,
  };
}

// Source: server-scripts/PaladinDevotionSkill.cs:ResonanceSecondsPerRank; PaladinAuraSkill.cs:EmpowerDuration — each point of Divine Resonance's bonus lengthens empowering by 0.25s.
/** The seconds Divine Resonance adds to an empowered aura. */
export function resonanceSeconds(bonus: LinearValue): LinearValue {
  return divided(bonus, 4);
}

// Source: server-scripts/PaladinDevotionSkill.cs:OnConvictionSpent — each point spent cuts the cooldown by a tenth of Kindled Mercy's bonus, in seconds.
/** The seconds Kindled Mercy cuts from Lay on Hands per Conviction spent. */
export function kindledMercySeconds(bonus: LinearValue): LinearValue {
  return divided(bonus, 10);
}

/** A value a Paladin skill adds, as the skill page's effect list and rank table show it. */
export interface PaladinValue {
  label: string;
  value: LinearValue;
  unit: "" | "%" | "s";
}

export const AURA_LABELS: Record<
  PaladinAuraKind,
  Omit<PaladinValue, "value">
> = {
  Devotion: { label: "Critical Resist and Fear Resist", unit: "%" },
  Retribution: { label: "Reflected Damage", unit: "" },
  Sanctuary: { label: "Each Resist", unit: "" },
  Mercy: { label: "Healing Received", unit: "%" },
};

/** The rank-scaled values of a Paladin skill that no shared skill field holds. */
export function paladinValues(skill: SkillDetailView): PaladinValue[] {
  const values: PaladinValue[] = [];
  if (skill.paladin_aura_kind && skill.paladin_aura_strength) {
    values.push({
      ...AURA_LABELS[skill.paladin_aura_kind],
      value: skill.paladin_aura_strength,
    });
  }
  if (skill.paladin_beacon_healing_percent) {
    values.push({
      label: "Healing (% of Damage Dealt)",
      value: skill.paladin_beacon_healing_percent,
      unit: "%",
    });
  }
  if (skill.paladin_guardian_reduction) {
    values.push({
      label: "Damage Reduction",
      value: skill.paladin_guardian_reduction,
      unit: "%",
    });
  }
  if (skill.paladin_party_reduction) {
    values.push({
      label: "Direct Damage Reduction",
      value: skill.paladin_party_reduction,
      unit: "%",
    });
  }
  if (skill.paladin_afterglow_reduction) {
    values.push({
      label: "Direct Damage Reduction",
      value: {
        base_value: skill.paladin_afterglow_reduction,
        bonus_per_level: 0,
      },
      unit: "%",
    });
  }
  if (skill.paladin_sacrifice_share) {
    values.push({
      label: "Damage You Take for Allies",
      value: skill.paladin_sacrifice_share,
      unit: "%",
    });
  }
  const bonus = skill.paladin_devotion_bonus;
  if (bonus) {
    switch (skill.id) {
      case "divine_resonance":
        values.push({
          label: "Extra Empowered Time",
          value: resonanceSeconds(bonus),
          unit: "s",
        });
        break;
      case "kindled_mercy":
        values.push({
          label: "Cooldown Cut per Conviction Spent",
          value: kindledMercySeconds(bonus),
          unit: "s",
        });
        break;
      case "keeper_of_the_flame":
        values.push({
          label: "Healing You Recover",
          value: bonus,
          unit: "%",
        });
        break;
      case "vow_of_valor":
        values.push({
          label: "Extra Conviction Chance",
          value: bonus,
          unit: "%",
        });
        break;
      default:
        throw new Error(`No label for the Paladin passive ${skill.id}`);
    }
  }
  return values;
}
