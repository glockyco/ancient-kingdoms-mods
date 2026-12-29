<script lang="ts">
  import { statName } from "#lib/stats.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import GameBugNote from "#lib/components/GameBugNote.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import { MECHANICS_SECTIONS } from "#lib/data/mechanics-sections.ts";
  import Seo from "#lib/components/Seo.svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
  import Calculation from "#lib/components/Calculation.svelte";
  import RoundingDefinition from "#lib/components/RoundingDefinition.svelte";
  import {
    ATTRIBUTE_RATES as RATES,
    BOW_DEXTERITY_SHARE,
    BUFF_SHARES,
    DAMAGE_OVER_TIME_SHARES,
    DEBUFF_SHARES,
    POISON_DEXTERITY_SHARE,
    WISDOM_BUFF_SHARES,
    attributeShare,
    perPoint,
  } from "#lib/calculation/attribute-rules.ts";
  import { formatPercent } from "#lib/calculation/format.ts";
  import { mysticSparkMana } from "#lib/calculation/character.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import { formatNumber, getQualityTextColorClass } from "#lib/utils/format.ts";
  import {
    honorAccuracyBonus,
    honorCriticalResistBonus,
    sacrificeHealthBonus,
  } from "#lib/calculation/virtues.ts";
  import { bonusRange, rankEffect, virtueHref } from "#lib/virtues/display.ts";

  let { data } = $props();

  /** What a share of an attribute adds at 100 points, as the examples state it. */
  const at100 = (share: number) => formatNumber(attributeShare(100, share));
</script>

<Seo
  title="Character Build - Ancient Kingdoms"
  description="The six attributes, class resources, skill prerequisites, veteran points, and specializations."
  path="/mechanics/character"
/>

