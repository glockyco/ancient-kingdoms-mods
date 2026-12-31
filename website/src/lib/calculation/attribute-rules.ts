import { STATS, type StatId } from "#lib/generated/stat-vocabulary.ts";
import { formatPercent as rate } from "#lib/calculation/format.ts";
import { iround, multiplyF32 } from "#lib/calculation/unity-math.ts";
import { formatNumber as number } from "#lib/utils/format.ts";

/*
 * What attributes and Wild Strike add, for the calculations and for the prose that states
 * the same values. A value belongs here when two or more files state it. A value that one
 * file states stays beside its citation there.
 */

/** What one point of a stat adds to another stat, from the exported stat catalog. */
export function perPoint(stat: StatId, of: StatId): number {
  const term = STATS[stat].perPointOf.find((entry) => entry.stat === of);
  if (!term) throw new Error(`${of} adds nothing to ${stat}`);
  return term.amount;
}

/** A share of an attribute, rounded as the game rounds it. */
export const attributeShare = (attribute: number, share: number): number =>
  iround(multiplyF32(attribute, share));

// Source: server-scripts/Wisdom.cs:GetHealBonus,GetHealingPerSecondBuffBonus — direct heals add 0.3% per point and short heal-over-time buffs 0.4%, both up to 500%, and player Rangers triple Wisdom for direct heals.
/** The share of a direct heal each point of the healer's Wisdom adds. */
export const WISDOM_DIRECT_HEAL_SHARE = 0.003;
/** The share of a short heal-over-time buff each attribute point adds. */
export const WISDOM_HEAL_OVER_TIME_SHARE = 0.004;
/** The highest share the Wisdom bonus adds to a heal. */
export const WISDOM_HEAL_CAP = 5;
/** A player Ranger's Wisdom and Intelligence count three times for heals and targeted buffs. */
export const RANGER_ATTRIBUTE_MULTIPLIER = 3;
// Source: server-scripts/AreaBuffSkill.cs:TryApplyBuff — a relic's area buff uses the caster's level times 10 as its attribute.
/** Attribute points that each character level counts for in a relic's area buff. */
export const RELIC_ATTRIBUTE_PER_LEVEL = 10;

// Source: server-scripts/Wisdom.cs:MaxHealthBuffBonus,DefenseBuffBonus,ResistanceBuffBonus,GetHealingPerSecondBuffBonus; Combat.cs:DealDamageAt; BuffSkill.cs:GetWardAttributeBonus,wardBonusPerWisdom; Buff.cs:damageBonus,magicDamageBonus — each point adds 15% to Armor Class and resists, 2 to maximum Health and, unless the skill sets another share, to Ward, 75% to a damage shield, 0.4% or 30% to healing over time, and 1 to Leadership's damage bonuses.
/** What each point of the buff attribute adds to an effect. */
export const BUFF_SHARES = {
  armorClass: 0.15,
  resist: 0.15,
  health: 2,
  ward: 2,
  shield: 0.75,
  shortHeal: WISDOM_HEAL_OVER_TIME_SHARE,
  longHeal: 0.3,
  leadership: 1,
};
/** What each point of Wisdom adds to the Ward of Aegis of Light, the only skill with its own share. */
export const AEGIS_WARD_SHARE = 2.5;
// Source: server-scripts/BuffSkill.cs:UsesWisdomForDefensiveBonuses; Wisdom.cs:MaxHealthBuffBonus,DefenseBuffBonus,ResistanceBuffBonus — Wisdom-scaled targeted buffs and ordinary area buffs add 1.6 maximum Health, 12% Armor Class and 13.5% of each resist per point, while Intelligence, Charisma, scroll, relic and mercenary buffs keep 2 and 15%.
/** What each point of Wisdom adds instead when the buff is Wisdom-scaled. */
export const WISDOM_BUFF_SHARES = {
  armorClass: 0.12,
  resist: 0.135,
  health: 1.6,
};

// Source: server-scripts/Buff.cs:defenseBonus,ResistanceBonus,damageBonus,magicDamageBonus — debuffs add these shares of their attribute to a reduction, and only physical debuffs add 50% to an Armor Class reduction.
/** What each point of the debuff attribute adds to a reduction. */
export const DEBUFF_SHARES = {
  physicalArmorClass: 0.5,
  armorClass: 0.4,
  resist: 0.4,
  power: 0.5,
};

// Source: server-scripts/BuffSkill.cs:damageOverTimeBonusPerIntelligencePoint,GetDamageOverTimeAttributeBonus — melee effects add 50% of Strength, poison and disease without Intelligence scaling 150% of Dexterity, and others the skill's share of Intelligence, which is 125% unless the skill sets another.
/** What each attribute point adds to a tick of damage over time. */
export const DAMAGE_OVER_TIME_SHARES = {
  strength: 0.5,
  dexterity: 1.5,
  intelligence: 1.25,
};

