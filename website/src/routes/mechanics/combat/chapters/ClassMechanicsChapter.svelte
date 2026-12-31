<script lang="ts">
  import { valorDamageBonus } from "#lib/calculation/virtues.ts";
  import { bonusRange, virtueHref } from "#lib/virtues/display.ts";
  import RoundedTerm from "#lib/components/RoundedTerm.svelte";
  import Chapter from "#lib/components/reference/Chapter.svelte";
  import Formula from "#lib/components/reference/Formula.svelte";
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import RefTable from "#lib/components/reference/RefTable.svelte";
  import Topic from "#lib/components/reference/Topic.svelte";
  import {
    ATTRIBUTE_RATES,
    WILD_STRIKE_SHARE_PER_RANK,
  } from "#lib/calculation/attribute-rules.ts";
  import { formatPercent } from "#lib/calculation/format.ts";
  import { dealtRageCalculation } from "#lib/calculation/combat-rules.ts";
  import { MAX_CONVICTION } from "#lib/skills/paladin-rules.ts";
  import {
    parryDamage,
    receivedHitCalculation,
  } from "#lib/calculation/combat.ts";
</script>

<Chapter id="class-mechanics">
  <Topic id="rage-generation">
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — Warriors and Rogues gain Rage from auto attacks and targeted physical melee hits. -->
    <p>
      Warriors and Rogues gain Rage by dealing auto attacks and receiving
      targeted physical melee hits.
    </p>
    <!-- Source: server-scripts/Skills.cs:GetEnergyRecoveryBonus; NetworkManagerMMO.cs:OnStartServer — Charge, Frenzied Vigor and Prowess restore their listed Rage percentages each second. -->
    <p>
      <a href="/skills/charge">Charge</a>,
      <a href="/skills/frenzied_vigor">Frenzied Vigor</a> and
      <a href="/skills/prowess">Prowess</a> also restore their listed percentages
      of maximum Rage each second.
    </p>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — dealt-hit Rage counts auto-attack damage after mitigation and critical hits, before Ward and Mana Shield, capped at current target Health. -->
    <h4>Dealing an Auto Attack</h4>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt,GenerateRageOnAttack — auto attacks grant 25% of counted damage as Rage, rounded down. -->
    <Formula calculation={dealtRageCalculation} />
    <!-- Source: server-scripts/Combat.cs:DealDamageAt,GenerateRageOnHit — targeted physical melee hits grant received-hit Rage after mitigation and critical hits, before shields. -->
    <h4>Receiving a Targeted Physical Melee Hit</h4>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt,GenerateRageOnHit — received-hit Rage is 35% of the square root of damage, rounded down and bounded to 1–75 for positive damage. -->
    <Formula calculation={receivedHitCalculation()} />
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — projectiles and area attacks give no received-hit Rage, and Warrior and Rogue mercenaries follow the same Rage rules. -->
    <p>
      Projectiles and area attacks give no received-hit Rage. Warrior and Rogue
      mercenaries follow the same Rage rules.
    </p>
  </Topic>

  <Topic id="wild-strike">
    <!-- Source: server-scripts/DamageSkill.cs:GetWildStrikeDamageBonus,TryConsumeWildStrike — a Ranger follow-up consumes Wild Strike and multiplies its damage by 1 + 0.2 × rank. -->
    <p>
      The Ranger's <a href="/skills/wild_strike">Wild Strike</a> empowers the
      next melee auto attack (<a href="/skills/swift_slash">Swift Slash</a>) or
      bow auto attack (<a href="/skills/archer_shot">Archer Shot</a>).
    </p>
    <!-- Source: server-scripts/DamageSkill.cs:GetWildStrikeDamageBonus,TryConsumeWildStrike — any Ranger follow-up consumes Wild Strike, multiplies damage by 1 + 0.2 × rank and rounds, with no flat damage bonus. -->
    <p>
      Wild Strike multiplies the auto attack's starting damage by 100% + {ATTRIBUTE_RATES.wildStrikePerRank}
      per rank, <RoundedTerm />, so rank 5 deals {formatPercent(
        1 + 5 * WILD_STRIKE_SHARE_PER_RANK,
      )}. It adds no flat Attack Power.
    </p>
    <!-- Source: server-scripts/TargetDamageSkill.cs:ApplyDamage — a melee follow-up passes the magic damage override to DealDamageAt. -->
    <!-- Source: server-scripts/TargetProjectileSkill.cs:Apply — Apply consumes the override for a bow follow-up and passes it to the projectile effect. -->
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — DealDamageAt runs the common pipeline, mitigates Magic once, and instantiates the override effect. -->
    <!-- Source: server-scripts/TargetProjectileSkill.cs:Apply — a readied elemental arrow replaces the damage type after Wild Strike sets Magic. -->
    <p>
      The whole hit deals magic damage. On Archer Shot, a readied
      <a href="/mechanics/crafting#arrows">elemental arrow</a> overrides it with its
      own damage type.
    </p>
    <SeeAlso
      links={[{ href: "#resistance", label: "Defense by Damage Type" }]}
    />
  </Topic>

  <Topic id="parry">
    <!-- Source: server-scripts/Combat.cs:isParry,DealDamageAt — the current Parry cast must target the attacker and the incoming skill must be TargetDamageSkill with physical damage, and only Warrior learns Parry in the exported class list. -->
    <p>
      A Warrior can cast <a href="/skills/parry">Parry</a>, a veteran skill,
      while targeting the attacker. During the cast, Parry blocks a
      single-target physical melee hit from that attacker.
    </p>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — Ward and Mana Shield absorb before the Parry check; Parry returns half the remaining damage, rounded and bounded to 1–5,000. RoundToInt rounds the 50.5 result of a 101-damage hit to 50. -->
    <p>
      Your Ward and Mana Shield still absorb the hit first. Parry blocks the
      rest and returns half of it to the attacker, <RoundedTerm />, at least 1
      and at most 5&#8239;000. For example, 101 remaining damage returns
      {parryDamage(101)}.
    </p>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt; VirtueCombat.cs:ApplyValor — Valor raises the counter to an elite or boss after the 5,000 limit. -->
    <p>
      When the attacker is an elite or boss, an active
      <a href={virtueHref("valor")}>Valor</a> blessing adds
      {bonusRange(valorDamageBonus)} to the returned damage, rounded.
    </p>
  </Topic>

  <Topic id="assassination">
    <!-- Source: server-scripts/PlayerSkills.cs:CmdUse — Assasination requires current target Health at most one quarter of maximum Health, rounded to the nearest whole point. -->
    <p>
      The Rogue's <a href="/skills/assasination">Assassination</a> requires the
      target's current Hit Points to be at most 25% of its maximum Hit Points, <RoundedTerm
      />.
    </p>
  </Topic>

  <Topic id="reaper-form">
    <!-- Source: server-scripts/Skills.cs:GetFinalDamageDoT,GetBuffHealthRecoveryBonus; NetworkManagerMMO.cs:OnStartServer — Reaper Form loses its rounded maximum-Health percentage each second, bypassing normal DoT rules and BreakMezz. -->
    <p>
      <a href="/skills/reaper_form">Reaper Form</a> drains its listed percentage
      of your maximum Hit Points each second, <RoundedTerm />.
    </p>
    <!-- Source: server-scripts/Skills.cs:GetFinalDamageDoT,GetBuffHealthRecoveryBonus; NetworkManagerMMO.cs:OnStartServer — Reaper Form drain bypasses resistance, wards, critical ticks and Deathly Focus bonuses. -->
    <p>
      The drain ignores Armor Class, resists and Ward, is never critical and
      gets no Deathly Focus bonus.
    </p>
  </Topic>

  <Topic id="conviction">
    <!-- Source: server-scripts/PlayerSkills.cs:MaxConviction,GainConviction,ConvictionCost — a Paladin player holds up to 5 points. -->
    <p>
      Paladins build up <a href="/skills/conviction">Conviction</a>, at most {MAX_CONVICTION}
      points, and spend it on stronger forms of their skills. Paladin mercenaries
      do not use Conviction.
    </p>
    <h4>Gaining Conviction</h4>
    <RefTable caption="Ways to Gain Conviction">
      <thead>
        <tr>
          <th scope="col">Action</th>
          <th scope="col">Conviction</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <!-- Source: server-scripts/Combat.cs:DealDamageAt; PlayerSkills.cs:StrikeLanded — each PaladinStrikeSkill hit on a monster gives 1. -->
          <td>
            Hit a monster with
            <a href="/skills/hallowed_edge">Hallowed Edge</a> or
            <a href="/skills/hammer_of_reckoning">Hammer of Reckoning</a>
          </td>
          <td>1</td>
        </tr>
        <tr>
          <!-- Source: server-scripts/PlayerSkills.cs:OnMonsterAttack — the marked monster's next attack during Sacred Oath gives 1, or 2 when blocked with a shield. -->
          <td>
            Get attacked during <a href="/skills/sacred_oath">Sacred Oath</a> by the
            monster you hit with Hallowed Edge
          </td>
          <td>1, or 2 if you block with a shield</td>
        </tr>
        <tr>
          <!-- Source: server-scripts/PlayerSkills.cs:OnMonsterAttack; Combat.cs:DealDamageAt — an avoided targeted physical monster attack with a usable shield gives 1 every 3s, or 2 with Vigil of Dawn or a Vow of Valor roll. -->
          <td>
            Block a monster's single-target physical attack with a shield, once
            every 3 seconds
          </td>
          <td>
            1, or 2 during <a href="/skills/vigil_of_dawn">Vigil of Dawn</a>.
            <a href="/skills/vow_of_valor">Vow of Valor</a> adds a chance for 2 at
            other times
          </td>
        </tr>
        <tr>
          <!-- Source: server-scripts/PlayerSkills.cs:MarkChallenge,UpdatePaladin; Combat.cs:DealDamageAt. -->
          <td>
            Make a monster that attacks a party ally turn to you within 2
            seconds of <a href="/skills/shield_of_judgment">
              Shield of Judgment
            </a>
          </td>
          <td>1</td>
        </tr>
        <tr>
          <!-- Source: server-scripts/PlayerSkills.cs:OnRescueHeal; TargetHealSkill.cs:Apply; AreaHealSkill.cs:Apply. -->
          <td>
            Heal a party ally below 30% of their maximum Hit Points in combat
            with <a href="/skills/merciful_light">Merciful Light</a>,
            <a href="/skills/lay_on_hands">Lay on Hands</a> or
            <a href="/skills/chorus_of_mercy">Chorus of Mercy</a>, once every 10
            seconds
          </td>
          <td>1</td>
        </tr>
        <tr>
          <!-- Source: server-scripts/Skills.cs:AbsorbWithWards; PaladinVigilSkill.cs:GrantProtector. -->
          <td>
            Have a monster's hit use up your
            <a href="/skills/aegis_of_light">Aegis of Light</a> within 16 yd of you
          </td>
          <td>1</td>
        </tr>
      </tbody>
    </RefTable>
    <!-- Source: server-scripts/PaladinBeaconSkill.cs:IsCompanion — the Paladin's party, its mercenaries and its companions, but no familiars. -->
    <p>
      Party allies are the members of your party and all of your party's
      mercenaries and companions, including your own. Familiars do not count.
    </p>
    <h4>Losing Conviction</h4>
    <!-- Source: server-scripts/PlayerSkills.cs:GainConviction,UpdatePaladin; server-scripts/Skills.cs:OnDeath — a point fades every 5s once 20s have passed since the last gain and 23s since the last combat action. -->
    <p>
      Conviction fades by 1 point every 5 seconds. This starts 20 seconds after
      you last gained Conviction and 23 seconds after your last combat action,
      whichever is later. You lose all of it when you die.
    </p>
    <h4>Spending Conviction</h4>
    <!-- Source: server-scripts/PlayerSkills.cs:SpendConviction — each skill spends its cost whenever enough points are there and otherwise works in its ordinary form. -->
    <p>
      These skills always spend Conviction when you have enough. With less, they
      work in their ordinary form.
    </p>
    <!-- Source: server-scripts/PlayerSkills.cs:ConvictionCost,StartLastSanctuary; PaladinMercySkill.cs:GetHealingAmount; Skills.cs:StartCast; FrontalDamageSkill.cs:Apply; Combat.cs:DealDamageAt; PaladinSacrificeSkill.cs:Apply; PaladinAegisSkill.cs:EmpoweredWard; PaladinPartySkill.cs:TryActivate. -->
    <RefTable caption="Skills That Spend Conviction">
      <thead>
        <tr>
          <th scope="col">Skill</th>
          <th scope="col">Cost</th>
          <th scope="col">Stronger Form</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">
            <a href="/skills/merciful_light">Merciful Light</a>
          </th>
          <td>2</td>
          <td>Instant cast and 50% more healing</td>
        </tr>
        <tr>
          <th scope="row"><a href="/skills/dawncleave">Dawncleave</a></th>
          <td>2</td>
          <td>50% more damage and twice the threat</td>
        </tr>
        <tr>
          <th scope="row">
            <a href="/skills/sunsteel_verdict">Sunsteel Verdict</a>
          </th>
          <td>3</td>
          <td>50% more damage, ignores 40% of Magic Resist</td>
        </tr>
        <tr>
          <th scope="row">
            <a href="/skills/divine_sacrifice">Divine Sacrifice</a>
          </th>
          <td>3</td>
          <td>10% larger share of the damage to allies</td>
        </tr>
        <tr>
          <th scope="row">
            <a href="/skills/aegis_of_light">Aegis of Light</a>
          </th>
          <td>3</td>
          <td>8 instead of 2.5 Ward per point of Wisdom</td>
        </tr>
        <tr>
          <th scope="row">
            <a href="/skills/intercession">Intercession</a>
          </th>
          <td>3</td>
          <td>Lasts 12 instead of 8 seconds</td>
        </tr>
        <tr>
          <th scope="row">
            <a href="/skills/last_sanctuary">Last Sanctuary</a>
          </th>
          <td>3</td>
          <td>Empowers all of its auras for the first 8 seconds</td>
        </tr>
      </tbody>
    </RefTable>
    <h4>Empowering an Aura</h4>
    <!-- Source: server-scripts/PlayerSkills.cs:TryUse,CmdInvokePaladinAura,SpendConviction,StartLastSanctuary; PaladinAuraSkill.cs:EmpowerDuration — using the active aura at 3 points, or any other 3-point spend except Last Sanctuary's, empowers it for 15s plus Divine Resonance. -->
    <p>
      Using your active aura again with 3 or more Conviction spends 3 and
      empowers the aura for 15 seconds. The skills above that cost 3 also
      empower your active aura, except Last Sanctuary, which empowers all of its
      auras for its own time.
      <a href="/skills/divine_resonance">Divine Resonance</a> makes the 15 seconds
      longer.
    </p>
    <!-- Source: server-scripts/PaladinAuraSkill.cs:Power; Combat.cs:blockChance; PlayerSkills.cs:RefreshPaladinAura. -->
    <ul>
      <li>
        <a href="/skills/aura_of_devotion">Aura of Devotion</a> gives you 10% Block
        Chance.
      </li>
      <li>
        <a href="/skills/aura_of_retribution">Aura of Retribution</a> deals twice
        the damage.
      </li>
      <li>
        <a href="/skills/aura_of_sanctuary">Aura of Sanctuary</a> gives 50 more of
        each resist.
      </li>
      <li>
        <a href="/skills/aura_of_mercy">Aura of Mercy</a> heals everyone it reaches
        for 4% of their maximum Hit Points and adds 4% healing received.
      </li>
    </ul>
    <!-- Source: server-scripts/PaladinDevotionSkill.cs:OnConvictionSpent. -->
    <p>
      With <a href="/skills/kindled_mercy">Kindled Mercy</a>, each point you
      spend also shortens the remaining cooldown of Lay on Hands.
    </p>
    <SeeAlso
      links={[
        { href: "#ward-and-mana-shield", label: "Ward and Mana Shield" },
        { href: "#damage-shields", label: "Damage Shields" },
      ]}
    />
  </Topic>
</Chapter>
