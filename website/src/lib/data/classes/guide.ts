import type { ClassName } from "#lib/utils/classes.ts";
import type { ClassGuide } from "#lib/types/classes.ts";
import {
  AEGIS_WARD_SHARE,
  ATTRIBUTE_RATES as RATES,
  WISDOM_BUFF_SHARES,
} from "#lib/calculation/attribute-rules.ts";
import { formatPercent } from "#lib/calculation/format.ts";

const STRENGTH = `Each Strength point adds ${RATES.attackPowerPerStrength} Attack Power.`;
const STRENGTH_WITH_RAGE = `Each Strength point adds ${RATES.attackPowerPerStrength} Attack Power and ${RATES.ragePerStrength} maximum Rage.`;
const CONSTITUTION = `Each Constitution point adds ${RATES.healthPerConstitution} maximum Hit Points and ${RATES.blockChancePerConstitution} Block Chance.`;
const DEXTERITY = `Each Dexterity point adds ${RATES.accuracyPerDexterity} Accuracy and ${RATES.criticalChancePerDexterity} Critical Strike.`;
const INTELLIGENCE = `Intelligence adds ${RATES.manaPerIntelligence} maximum Mana per point and ${RATES.spellPowerPerIntelligence} of your Intelligence as Spell Power, rounded.`;
/** Clerics and Druids share their attributes. */
const HEALER_ATTRIBUTES = `Each Wisdom point adds ${RATES.directHealPerWisdom} to direct heals, up to a ${RATES.maxHealBonus} bonus. Buffs that raise maximum Hit Points gain ${WISDOM_BUFF_SHARES.health} maximum Hit Points per Wisdom point, rounded. Armor Class buffs gain ${formatPercent(WISDOM_BUFF_SHARES.armorClass)} and Magic Resist buffs ${formatPercent(WISDOM_BUFF_SHARES.resist)} of your Wisdom, rounded. ${INTELLIGENCE}`;