<div class="container mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Mechanics", href: "/mechanics" },
      { label: "Character Build" },
    ]}
  />
  <h1 class="text-3xl font-bold">Character Build</h1>
  <PageSections sections={MECHANICS_SECTIONS["/mechanics/character"]} />

  <Card.Root id="attributes" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="character">The Six Attributes</Card.Title>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-left text-sm">
          <thead>
            <tr class="border-b">
              <th class="p-2 font-medium text-foreground">Attribute</th>
              <th class="p-2 font-medium text-foreground">Effect</th>
            </tr>
          </thead>
          <tbody>
            <!-- Source: server-scripts/Strength.cs:GetDamageBonus,GetEnergyBonus; server-scripts/BuffSkill.cs:GetDebuffPowerAttribute,GetDamageOverTimeAttributeBonus; server-scripts/Buff.cs:defenseBonus — Strength adds Damage and Rage capacity; melee damage-over-time and Defense reductions gain 50% of Strength, rounded. -->
            <tr class="border-b">
              <th class="p-2 font-medium text-foreground">Strength</th>
              <td class="p-2">
                <span class="block">
                  Each point adds {RATES.attackPowerPerStrength} Attack Power and
                  {RATES.ragePerStrength} maximum Rage.
                </span>
                <span class="block">
                  Damage-over-time effects and Armor Class reductions from melee
                  debuffs gain {formatPercent(DAMAGE_OVER_TIME_SHARES.strength)} of
                  Strength, rounded. With 100 Strength, they deal {at100(
                    DAMAGE_OVER_TIME_SHARES.strength,
                  )} more damage per tick or reduce Armor Class by {at100(
                    DEBUFF_SHARES.physicalArmorClass,
                  )} more.
                </span>
              </td>
            </tr>
            <!-- Source: server-scripts/Constitution.cs:healthBonusPerPoint,poisonResistBonusPerPoint,blockChanceBonusPercentPerPoint,GetHealthBonus,GetHealthRecoveryBonus,GetDefenseBonus,GetMagicResistBonus,GetPoisonResistBonus,GetBlockChanceBonus — CON adds health, Poison Resist and block, but not health recovery or Defense. -->
            <tr class="border-b">
              <th class="p-2 font-medium text-foreground">Constitution</th>
              <td class="p-2">
                <span class="block">
                  Each Constitution point adds {RATES.healthPerConstitution} maximum
                  Hit Points and {RATES.blockChancePerConstitution}
                  Block Chance. You receive Poison Resist equal to {RATES.poisonResistPerConstitution}
                  of Constitution, rounded. With 100 Constitution, you receive {at100(
                    perPoint("poison_resist", "constitution"),
                  )}
                  Poison Resist.
                </span>
                <span class="block">
                  It adds no Armor Class or Health Regeneration.
                </span>
              </td>
            </tr>
            <!-- Source: server-scripts/Dexterity.cs:accuracyBonusPercentPerPoint,criticalChanceBonusPercentPerPoint,criticalResistBonusPercentPerPoint,rangedAttackBonusPerPoint,poisonDamageBonusPerPoint,poisonDiseaseDoTBonusPerPoint,GetCriticalChanceBonus,GetBlockChanceBonus,GetAccuracyBonus,GetDexBonusPoisonDiseaseDamageDebuff,GetRangedAttackBonusPerPoint,GetPoisonDamageBonusPerPoint,GetFearResistChanceBonus,GetCriticalResistBonus — DEX affects accuracy, critical chance and resistance, bow damage, and poison effects. -->
            <tr class="border-b">
              <th class="p-2 font-medium text-foreground">Dexterity</th>
              <td class="p-2">
                <span class="block">
                  Each point adds {RATES.accuracyPerDexterity} Accuracy and Critical
                  Resist and {RATES.criticalChancePerDexterity}
                  Critical Strike.
                </span>
                <span class="block">
                  Bow damage gains {RATES.bowDamagePerDexterity} of Dexterity, rounded.
                  With 100 Dexterity, it gains {at100(BOW_DEXTERITY_SHARE)} damage.
                </span>
                <span class="block">
                  Poison damage from Rogue attacks gains {RATES.poisonDamagePerDexterity}
                  of Dexterity, rounded. With 100 Dexterity, it gains {at100(
                    POISON_DEXTERITY_SHARE,
                  )} damage.
                </span>
                <!-- Source: server-scripts/BuffSkill.cs:GetDebuffPowerAttribute,GetDamageOverTimeAttributeBonus — non-melee poison and disease without Intelligence scaling use Dexterity times 1.5. -->
                <!-- Source: website/data/compendium.db skills — Critical Pain and Virulent Slash are non-melee poison/disease effects without Intelligence scaling. -->
                <span class="block">
                  Non-melee poison and disease damage-over-time effects that do
                  not scale with Intelligence, such as Critical Pain and
                  Virulent Slash, gain {formatPercent(
                    DAMAGE_OVER_TIME_SHARES.dexterity,
                  )} of Dexterity per tick, rounded. With 100 Dexterity, they gain
                  {at100(DAMAGE_OVER_TIME_SHARES.dexterity)} damage per tick.
                </span>
              </td>
            </tr>
            <!-- Source: server-scripts/Intelligence.cs:magicDamageBonusPerPoint,manaBonusPerPoint,defenseDebuffBonusPerPoint,magicResistDebuffBonusPerPoint,damageDebuffBonusPerPoint,magicDamageDebuffBonusPerPoint,magicDotBonusPerPoint,GetManaBonus,GetMagicDamageBonus,GetIntBonusDefenseDebuff,GetIntBonusMagicResistDebuff,GetIntBonusDamageDebuff,GetIntBonusMagicDamageDebuff,GetIntBonusMagicDot — INT adds mana, magic damage, and selected magical debuffs and damage-over-time effects. -->
            <tr class="border-b">
              <th class="p-2 font-medium text-foreground">Intelligence</th>
              <td class="p-2">
                <span class="block">
                  Each point adds {RATES.manaPerIntelligence} maximum Mana. Spell
                  Power gains {RATES.spellPowerPerIntelligence} of Intelligence, rounded.
                  With 100 Intelligence, it gains {at100(
                    perPoint("spell_power", "intelligence"),
                  )}.
                </span>
                <span class="block">
                  Armor Class, Magic Resist, and elemental resistance reductions
                  from magical debuffs gain {formatPercent(
                    DEBUFF_SHARES.resist,
                  )} of Intelligence, rounded. With 100 Intelligence, the reduction
                  grows by {at100(DEBUFF_SHARES.resist)}.
                </span>
                <span class="block">
                  Attack Power and Spell Power reductions from debuffs gain {formatPercent(
                    DEBUFF_SHARES.power,
                  )}
                  of Intelligence, rounded. With 100 Intelligence, the reduction grows
                  by {at100(DEBUFF_SHARES.power)}.
                </span>
                <!-- Source: server-scripts/BuffSkill.cs:GetDebuffPowerAttribute,GetDamageOverTimeAttributeBonus — fire, cold, magic and Intelligence-scaled poison/disease use the skill's Intelligence coefficient, except Charisma-scaled effects. -->
                <!-- Source: website/data/compendium.db skills. Venom of the Grave and Wasting Plague use Intelligence. Class skills use a 1.25 coefficient except Clinging Darkness, Funeral Pyre, Venom of the Grave and Wasting Plague at 1.2 and Ensnare at 1.15. -->
                <span class="block">
                  Fire, cold, magic, and Intelligence-scaled poison and disease
                  damage-over-time effects (such as Venom of the Grave and
                  Wasting Plague) gain the skill's percentage of Intelligence
                  per tick, rounded. Class skills use {formatPercent(
                    DAMAGE_OVER_TIME_SHARES.intelligence,
                  )}, except
                  <a href="/skills/clinging_darkness" class="reference-link">
                    Clinging Darkness
                  </a>,
                  <a href="/skills/funeral_pyre" class="reference-link">
                    Funeral Pyre
                  </a>,
                  <a href="/skills/venom_of_the_grave" class="reference-link">
                    Venom of the Grave
                  </a>
                  and
                  <a href="/skills/wasting_plague" class="reference-link">
                    Wasting Plague
                  </a>, which use 120%, and
                  <a href="/skills/ensnare" class="reference-link">
                    Ensnare
                  </a>, which uses 115%. With 100 Intelligence, that gives {at100(
                    DAMAGE_OVER_TIME_SHARES.intelligence,
                  )}, 120 or 115 damage per tick. Bard song damage-over-time
                  gains no Intelligence bonus. Charisma raises its power instead
                  (see
                  <a href="/mechanics/combat#songs" class="reference-link">
                    Song Strength
                  </a>).
                </span>
              </td>
            </tr>
            <!-- Source: server-scripts/Wisdom.cs:GetHealBonus — direct heals gain 0.3% per Wisdom point, tripled for Rangers and capped at 500%. -->
            <!-- Source: server-scripts/Buff.cs:healthMaxBonus,defenseBonus,magicResistBonus; server-scripts/BuffSkill.cs:GetBuffPowerAttribute; server-scripts/TargetBuffSkill.cs:Apply; server-scripts/AreaBuffSkill.cs:Apply — protective buffs select Intelligence or Wisdom, with targeted Ranger buffs tripling that attribute. -->
            <tr class="border-b">
              <th class="p-2 font-medium text-foreground">Wisdom</th>
              <td class="p-2">
                <span class="block">
                  Wisdom increases direct healing by {RATES.directHealPerWisdom} per
                  point, or {RATES.rangerDirectHealPerWisdom} for Rangers, up to a
                  {RATES.maxHealBonus} bonus.
                </span>
                <!-- Source: server-scripts/BuffSkill.cs:UsesWisdomForDefensiveBonuses; server-scripts/Wisdom.cs:MaxHealthBuffBonus,DefenseBuffBonus,ResistanceBuffBonus — Wisdom-scaled buffs add 1.6 maximum Health, 12% Armor Class and 13.5% of each resist per point, while Ward and Intelligence-scaled buffs keep 2 and 15%. -->
                <span class="block">
                  Wisdom strengthens protective buffs unless the skill uses
                  Intelligence. Each point adds {WISDOM_BUFF_SHARES.health} to the
                  maximum Hit Points and {BUFF_SHARES.ward} to the Ward the buff grants,
                  rounded.
                </span>
                <span class="block">
                  Wisdom also adds {formatPercent(
                    WISDOM_BUFF_SHARES.armorClass,
                  )} of its value to Armor Class buffs and
                  {formatPercent(WISDOM_BUFF_SHARES.resist)} to Magic Resist buffs,
                  rounded. With 100 Wisdom, you receive {at100(
                    WISDOM_BUFF_SHARES.armorClass,
                  )} extra Armor Class or {at100(WISDOM_BUFF_SHARES.resist)} extra
                  Magic Resist. Intelligence adds {BUFF_SHARES.health} maximum Hit
                  Points per point and {formatPercent(BUFF_SHARES.armorClass)} to
                  both for buffs that use it. A Ranger's targeted buffs use triple
                  Wisdom or Intelligence.
                </span>
                <!-- Source: server-scripts/BardSongSkill.cs:Apply and BardFinalCadenceSkill.cs:Apply — songs and Final Cadence scale with Charisma, not Wisdom. -->
                <span class="block">
                  Bard songs and <a
                    href="/skills/final_cadence"
                    class="reference-link"
                  >
                    Final Cadence
                  </a> use Charisma instead of Wisdom.
                </span>
                <!-- Source: server-scripts/TargetHealSkill.cs:GetHealingAmount,Apply; server-scripts/TargetBuffSkill.cs:Apply; server-scripts/NecromancerDeathBloomSkill.cs:Apply — ordinary scroll healing and buffs skip attributes, but pet and mercenary healing uses the player's Wisdom bonus. -->
                <span class="block">
                  <a href="/skills/death_bloom" class="reference-link">
                    Death Bloom
                  </a>
                  healing scales with Intelligence. Scroll healing and buffs normally
                  gain no attribute bonus. The
                  <a
                    href="/items/runed_scroll_of_restoration"
                    class="reference-link"
                  >
                    Runed Scroll of Restoration
                  </a>
                  (<a href="/skills/major_restoration" class="reference-link">
                    Major Restoration
                  </a>) gains your Wisdom healing bonus when healing a
                  mercenary, tripled for a Ranger.
                </span>
                <span class="block">
                  <MechanicsLink section="combat#buffs">
                    See the buff scaling rates
                  </MechanicsLink> for other resistances and effects.
                </span>
                <span class="block">
                  Wisdom adds neither maximum Mana nor Mana Regeneration.
                </span>
              </td>
            </tr>
            <!-- Source: server-scripts/uMMORPG.Scripts.PlayerAttributes/Charisma.cs:GetDiscountPurchaseBonus,GetIncreaseSellBonus,GetBardPowerMultiplier; server-scripts/UINpcTrading.cs:CalculatePurchaseItemPrice,CalculateSellItemPrice; server-scripts/PlayerNpcTrading.cs:CalculateRepairItemPrice — Charisma scales merchant discounts, sales, repairs, and Bard power with separate caps. -->
            <tr>
              <th class="p-2 font-medium text-foreground">Charisma</th>
              <td class="p-2">
                <span class="block">
                  Each point lowers merchant prices and raises sale prices by
                  {RATES.priceChangePerCharisma}, up to {RATES.maxTradeChange},
                  and lowers repair costs by {RATES.priceChangePerCharisma}, up
                  to {RATES.maxRepairDiscount}. See
                  <a
                    href="/mechanics/inventory#merchants"
                    class="reference-link"
                  >
                    Merchants, Buyback, and Repairs
                  </a>.
                </span>
                <span class="block">
                  <a href="/skills/final_cadence" class="reference-link">
                    Final Cadence
                  </a>
                  gains {RATES.songPowerPerCharisma} power per point, up to a {RATES.maxSongPowerBonus}
                  bonus. Bard songs use all or part of that bonus, depending on the
                  effect.
                </span>
                <span class="block">
                  <MechanicsLink section="combat#songs">
                    See Song Strength
                  </MechanicsLink> for which song effects Charisma scales.
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <RoundingDefinition />
      <!-- Source: server-scripts/Experience.cs:current — levels award one allocatable attribute point and class-dependent automatic attribute growth. -->
      <p>
        <span class="block">
          Each level grants one attribute point to allocate. Your class also
          raises attributes on levels that are multiples of 2, 3, 4, 5, or 6.
        </span>
        <span class="block">
          <MechanicsLink section="experience#level-rewards">
            See the class growth table
          </MechanicsLink> for the schedule.
        </span>
      </p>
      <!-- Source: server-scripts/PlayerEquipment.cs:OnEquipmentChanged — equipment and augments apply attribute bonuses. -->
      <!-- Source: server-scripts/PlayerSkills.cs:UserCode_CmdUpgradeVeteran__Int32 — passive skills apply attribute bonuses. -->
      <!-- Source: server-scripts/Skills.cs:TryAddOrRefreshBuff — active buffs can change attribute values. -->
      <p>
        Equipment, augments, passive skills, and buffs can also change your
        attributes.
        <!-- Source: server-scripts/Player.cs:LearnBook — reading attribute books permanently raises their listed attributes. -->
        Reading certain
        <a href="/professions/lore_keeping" class="reference-link"> books </a>
        permanently raises attributes.
      </p>
      <!-- Source: server-scripts/Combat.cs:ApplyVirtueDefense,accuracy,criticalResist — Humility multiplies Armor Class and every resistance, and Honor adds Accuracy and Critical Resist. -->
      <p>
        Two blessings change these stats on top, and the character window shows
        the result. <a href={virtueHref("humility")} class="reference-link">
          Humility
        </a>
        changes Armor Class and every resistance by
        {rankEffect("humility", 0, data.humilityMultipliers[0]).value} at rank 0 up
        to {rankEffect("humility", 5, data.humilityMultipliers[5]).value} at rank
        5.
        <a href={virtueHref("honor")} class="reference-link"> Honor </a>
        adds {bonusRange(honorAccuracyBonus)} Accuracy and {bonusRange(
          honorCriticalResistBonus,
        )} Critical Resist.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="resources" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="healing">
        {statName("health")}, {statName("mana")}, {statName("rage")}, and Songs
      </Card.Title>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Health.cs:MaxBeforeRealmScaling; Health.cs:GetRecoveryRateForTick,GetRecoveryBonus — Constitution, equipment, augments, passive skills, and buffs raise maximum health; equipment, augments, passive skills, and healing-over-time buffs raise recovery. -->
      <!-- Source: server-scripts/EnergyResource.cs:Recover — resources recover only while the entity is alive. -->
      <p>
        <span class="block">Every class has Hit Points.</span>
        <span class="block">
          Constitution, equipment, augments, passive skills, and buffs raise
          maximum Hit Points. An active
          <a href={virtueHref("sacrifice")} class="reference-link">
            Sacrifice
          </a>
          blessing then adds {bonusRange(sacrificeHealthBonus)}, rounded.
        </span>
        <span class="block">
          Equipment, augments, passive skills, and healing-over-time buffs raise
          Health Regeneration.
        </span>
        <span class="block">
          See <a href="#attributes" class="reference-link">
            The Six Attributes
          </a> for attribute bonuses to maximum Hit Points, Mana, and Rage.
        </span>
      </p>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-left text-sm">
          <thead>
            <tr class="border-b">
              <th class="p-2 font-medium text-foreground">Resource</th>
              <th class="p-2 font-medium text-foreground">Classes</th>
              <th class="p-2 font-medium text-foreground">Pool and Recovery</th>
            </tr>
          </thead>
          <tbody>
            <!-- Source: server-scripts/Mana.cs:max,recoveryRate — max mana and mana recovery have distinct calculations. -->
            <!-- Source: server-scripts/Intelligence.cs:GetManaBonus,GetManaPercentBonus,GetManaRecoveryBonus and server-scripts/Wisdom.cs:GetManaBonus,GetManaPercentBonus,GetManaRecoveryBonus — Intelligence adds pool but neither attribute adds recovery. -->
            <!-- Source: server-scripts/Player.cs:OnStartLocalPlayer — Cleric, Druid, Ranger, Wizard, Necromancer and Paladin use Mana. -->
            <tr class="border-b">
              <th class="p-2 font-medium text-foreground">Mana</th>
              <td class="p-2">
                Cleric, Druid, Necromancer, Paladin, Ranger, Wizard
              </td>
              <td class="p-2">
                <span class="block">
                  Intelligence raises maximum Mana, not Mana Regeneration.
                </span>
                <span class="block">
                  Equipment, augments, passive skills, and buffs raise Mana
                  Regeneration.
                </span>
              </td>
            </tr>
            <!-- Source: server-scripts/Energy.cs:baseEnergy,baseRecoveryRate,max,recoveryRate and server-scripts/Strength.cs:GetEnergyBonus,GetEnergyRecoveryBonus — rage capacity scales with Strength and baseline recovery is zero. -->
            <!-- Source: server-scripts/Combat.cs:DealDamageAt — damaging auto attacks and received single-target physical skill hits generate rage, with no melee-range check. -->
            <tr class="border-b">
              <th class="p-2 font-medium text-foreground">Rage</th>
              <td class="p-2">Warrior, Rogue</td>
              <td class="p-2">
                <span class="block">Strength raises maximum Rage.</span>
                <span class="block">Rage has no baseline recovery.</span>
                <span class="block">
                  You build Rage by dealing auto-attack damage or taking
                  physical damage from a single-target skill.
                </span>
                <span class="block">
                  <MechanicsLink section="combat#rage-generation">
                    See Rage Generation
                  </MechanicsLink>.
                </span>
              </td>
            </tr>
            <!-- Source: server-scripts/PlayerSkills.cs:BardSongState,DefaultActiveBardSongs,ActiveBardSongCount and server-scripts/ScriptableSkill.cs:CheckWeapon — Bard uses limited active songs that require an instrument. -->
            <tr>
              <th class="p-2 font-medium text-foreground">Songs</th>
              <td class="p-2">Bard</td>
              <td class="p-2">
                <span class="block">
                  Bards can keep two songs active at once, or any number with
                  Polyphony.
                </span>
                <span class="block">Each song lasts for its own duration.</span>
                <span class="block">Songs require an instrument.</span>
                <span class="block">
                  <MechanicsLink section="bard#songs">
                    See song rules
                  </MechanicsLink>.
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- Source: server-scripts/Combat.cs:DealDamageAt — Wizard Mystic Spark restores floor(35% times min(hit damage, target health before hit)) as mana. -->
      <!-- Source: server-scripts/Combat.cs:DealDamageAt — Mana Shield spends one mana per point of damage absorbed. -->
      <p>
        <span class="block">
          <a href="/skills/mystic_spark" class="reference-link">
            Mystic Spark
          </a> restores 35% of its hit damage as Mana. Damage beyond the target's
          remaining Hit Points grants no Mana.
        </span>
        <span class="block">
          <a href="/skills/mana_shield" class="reference-link"> Mana Shield </a> spends
          one Mana for each damage point it prevents.
        </span>
        <span class="block">
          <MechanicsLink section="combat#ward-and-mana-shield">
            See when wards and Mana Shield absorb damage
          </MechanicsLink>.
        </span>
      </p>
      <Calculation calculation={mysticSparkMana()} />
    </Card.Content>
  </Card.Root>

  <Card.Root id="skills-and-specializations" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="skill">
        Skills, Veteran Points, and Specializations
      </Card.Title>
      <Card.Description>
        Class skills and veteran skills use separate points.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-6 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Experience.cs:current — each regular level awards one class skill point. -->
      <p>
        <span class="block">
          Each regular level grants one class skill point.
        </span>
        <span class="block">
          <MechanicsLink section="experience#level-rewards">
            See level rewards
          </MechanicsLink> for the full progression.
        </span>
      </p>
      <div class="space-y-2">
        <h3 class="font-semibold text-foreground">Learning Skills</h3>
        <!-- Source: server-scripts/ScriptableSkill.cs:requiredSpentPoints,predecessor,predecessorLevel,predecessor2,predecessorLevel2,requiredLevel,requiredSkillPoints,tier — requirements include spent points, up to two ranked predecessors, level, and tier. -->
        <!-- Source: server-scripts/PlayerSkills.cs:CanUpgrade,CanUpgradeVeteran,CanLearnTierSkill — each upgrade checks rank limit, level, unspent and spent points, predecessors, and tier choices. -->
        <p>
          Skill ranks may require a level, enough points, earlier spending in
          the same skill tree, and up to two prerequisite skills. Armor-set
          bonuses do not count toward prerequisite ranks.
        </p>
        <!-- Source: server-scripts/PlayerSkills.cs:HasLearnedWithLevel — prerequisite checks exclude armor-set bonus levels. -->
        <!-- Source: server-scripts/PlayerSkills.cs:CanLearnTierSkill — new choices are limited by tier, but existing choices can be upgraded. -->
        <p>
          <span class="block">
            You can choose up to two different skills in tiers 1 and 3.
          </span>
          <span class="block">Tiers 2 and 4 allow one choice each.</span>
          <span class="block">
            You can still upgrade a skill already chosen in a full tier.
          </span>
        </p>
      </div>
      <div class="space-y-2">
        <h3 class="font-semibold text-foreground">Veteran Skills</h3>
        <!-- Source: server-scripts/Experience.cs:maxVeteranLevel,max,current — at the level cap filled XP bars grant Veteran Points with a separate maximum. -->
        <!-- Source: server-scripts/PlayerSkills.cs:skillPoints,veteranPoints,CanUpgradeVeteran,UserCode_CmdUpgradeVeteran__Int32,ApplyPurchasedRank — veteran upgrades spend Veteran Points, not class skill points. -->
        <!-- Source: server-scripts/PlayerSkills.cs:CanLearnTierSkill; website/data/compendium.db skills.tier — all veteran skills have tier 0, which allows every choice. -->
        <p>
          <span class="block">
            At level {data.maxLevel}, further XP grants veteran points while
            your total is below {formatNumber(data.maxVeteranPoints)}.
          </span>
          <span class="block">
            Veteran skill upgrades cost veteran points and follow rank and
            prerequisite limits. Veteran skills have no tier limit.
          </span>
          <span class="block">
            <MechanicsLink section="experience#veteran-points">
              See veteran point costs
            </MechanicsLink>.
          </span>
        </p>
      </div>
      <div class="space-y-2">
        <h3 class="font-semibold text-foreground">Second Specialization</h3>
        <!-- Source: server-scripts/UISkills.cs:DualSpecButton2 — second specialization unlocks at level 50 for 10,000 gold. -->
        <!-- Source: server-scripts/UISkills.cs:canChangeSpec — switching requires no unspent class skill points, no combat, an idle living player, and a 10-minute interval. -->
        <p>
          <span class="block">
            At level 50, a second specialization costs 10&#8239;000 gold.
          </span>
          <span class="block">
            To switch, spend all your class skill points and be alive, out of
            combat, and standing still.
          </span>
          <span class="block">You must wait 10 minutes between switches.</span>
        </p>
        <!-- Source: server-scripts/Player.cs:UserCode_CmdSetCurrentSpec__Int32__List_00601__List_00601 — switching loads the chosen class-skill ranks and its skillbar, removes the pet, and leaves veteran ranks untouched. -->
        <!-- Source: server-scripts/PlayerSkills.cs:ResetSkillPoints — specialization changes reset class skills, stop Bard songs, and preserve veteran skills. -->
        <p>
          Each specialization has its own class skills and skillbar, but both
          share veteran skills. Switching removes your pet and stops Bard songs.
        </p>
        <!-- Source: server-scripts/Player.cs:GetTotalAttributePoints,ChangeAttributeSpec — each allocation has level.current - 1 + GetTotalVeteranPoints points; switching applies attribute differences and recalculates unspent points. -->
        <p>
          Each specialization has its own attribute allocation. You can spend
          one point for each level after level 1, plus one for each Veteran
          Level.
        </p>
        <!-- Source: server-scripts/PlayerSkills.cs:GetTotalVeteranPoints,ResetVeteranSkillPoints — the character window shows the computed total. -->
        <p>
          Find your <a
            href="/mechanics/experience#veteran-points"
            class="reference-link"
          >
            Veteran Level
          </a> beside your level in the character window, marked VT.
        </p>
        <!-- Source: server-scripts/Player.cs:InitializeAttributeSpecs; Player.cs:UserCode_CmdSetCurrentSpec__Int32__List_00601__List_00601 — an allocation that cannot be inferred is preserved until switching, when ResetAssignedAttributes runs for free. -->
        <p>
          On some saved characters, the first specialization switch resets
          assigned attributes for free.
        </p>
        <!-- Source: server-scripts/Utils.cs:getPriceResetSkillsAttributes — class skill reset price increases at levels 10, 20, 30, and 40. -->
        <p>
          <span class="block">
            A class-skill reset costs 100 gold below level 10.
          </span>
          <span class="block">
            The price rises to 250 at level 10, 500 at level 20, 1&#8239;000 at
            level 30, and 3&#8239;000 at level 40.
          </span>
        </p>
        <!-- Source: server-scripts/Npc.cs:OnInteract; server-scripts/Player.cs:UserCode_CmdResetAttributes — attribute and class-skill resets use the same price; active debuffs prevent an attribute reset. -->
        <p>
          {#if data.skillMaster}
            <a href="/npcs/{data.skillMaster.id}" class="reference-link">
              {data.skillMaster.name}
            </a>, the Skill Master,
          {:else}The Skill Master{/if}
          resets your class skills.
          {#if data.attributeMaster}
            <a href="/npcs/{data.attributeMaster.id}" class="reference-link">
              {data.attributeMaster.name}
            </a>, who offers Attribute Reset,
          {:else}The Attribute Master{/if}
          resets your assigned attribute points for the same price, but not while
          a debuff is on you.
        </p>
        <!-- Source: server-scripts/Player.cs:UserCode_CmdResetSkillPoints,UserCode_CmdResetVeteranSkillPoints — class and veteran resets use separate commands and prices, with a Token of Redemption required for veteran reset. -->
        <!-- Source: server-scripts/PlayerSkills.cs:ResetSkillPoints,ResetVeteranSkillPoints — each reset returns points only for its own skill pool. -->
        <p>
          <span class="block">
            Resetting class skills refunds class skill points but leaves veteran
            skills unchanged. It also removes your pet and stops Bard songs.
          </span>
          <span class="block">
            {#if data.veteranMaster}
              <a href="/npcs/{data.veteranMaster.id}" class="reference-link">
                {data.veteranMaster.name}
              </a>, the Veteran Master,
            {:else}The Veteran Master{/if}
            resets veteran skills for 10&#8239;000 gold and one
            {#if data.redemptionToken}
              <ItemLink
                itemId={data.redemptionToken.id}
                itemName={data.redemptionToken.name}
                colorClass={getQualityTextColorClass(
                  data.redemptionToken.quality,
                )}
                tooltipHtml={data.redemptionToken.tooltip_html}
                imageAvailable={data.redemptionToken.visual_public_path}
              />
            {:else}
              <a href="/items/token_of_redemption" class="reference-link">
                Token of Redemption
              </a>
            {/if}.
          </span>
        </p>
        <GameBugNote id="veteran-points" />
      </div>
    </Card.Content>
  </Card.Root>

  <Card.Root id="macros" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="mechanics">Skillbar Macros</Card.Title>
    </Card.Header>
    <Card.Content class="space-y-6 text-sm text-muted-foreground">
      <div class="space-y-2">
        <h3 class="font-semibold text-foreground">Create and Save</h3>
        <!-- Source: server-scripts/UISkillbar.cs:Awake,OpenMacroMenu; server-scripts/UISkillbarSlot.cs:OnPointerClick; server-scripts/UISkillbarMacros.cs:Open,OpenEditor,Save,Delete — right-click an empty slot to create a macro or an existing macro to edit or delete it. -->
        <!-- Source: server-scripts/UISkillbarMacros.cs:BuildIconSelector,Save — the editor's icon button opens a searchable icon list with a no-icon choice, and Save stores the choice. -->
        <p>
          Right-click an empty skillbar slot and choose Create Macro. Enter a
          name and commands, optionally pick an icon and a cooldown, then Save.
          Right-click an existing macro to open its editor, where you can change
          it or choose Delete.
        </p>
        <!-- Source: server-scripts/SkillbarMacro.cs:Validate; server-scripts/SkillbarMacroCommand.cs:TryParse; server-scripts/UISkillbarMacros.cs:Build — names allow 1-24 characters, with up to 5 lines of 240 characters each and at least one nonblank command. -->
        <!-- Source: server-scripts/UISkillbarMacros.cs:Save; server-scripts/SkillbarMacro.cs:Validate; server-scripts/SkillbarMacroSequence.cs:Start — the cooldown takes whole seconds from 0, meaning none, to 86400, and a macro on cooldown does not start. -->
        <p>
          Use a name of 1 to 24 characters and up to 5 command lines, each up to
          240 characters. Blank lines are ignored. At least one command is
          required. Cooldowns go up to 24 hours.
        </p>
        <!-- Source: server-scripts/UISkillbar.cs:HandleSlotClick,ApplySkillbarSlotDragState; server-scripts/GameManager.cs:SkillbarKeyPressed,ExtraSkillbarKeyPressed; server-scripts/PlayerSkillbar.cs:SaveMacro,Load,OnDragAndDrop_SkillbarSlot_SkillbarSlot — clicks and slot shortcuts run macros, unlocked slots allow moving them, and local skillbar preferences separate characters and specializations. -->
        <p>
          Click the macro or use its slot's shortcut to run it. Unlock the
          skillbar to drag it between slots. Macros are saved locally with your
          skillbar, separately for each character and specialization.
        </p>
        <!-- Source: server-scripts/UISkillbarMacros.cs:RefreshCompletions,MoveCompletion,AcceptCompletion; server-scripts/UIMacroCommandInput.cs:OnUpdateSelected; server-scripts/SkillbarMacroCompletion.cs:GetSuggestions — the editor suggests commands, learned active skills, carried usable items, companion orders and living active mercenary names; arrow keys move the highlight and Enter or Tab accepts it. -->
        <p>
          The editor suggests commands, learned active skills, carried usable
          items, companion orders, and your mercenaries' names as you type. Pick
          one with the arrow keys and Enter or Tab, or click it. A double quote
          after a skill name or <code>/follow</code> lists nearby allies.
        </p>
      </div>

      <div class="space-y-2">
        <h3 class="font-semibold text-foreground">Commands</h3>
        <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParse,Split; server-scripts/UISkillbar.cs:FindMacroSkill,FindMacroItem,MacroNameArgument — commands and full English or current-language names are case-insensitive, and skill or item names may have enclosing double quotes. -->
        <p>
          Use the full English skill or item name, or its name in your current
          game language. Commands and names ignore letter case, and double
          quotes around a skill or item name are optional.
        </p>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-left text-sm">
            <thead>
              <tr class="border-b">
                <th class="p-2 font-medium text-foreground">Command</th>
                <th class="p-2 font-medium text-foreground">Action</th>
              </tr>
            </thead>
            <tbody class="[&>tr:nth-child(even)]:bg-muted/30">
              <!-- Source: server-scripts/UISkillbar.cs:ExecuteMacroCommand,UseEntry — cast requires a learned non-passive skill and uses the normal skillbar action. -->
              <tr class="border-b">
                <td class="p-2"><code>/cast skill name</code></td>
                <td class="p-2">Use a learned active skill.</td>
              </tr>
              <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParseTarget; server-scripts/PlayerSkills.cs:SupportsNamedAlly,AllyCastError,ApproachNamedAlly; server-scripts/Player.cs:MacroAllies — heals and buffs that can target others reach yourself, a player or a mercenary by name, walk into range for up to 30 seconds, and leave the selected target unchanged. -->
              <tr class="border-b">
                <td class="p-2"><code>/cast skill name "Name"</code></td>
                <td class="p-2">
                  Use a heal or buff on the player or party mercenary with that
                  name and keep your own target. You walk into range if needed.
                  Moving yourself cancels it.
                </td>
              </tr>
              <!-- Source: server-scripts/UISkillbar.cs:ExecuteMacroCommand,FindMacroItem; server-scripts/PlayerInventory.cs:EnumeratePreferredSlotsOrdered — item lookup searches inventory slots, including backpack storage, and requires a usable item. -->
              <tr class="border-b">
                <td class="p-2"><code>/useitem item name</code></td>
                <td class="p-2">Use an item in your inventory or backpacks.</td>
              </tr>
              <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParse,TryParseCompanionOrder; server-scripts/UISkillbar.cs:ExecuteCompanionMacro — mercenary orders name one active mercenary, quoted when the name has a space, or all of them. -->
              <tr class="border-b">
                <td class="p-2">
                  <code>/mercenary name order</code> or
                  <code>/mercenary all order</code>
                </td>
                <td class="p-2">
                  Give an order to one of your active mercenaries, or to all of
                  them. Put a name that contains a space in double quotes.
                </td>
              </tr>
              <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParse,TryParseCompanionOrder; server-scripts/UISkillbar.cs:ExecuteCompanionMacro — pet orders go to the active combat pet, never a familiar. -->
              <tr class="border-b">
                <td class="p-2"><code>/pet order</code></td>
                <td class="p-2">
                  Give an order to your combat companion. Familiars do not take
                  orders.
                </td>
              </tr>
              <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParse; server-scripts/UISkillbar.cs:ExecuteMacroCommand — say and s send local chat. -->
              <tr class="border-b">
                <td class="p-2">
                  <code>/say message</code> or <code>/s message</code>
                </td>
                <td class="p-2">Speak nearby.</td>
              </tr>
              <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParse; server-scripts/UISkillbar.cs:ExecuteMacroCommand — party and p submit party chat. -->
              <tr class="border-b">
                <td class="p-2">
                  <code>/party message</code> or <code>/p message</code>
                </td>
                <td class="p-2">Send a party message.</td>
              </tr>
              <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParse; server-scripts/UISkillbar.cs:ExecuteMacroCommand — guild and g submit guild chat. -->
              <tr class="border-b">
                <td class="p-2">
                  <code>/guild message</code> or <code>/g message</code>
                </td>
                <td class="p-2">Send a guild message.</td>
              </tr>
              <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParse; server-scripts/UISkillbar.cs:ExecuteMacroCommand — whisper and w submit the recipient and message to whisper chat. -->
              <tr class="border-b">
                <td class="p-2">
                  <code>/whisper player message</code> or
                  <code>/w player message</code>
                </td>
                <td class="p-2">Whisper to a player.</td>
              </tr>
              <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParse; server-scripts/Player.cs:TryFollowSelectedPlayer,TryFollowAlly,MacroAllies — follow without a name uses the selected living player in the same zone; a quoted name selects a player or mercenary. -->
              <tr class="border-b">
                <td class="p-2">
                  <code>/follow</code> or <code>/follow "Name"</code>
                </td>
                <td class="p-2">
                  Follow your selected living player in the same zone, or the
                  player or party mercenary with that name.
                </td>
              </tr>
              <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParse — pause accepts integer tenths from 1 through 600. -->
              <tr>
                <td class="p-2"><code>/pause number</code></td>
                <td class="p-2">
                  Wait 0.1 to 60 seconds. Use a whole number from 1 to 600, in
                  tenths of a second.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <!-- Source: server-scripts/UISkillbar.cs:ExecuteMacroCommand — chat replaces lowercase %t with the current target's entity name, or an empty string without a target. -->
        <p>
          In chat commands, <code>%t</code> becomes your current target's name
          when that line runs. It becomes empty text if you have no target. For
          example: <code>/p Attacking %t</code>.
        </p>
        <!-- Source: server-scripts/UISkillbar.cs:ExecuteCompanionMacro; server-scripts/Pet.cs:SetIndividualHoldPosition,ComeHereNow,UserCode_CmdAttackTarget__NetworkIdentity__NetworkConnectionToClient,UserCode_CmdSetAggresiveStance__Boolean__NetworkConnectionToClient; server-scripts/Player.cs:UserCode_CmdSetHoldPositionPets__Boolean — attack needs an attackable target within 15 units; hold and follow change only the ordered companion until a group hold order resets them. -->
        <p>
          The orders are <code>attack</code>, <code>aggressive</code>,
          <code>defensive</code>, <code>hold</code> and <code>follow</code>.
          <code>attack</code> needs a target within 15 yd. <code>hold</code>
          and <code>follow</code> work like
          <a href="/mercenaries#commands" class="reference-link">
            Hold Position and Come Here
          </a>, but only for the companions you name.
        </p>
      </div>

      <div class="space-y-2">
        <h3 class="font-semibold text-foreground">Timing and Limits</h3>
        <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParse; server-scripts/SkillbarMacroSequence.cs:Tick — a pause-prefixed combined line executes one command before its delay. -->
        <p>
          <code>/pause 10</code> waits 1 second. To combine a command and a
          pause on one line, use <code>/pause 50, /cast Grand Symphony</code>.
          This attempts Grand Symphony first, then waits 5 seconds before the
          next line. Only one command can follow the comma.
        </p>
        <!-- Source: server-scripts/SkillbarMacroSequence.cs:Start,Tick; server-scripts/UISkillbar.cs:ExecuteMacroCommand,UseEntry; server-scripts/PlayerSkills.cs:TryUse — commands run once in order without cast-aware waits or macro retries, while ordinary skill use retains its queue, movement, and requirement checks. -->
        <p>
          Commands run once, from top to bottom. The macro does not loop, wait
          for casts or cooldowns, or retry failed actions. Add pauses for your
          cast times. Skills have the same target, range, resource, equipment,
          and cooldown requirements as when you use them directly. They can
          queue behind your current cast or move you into range. Only a cast on
          a named ally makes the macro wait until that cast starts.
        </p>
        <!-- Source: server-scripts/UISkillbar.cs:ExecuteMacroCommand,ExecuteCompanionMacro; server-scripts/SkillbarMacroSequence.cs:Tick — unknown, unlearned or passive skills, missing usable items, companion orders that no companion receives, unmatched or ambiguous ally names and named casts that never start stop the sequence, but cooldown warnings and unsuccessful ordinary actions do not. -->
        <p>
          An unknown, unlearned, or passive skill, or a missing usable item,
          stops the remaining commands. So does a companion order with no living
          active companion to take it, or an attack order without an attackable
          target in reach, a name that no living ally or more than one ally in
          your zone has, or a cast on a named ally that can't start. A cooldown
          warning does not stop the sequence. Failed target, range, or resource
          checks and an invalid follow target do not stop the remaining commands
          either.
        </p>
      </div>

      <div class="space-y-2">
        <h3 class="font-semibold text-foreground">Stopping a Macro</h3>
        <!-- Source: server-scripts/GameManager.cs:OnCancelActionKeyPressed; server-scripts/UISkillbar.cs:TryRunMacro; server-scripts/SkillbarMacroSequence.cs:Start,Stop — Cancel stops the sequence, the same macro toggles it off, and a different macro replaces it. -->
        <p>
          Use your Cancel action to stop the remaining commands. Activating the
          same macro again stops it. Starting a different macro replaces the
          current sequence.
        </p>
        <!-- Source: server-scripts/UISkillbar.cs:TickMacro; server-scripts/UISkillbarMacros.cs:Open; server-scripts/GameManager.cs:IsGameplayUIInputBlocked — sequences stop on death, inactive or changed characters, specialization or zone changes, stun, fear, barber use, blocking UI, confirmation or popup dialogs, and position jumps over 8 units between updates. -->
        <p>
          The sequence also stops on death, stun, fear, a character,
          specialization, or zone change, or an instant move of more than 8 yd,
          such as a teleport. Opening the macro editor, using the barber,
          opening the Adventurer's Guide, rebinding controls, or a confirmation
          or popup dialog also stops it.
        </p>
      </div>
    </Card.Content>
  </Card.Root>
</div>