// Source: server-scripts/Dexterity.cs:GetRangedAttackBonusPerPoint,GetPoisonDamageBonusPerPoint — Dexterity adds 150% to bow damage and 250% to a Rogue's poison attacks.
/** The share of Dexterity that bow attacks add to Attack Power. */
export const BOW_DEXTERITY_SHARE = 1.5;
/** The share of Dexterity that a Rogue's poison attacks add to Attack Power. */
export const POISON_DEXTERITY_SHARE = 2.5;

// Source: server-scripts/uMMORPG.Scripts.PlayerAttributes/Charisma.cs:GetBardPowerMultiplier; BardCharmSongSkill.cs:GetCharmResistChance — each point adds 0.1% song power up to 200%, and subtracts 0.02% from the chance to resist a charm.
/** The song power each point of the Bard's Charisma adds. */
export const SONG_POWER_PER_CHARISMA = 0.001;
/** The highest bonus song power adds on top of 100%. */
export const SONG_POWER_BONUS_CAP = 2;
/** What each point of the Bard's Charisma subtracts from the chance to resist a charm. */
export const CHARM_RESIST_PER_CHARISMA = 0.0002;

// Source: server-scripts/uMMORPG.Scripts.PlayerAttributes/Charisma.cs:GetDiscountPurchaseBonus,GetIncreaseSellBonus; UINpcTrading.cs:CalculatePurchaseItemPrice; PlayerNpcTrading.cs:CalculateSellItemPrice,CalculateRepairItemPrice — each point changes a price by 0.2%, up to 25% for purchases and sales and 50% for repairs.
/** The share of a merchant's price that each point of Charisma changes. */
export const PRICE_CHANGE_PER_CHARISMA = 0.002;
/** The largest Charisma discount on a purchase and bonus on a sale. */
export const MAX_TRADE_CHANGE = 0.25;
/** The largest Charisma discount on a repair. */
export const MAX_REPAIR_DISCOUNT = 0.5;

// Source: server-scripts/DamageSkill.cs:GetWildStrikeDamageBonus — the empowered auto attack deals 20% more damage per buff rank.
/** The share of an auto attack's damage that each Wild Strike rank adds. */
export const WILD_STRIKE_SHARE_PER_RANK = 0.2;

/** The rates as the reader sees them, for prose that states them. */
export const ATTRIBUTE_RATES = {
  attackPowerPerStrength: number(perPoint("attack_power", "strength")),
  ragePerStrength: number(perPoint("rage", "strength")),
  healthPerConstitution: number(perPoint("health", "constitution")),
  blockChancePerConstitution: rate(perPoint("block_chance", "constitution")),
  poisonResistPerConstitution: rate(perPoint("poison_resist", "constitution")),
  accuracyPerDexterity: rate(perPoint("accuracy", "dexterity")),
  criticalChancePerDexterity: rate(perPoint("critical_chance", "dexterity")),
  criticalResistPerDexterity: rate(perPoint("critical_resist", "dexterity")),
  manaPerIntelligence: number(perPoint("mana", "intelligence")),
  spellPowerPerIntelligence: rate(perPoint("spell_power", "intelligence")),
  bowDamagePerDexterity: rate(BOW_DEXTERITY_SHARE),
  poisonDamagePerDexterity: rate(POISON_DEXTERITY_SHARE),
  directHealPerWisdom: rate(WISDOM_DIRECT_HEAL_SHARE),
  rangerDirectHealPerWisdom: rate(
    WISDOM_DIRECT_HEAL_SHARE * RANGER_ATTRIBUTE_MULTIPLIER,
  ),
  healOverTimePerPoint: rate(WISDOM_HEAL_OVER_TIME_SHARE),
  maxHealBonus: rate(WISDOM_HEAL_CAP),
  songPowerPerCharisma: rate(SONG_POWER_PER_CHARISMA),
  maxSongPowerBonus: rate(SONG_POWER_BONUS_CAP),
  maxSongPower: rate(1 + SONG_POWER_BONUS_CAP),
  charismaForMaxSongPower: number(
    Math.round(SONG_POWER_BONUS_CAP / SONG_POWER_PER_CHARISMA),
  ),
  charmResistPerCharisma: rate(CHARM_RESIST_PER_CHARISMA),
  priceChangePerCharisma: rate(PRICE_CHANGE_PER_CHARISMA),
  maxTradeChange: rate(MAX_TRADE_CHANGE),
  maxRepairDiscount: rate(MAX_REPAIR_DISCOUNT),
  wildStrikePerRank: rate(WILD_STRIKE_SHARE_PER_RANK),
};