// Each fact carries its own Source citation, which the citation check reads from this file.
export const CLASS_GUIDES: Record<ClassName, ClassGuide> = {
  warrior: {
    attributes: {
      text: `${STRENGTH_WITH_RAGE} ${CONSTITUTION} Constitution adds no Health Regeneration.`,
      source:
        "Source: server-scripts/Strength.cs:GetDamageBonus,GetEnergyBonus; server-scripts/Constitution.cs:GetHealthBonus,GetHealthPercentBonus,GetHealthRecoveryBonus,GetBlockChanceBonus; server-scripts/Health.cs:MaxBeforeRealmScaling — Constitution adds maximum health, not recovery",
    },
    equipment: {
      text: "Your off-hand holds a shield. You cannot use a shield with a two-handed weapon.",
      source:
        "Source: server-scripts/PlayerEquipment.cs:slotInfo; server-scripts/EquipmentItem.cs:CanEquip — shield slot and two-handed restriction",
    },
    rules: [
      {
        text: "Taking off your shield immediately ends Relentless Guard and Avatar of War.",
        source:
          "Source: server-scripts/PlayerEquipment.cs:OnEquipmentChanged — shield removal clears both buffs",
      },
      {
        text: "You gain Rage when your auto attacks deal damage and when a single-target physical melee hit damages you.",
        source:
          "Source: server-scripts/Combat.cs:DealDamageAt — Rage gain from targeted physical melee hits and auto attacks",
        href: "/mechanics/combat#rage-generation",
        linkText: "Rage Formulas",
      },
    ],
  },
  cleric: {
    attributes: {
      text: HEALER_ATTRIBUTES,
      source:
        "Source: server-scripts/Wisdom.cs:GetHealBonus; server-scripts/Buff.cs:healthMaxBonus,defenseBonus,magicResistBonus,ResistanceBonus; server-scripts/Wisdom.cs:MaxHealthBuffBonus,DefenseBuffBonus,ResistanceBuffBonus; server-scripts/Intelligence.cs:GetManaBonus,GetManaPercentBonus,GetDamageBonus,GetMagicDamageBonus — Wisdom scales heals and protective buffs; Intelligence increases maximum mana and magic damage",
    },
    equipment: {
      text: "Your off-hand holds a shield. You cannot use a shield with a two-handed weapon.",
      source:
        "Source: server-scripts/PlayerEquipment.cs:slotInfo; server-scripts/EquipmentItem.cs:CanEquip — shield slot and two-handed restriction",
    },
    rules: [
      {
        text: "Resurrection works on a player's remains or on a dead mercenary.",
        source:
          "Source: server-scripts/TargetHealSkill.cs:CorrectedTarget — resurrection target selection",
        href: "/mechanics/death#death",
        linkText: "Death and Remains",
      },
      {
        text: "Cleanse removes only poison and disease effects. A debuff with Cleanse Resist above 0% can need more than one cast. At 100% Cleanse Resist it cannot be cleansed.",
        source:
          "Source: server-scripts/TargetBuffSkill.cs:HasMatchingCleanseDebuff,TryApplyBuff; server-scripts/BuffSkill.cs:GetCleanseCountersRemoved — matching debuff types, cleanse counters, and resistance that changes the counters removed",
        href: "/mechanics/combat#cleanse",
        linkText: "Cleanse Rules",
      },
    ],
  },
  druid: {
    attributes: {
      text: HEALER_ATTRIBUTES,
      source:
        "Source: server-scripts/Wisdom.cs:GetHealBonus; server-scripts/Buff.cs:healthMaxBonus,defenseBonus,magicResistBonus,ResistanceBonus; server-scripts/Wisdom.cs:MaxHealthBuffBonus,DefenseBuffBonus,ResistanceBuffBonus; server-scripts/Intelligence.cs:GetManaBonus,GetManaPercentBonus,GetDamageBonus,GetMagicDamageBonus — Wisdom scales heals and protective buffs; Intelligence increases maximum mana and magic damage",
    },
    equipment: {
      text: "Your off-hand holds a shield. You cannot use a shield with a two-handed weapon.",
      source:
        "Source: server-scripts/PlayerEquipment.cs:slotInfo; server-scripts/EquipmentItem.cs:CanEquip — shield slot and two-handed restriction",
    },
    rules: [
      {
        text: "You cannot cast Spirit of Wolf in a dungeon, and entering a dungeon ends it.",
        source:
          "Source: server-scripts/PlayerSkills.cs:TryUse,TryUseBardSong; server-scripts/Player.cs:PortalDestination — dungeon casting restriction and buff removal",
      },
      {
        text: "Companion Spirit cannot summon its bear while you already have an active pet.",
        source:
          "Source: server-scripts/SummonSkill.cs:Apply — an occupied active-pet slot prevents Druid summoning",
        href: "/summons#how-summons-work",
        linkText: "Pet Rules",
      },
    ],
  },
  ranger: {
    attributes: {
      text: `${DEXTERITY} Bow damage gains ${RATES.bowDamagePerDexterity} of your Dexterity, rounded. ${STRENGTH} Direct heals gain ${RATES.rangerDirectHealPerWisdom} per Wisdom point, up to a ${RATES.maxHealBonus} bonus.`,
      source:
        "Source: server-scripts/Dexterity.cs:GetCriticalChanceBonus,GetBlockChanceBonus,GetAccuracyBonus,GetRangedAttackBonusPerPoint; server-scripts/Strength.cs:GetDamageBonus; server-scripts/Wisdom.cs:GetHealBonus — attribute effects and Ranger multiplier",
    },
    equipment: {
      text: "Your bow goes in the off-hand slot. Your main-hand weapon stays available for melee skills.",
      source:
        "Source: server-scripts/ScriptableSkill.cs:CheckWeapon; server-scripts/PlayerEquipment.cs:RefreshEquipment — bow slot and main-hand weapon",
    },
    rules: [
      {
        text: "A bow attack needs the ammunition type of your bow in your inventory. Archer Shot uses your readied crafted arrows first.",
        source:
          "Source: server-scripts/TargetProjectileSkill.cs:HasRequiredWeaponAndAmmo,ConsumeRequiredWeaponsAmmo — Ranger ammunition check",
      },
      {
        text: "Wild Strike turns your next melee or bow auto attack into magic damage.",
        source:
          "Source: server-scripts/DamageSkill.cs:TryConsumeWildStrike — a Ranger follow-up attack consumes Wild Strike and becomes Magic damage",
        href: "/mechanics/combat#wild-strike",
        linkText: "Wild Strike Damage",
      },
    ],
  },
  rogue: {
    attributes: {
      text: `${DEXTERITY} Poison damage from your attacks gains ${RATES.poisonDamagePerDexterity} of your Dexterity, rounded. ${STRENGTH_WITH_RAGE}`,
      source:
        "Source: server-scripts/Dexterity.cs:GetCriticalChanceBonus,GetBlockChanceBonus,GetAccuracyBonus,GetRangedAttackBonusPerPoint,GetPoisonDamageBonusPerPoint; server-scripts/Strength.cs:GetDamageBonus,GetEnergyBonus — attribute effects",
    },
    equipment: {
      text: "Your off-hand holds a second weapon. Weapon skills still need a weapon in your main hand.",
      source:
        "Source: server-scripts/PlayerEquipment.cs:RefreshEquipment; server-scripts/ScriptableSkill.cs:CheckWeapon — dual wield and main-hand check",
    },
    rules: [
      {
        text: "Rogue skills need a light one-handed weapon, such as a dagger or spear, in your main hand.",
        source:
          "Source: server-scripts/ScriptableSkill.cs:CheckWeapon — a required weapon category prevents casting with the wrong weapon",
      },
      {
        text: "Rage does not regenerate on its own. You gain it when your auto attacks deal damage and when a single-target physical melee hit damages you. Passive skills and buffs can add regeneration.",
        source:
          "Source: server-scripts/Energy.cs:baseRecoveryRate,recoveryRate; server-scripts/Skills.cs:GetEnergyRecoveryBonus; server-scripts/Combat.cs:DealDamageAt — Rage recovery from passive skills and buffs; targeted physical melee hits and auto attacks",
        href: "/mechanics/character#resources",
        linkText: "Resource Rules",
      },
    ],
  },
  wizard: {
    attributes: {
      text: `${INTELLIGENCE} ${DEXTERITY}`,
      source:
        "Source: server-scripts/Intelligence.cs:GetManaBonus,GetManaPercentBonus,GetDamageBonus,GetMagicDamageBonus; server-scripts/Dexterity.cs:GetCriticalChanceBonus,GetBlockChanceBonus,GetAccuracyBonus — Intelligence increases maximum mana and magic damage",
    },
    equipment: {
      text: "Your off-hand holds a shield. You cannot use a shield with a two-handed weapon.",
      source:
        "Source: server-scripts/PlayerEquipment.cs:slotInfo; server-scripts/EquipmentItem.cs:CanEquip — shield slot and two-handed restriction",
    },
    rules: [
      {
        text: "Mystic Spark costs no Mana and gives back 35% of its damage as Mana, rounded down. Damage beyond the target's remaining Hit Points does not count.",
        source:
          "Source: server-scripts/Combat.cs:DealDamageAt — Mystic Spark caps mana return by target health and restores it before ward absorption",
      },
      {
        text: "Mana Shield spends 1 Mana per damage point absorbed. Damage beyond your remaining Mana reaches your Hit Points and ends the shield.",
        source:
          "Source: server-scripts/Combat.cs:DealDamageAt — mana.current >= num absorbs damage without removal; insufficient mana removes Mana Shield",
        href: "/skills/mana_shield",
        linkText: "Mana Shield",
      },
      {
        text: "Damaging a target that Enthrall put to sleep wakes it up.",
        source:
          "Source: server-scripts/Combat.cs:DealDamageAt; server-scripts/Skills.cs:BreakMezz — damage ends movement-lock sleep effects",
      },
    ],
  },
  bard: {
    attributes: {
      text: `Each of your first ${RATES.charismaForMaxSongPower} Charisma points adds ${RATES.songPowerPerCharisma} to Final Cadence. Song effects can gain up to ${RATES.songPowerPerCharisma} per point, depending on the effect. Each point also subtracts ${RATES.charmResistPerCharisma} from the chance that a target resists your charm. Wisdom and Intelligence do not change your songs or Final Cadence.`,
      source:
        "Source: server-scripts/uMMORPG.Scripts.PlayerAttributes/Charisma.cs:GetBardPowerMultiplier,ScaleBardValue; server-scripts/BardCharmSongSkill.cs:GetCharmResistChance; server-scripts/BuffSkill.cs:ScaleWithCharisma; server-scripts/BardFinalCadenceSkill.cs:Apply — Charisma scales songs by their bonus multiplier, scales Final Cadence normally and reduces charm resistance",
    },
    equipment: {
      text: "Your off-hand holds your instrument. Songs need it, so you cannot use a two-handed weapon.",
      source:
        "Source: server-scripts/ScriptableSkill.cs:CheckWeapon; server-scripts/EquipmentItem.cs:CanEquip — instrument casting and two-handed restriction",
    },
    rules: [
      {
        text: "You can keep two songs active at once. Polyphony removes this limit.",
        source:
          "Source: server-scripts/PlayerSkills.cs:GetMaximumActiveBardSongs — base two-song limit plus passive slots, removed by an unlimited passive",
        href: "/mechanics/bard#songs",
        linkText: "Song Rules",
      },
      {
        text: "Without Polyphony, a new song replaces the oldest one when both slots are full.",
        source:
          "Source: server-scripts/PlayerSkills.cs:BeginBardSong — active songs refresh or displace the oldest while a limit applies",
      },
      {
        text: "Virtuosity and Final Cadence need at least three active songs, so they require Polyphony.",
        source:
          "Source: server-scripts/BardVirtuositySkill.cs:IsDamageBonusActive; server-scripts/BardFinalCadenceSkill.cs:HasRequiredSongsActive — both check for three active songs",
        href: "/mechanics/bard#cadence",
        linkText: "Final Cadence",
      },
    ],
  },
  necromancer: {
    attributes: {
      text: `${INTELLIGENCE} It also strengthens Bone Aegis's Ward, Mend Undead's Health Regeneration, Ossuary Bulwark's Armor Class, and Death Bloom's healing. Each tick of your damage-over-time spells gains 120% of your Intelligence as damage, rounded. Constitution adds ${RATES.healthPerConstitution} maximum Hit Points per point but no Health Regeneration.`,
      source:
        "Source: server-scripts/Intelligence.cs:GetManaBonus,GetManaPercentBonus,GetDamageBonus,GetMagicDamageBonus; server-scripts/Constitution.cs:GetHealthBonus,GetHealthPercentBonus,GetHealthRecoveryBonus; server-scripts/BuffSkill.cs:GetBuffPowerAttribute,GetDebuffPowerAttribute,GetDamageOverTimeAttributeBonus; server-scripts/Buff.cs:healthMaxBonus,defenseBonus,magicResistBonus,ResistanceBonus; server-scripts/NecromancerDeathBloomSkill.cs:GetIntelligenceBonus,GetHealingAmount — Intelligence powers protective buffs, damage-over-time and Death Bloom; Constitution increases maximum health",
    },
    equipment: {
      text: "Your off-hand holds a shield. You cannot use a shield with a two-handed weapon.",
      source:
        "Source: server-scripts/PlayerEquipment.cs:slotInfo; server-scripts/EquipmentItem.cs:CanEquip — Shield slot; two-handed restrictions and requiredClass check",
    },
    rules: [
      {
        text: "You can have one active pet. Summoning a different undead companion replaces your current pet. Using the active companion's summon skill commands it to attack.",
        source:
          "Source: server-scripts/SummonSkill.cs:UsesPetAttackCommand,MatchesPet,Apply — Necromancer UsesPetAttackCommand checks MatchesPet; a different non-familiar summon destroys and replaces NetworkactivePet",
        href: "/summons#how-summons-work",
        linkText: "Pet Rules",
      },
      {
        // Source: server-scripts/NecromancerPetStats.cs:RefreshFromOwner; SummonSkill.cs:Apply — companion level clamps to Level.max, exported as 50 for every undead pet in the export's pets.json.
        text: "Your undead companion follows your level, up to level 50. Each of your total veteran points adds 1% of its base Attack Power and Spell Power and 0.25% of its base maximum Hit Points, Armor Class and every resist, rounded to whole points. These bonuses stop growing at 200 total veteran points.",
        source:
          "Source: server-scripts/NecromancerPetStats.cs:RefreshFromOwner,GetVeteranBonus,GetDamageBonus,GetMagicDamageBonus,GetHealthBonus — RefreshFromOwner caps pet level at Level.max and veteran points at 200; damage and magic damage use 0.01 and the other base stats 0.0025, each with RoundToInt",
        href: "/summons?summons.class=necromancer",
        linkText: "Undead Companions",
      },
      {
        // Exported skills.blood_pact: max_level 5; health_cost_percent and mana_restored_percent each { base_value: 0.05, bonus_per_level: 0.05 }.
        text: "Blood Pact trades Hit Points for Mana, from 5% of each maximum at rank 1 to 25% at rank 5. You must have more Hit Points than the cost. You pay the full cost even if you need less Mana than it restores.",
        source:
          "Source: server-scripts/NecromancerBloodPactSkill.cs:GetHealthCost,GetManaRestored,CanConvert,Apply — GetHealthCost uses CeilToInt of health.max; GetManaRestored uses FloorToInt of mana.max; CanConvert requires health.current > healthCost; Apply caps mana gain but pays full health cost",
        href: "/skills/blood_pact",
        linkText: "Blood Pact Costs by Rank",
      },
      {
        text: "Death Bloom spends 50% of your maximum Hit Points, rounded up, to heal another player, companion or mercenary. With a monster selected, it heals the one that monster is attacking. You must have more Hit Points than the cost. It cannot heal you or a familiar.",
        source:
          "Source: server-scripts/NecromancerDeathBloomSkill.cs:healthCostPercent,healingPercent,healingPercentPerIntelligence,GetHealthCost,CheckSelf,CorrectedTarget,Apply; server-scripts/TargetHealSkill.cs:CorrectedTarget — healthCostPercent is 0.5; GetHealthCost rounds up; CheckSelf requires health above cost; CorrectedTarget follows a selected monster's target and excludes self and familiars",
        href: "/skills/death_bloom",
        linkText: "Death Bloom Healing",
      },
    ],
  },
  paladin: {
    attributes: {
      text: `${CONSTITUTION} ${STRENGTH} Each Wisdom point adds ${RATES.directHealPerWisdom} to direct heals, up to a ${RATES.maxHealBonus} bonus, and ${AEGIS_WARD_SHARE} to the Ward of Aegis of Light. Wisdom also strengthens your auras. ${INTELLIGENCE}`,
      source:
        "Source: server-scripts/Constitution.cs:GetHealthBonus,GetBlockChanceBonus; server-scripts/Strength.cs:GetDamageBonus; server-scripts/Wisdom.cs:GetHealBonus; server-scripts/TargetBuffSkill.cs:TryApplyBuff; server-scripts/BuffSkill.cs:GetWardAttributeBonus; server-scripts/PaladinAuraSkill.cs:WisdomBonus; server-scripts/Intelligence.cs:GetManaBonus,GetManaPercentBonus,GetDamageBonus,GetMagicDamageBonus — attribute effects, Ward scaling and aura scaling",
    },
    equipment: {
      text: "Your off-hand holds a shield. You cannot use a shield with a two-handed weapon. Skills that need a shield do not work with a broken one.",
      source:
        "Source: server-scripts/PlayerEquipment.cs:slotInfo; server-scripts/EquipmentItem.cs:CanEquip; server-scripts/ScriptableSkill.cs:CheckWeapon; server-scripts/PaladinVigilSkill.cs:HasShield — shield slot, two-handed restriction and the durability check",
    },
    rules: [
      {
        text: "Some of your skills build Conviction, and others spend it for a stronger effect.",
        source:
          "Source: server-scripts/PlayerSkills.cs:GainConviction,ConvictionCost,SpendConviction — skills and blocks add Conviction, and listed skills and auras spend it",
        href: "/mechanics/combat#conviction",
        linkText: "Conviction",
      },
      {
        // The export's skills.json gives every player aura a 12 yd range, a 10-second cooldown and no Mana cost.
        text: "You can keep one aura active. It costs no Mana and helps you and your party within 12 yd until you turn it off or die. After you turn on an aura, wait 10 seconds before you switch to another.",
        source:
          "Source: server-scripts/PlayerSkills.cs:TogglePaladinAura,RefreshPaladinAura,StopPaladinAura; server-scripts/BardSongSkill.cs:CollectPartyInRange — one active aura index, a cooldown shared by all auras, and an aura that stops at zero health",
      },
      {
        text: "Last Sanctuary turns on all of your learned auras for 15 seconds. Your former aura continues afterwards.",
        source:
          "Source: server-scripts/PlayerSkills.cs:StartLastSanctuary,EndLastSanctuary — every learned aura is active during the buff, and only the former one stays",
        href: "/skills/last_sanctuary",
        linkText: "Last Sanctuary",
      },
      {
        text: "Vigil of Dawn and Hold the Line end when you take off your shield or it breaks.",
        source:
          "Source: server-scripts/PlayerEquipment.cs:OnEquipmentChanged; server-scripts/PaladinVigilSkill.cs:HasShield — an off-hand change without a usable shield clears both buffs",
      },
      {
        // Exported skills.paladin_undead_damage_bonus: hallowed_edge 0.25, hammer_of_reckoning 2.0.
        text: "Against undead, Hallowed Edge deals 25% more damage and Hammer of Reckoning deals 200% more.",
        source:
          "Source: server-scripts/PaladinStrikeSkill.cs:ModifyHitDamage — damage against Undead monsters is multiplied by 1 + bonusVsUndead",
      },
      {
        text: "Rekindle works on a player's remains or on a dead mercenary.",
        source:
          "Source: server-scripts/TargetHealSkill.cs:CorrectedTarget,Apply — resurrection target selection",
        href: "/mechanics/death#death",
        linkText: "Death and Remains",
      },
    ],
  },
};
