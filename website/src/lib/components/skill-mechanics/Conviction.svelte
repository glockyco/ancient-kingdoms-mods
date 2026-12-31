<script lang="ts">
  import { formatSeconds } from "#lib/calculation/format.ts";
  import { MAX_CONVICTION } from "#lib/skills/paladin-rules.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
</script>

<div class="space-y-1">
  <h3 class="font-semibold">Conviction</h3>
  {#if skill.id === "conviction"}
    <!-- Source: server-scripts/PlayerSkills.cs:MaxConviction; UIBuffSlot.cs:ConvictionDisplay. -->
    <p>
      The number on this buff is your current Conviction, up to {MAX_CONVICTION}.
    </p>
  {:else if skill.id === "sacred_oath"}
    <!-- Source: server-scripts/PlayerSkills.cs:StrikeLanded,OnMonsterAttack — the marked monster's next damaging hit or shield-blocked attack uses up the oath. -->
    <p>
      The monster you hit with
      <a class="reference-link" href="/skills/hallowed_edge">Hallowed Edge</a>
      gives you 1 Conviction with its next attack, or 2 if you block it with a shield.
      That attack ends Sacred Oath.
    </p>
  {:else if skill.id === "hallowed_edge"}
    <!-- Source: server-scripts/Combat.cs:DealDamageAt; PlayerSkills.cs:StrikeLanded,OnMonsterAttack. -->
    <p>
      A hit on a monster gives you 1 Conviction and
      <a class="reference-link" href="/skills/sacred_oath">Sacred Oath</a>. The
      monster's next attack on you within 6 seconds then gives 1 more, or 2 if
      you block it with a shield.
    </p>
  {:else if skill.id === "hammer_of_reckoning"}
    <!-- Source: server-scripts/Combat.cs:DealDamageAt; PlayerSkills.cs:StrikeLanded. -->
    <p>A hit on a monster gives you 1 Conviction.</p>
  {:else if skill.id === "shield_of_judgment"}
    <!-- Source: server-scripts/Combat.cs:DealDamageAt; PlayerSkills.cs:MarkChallenge,UpdatePaladin. -->
    <p>
      If the monster was attacking a member of your party, a mercenary or a
      companion and turns to you within 2 seconds, you gain 1 Conviction.
    </p>
  {:else if skill.id === "vigil_of_dawn"}
    <!-- Source: server-scripts/PlayerSkills.cs:OnMonsterAttack. -->
    <p>
      While it is active, a shield block gives you 2 Conviction instead of 1. A
      block can give Conviction once every 3 seconds.
    </p>
  {:else if skill.id === "aegis_of_light"}
    <!-- Source: server-scripts/Skills.cs:AbsorbWithWards; PaladinVigilSkill.cs:GrantProtector — only a monster's direct hit counts, within 16 yd of the living Paladin. -->
    <p>
      If a monster's direct hit uses up the Ward while you are within 16 yd of
      its wearer, you gain 1 Conviction. Damage over time does not count.
    </p>
  {:else if skill.id === "merciful_light" || skill.id === "lay_on_hands" || skill.id === "chorus_of_mercy"}
    <!-- Source: server-scripts/PlayerSkills.cs:OnRescueHeal; TargetHealSkill.cs:Apply; AreaHealSkill.cs:Apply — one shared 10s timer for every rescue heal. -->
    <p>
      In combat, healing a party member, mercenary or companion who is below 30%
      of their maximum Hit Points gives you 1 Conviction. This works once every
      10 seconds across all of your heals.
    </p>
  {/if}

  {#if skill.conviction_cost > 0}
    <!-- Source: server-scripts/PlayerSkills.cs:ConvictionCost,SpendConviction. -->
    <p>
      With {skill.conviction_cost} or more Conviction, the skill always spends
      {skill.conviction_cost}.
      {#if skill.id === "merciful_light"}
        <!-- Source: server-scripts/PlayerSkills.cs:StartCast,CanQuicken; Skills.cs:StartCast; PaladinMercySkill.cs:GetHealingAmount — the 50% applies after the Wisdom bonus and before the critical roll. -->
        The cast is then instant, and the heal restores 50% more after the Wisdom
        bonus, rounded.
      {:else if skill.id === "dawncleave"}
        <!-- Source: server-scripts/FrontalDamageSkill.cs:Apply — Conviction is spent only when at least one enemy is in the arc. -->
        It then deals 50% more damage, rounded, and generates twice the threat. If
        no enemy is in front of you, it spends nothing.
      {:else if skill.id === "sunsteel_verdict"}
        <!-- Source: server-scripts/Combat.cs:DealDamageAt,GetProbResistMagic — the points are spent before the resist roll, and Magic Resist counts 60% for the roll and the reduction. -->
        It then deals 50% more damage, rounded, and ignores 40% of the target's Magic
        Resist, both for the chance to resist and for the damage reduction. If the
        target resists it, the Conviction is still spent.
      {:else if skill.id === "divine_sacrifice"}
        <!-- Source: server-scripts/PaladinSacrificeSkill.cs:Apply. -->
        You then take a 10% larger share, such as 20% instead of 10% at rank 1.
      {:else if skill.id === "last_sanctuary"}
        <!-- Source: server-scripts/PlayerSkills.cs:StartLastSanctuary,EmpowerEnd — a fixed time without Divine Resonance's bonus. -->
        All auras it activates are then empowered for the first {formatSeconds(
          skill.paladin_party_empowered_duration,
        )}. Divine Resonance does not make this time longer.
      {:else if skill.id === "aegis_of_light"}
        <!-- Source: server-scripts/PaladinAegisSkill.cs:EmpoweredWard,TryGrantBuff — the larger share replaces the ordinary one, and a refused Ward spends nothing. -->
        Each point of Wisdom then adds {formatNumber(
          skill.paladin_empowered_ward_per_wisdom,
        )} instead of {formatNumber(skill.ward_per_attribute)} to the Ward, rounded.
      {:else if skill.id === "intercession"}
        <!-- Source: server-scripts/PaladinPartySkill.cs:TryActivate. -->
        It then lasts {formatSeconds(skill.paladin_party_empowered_duration)} instead
        of {formatSeconds(skill.duration_base)}.
      {/if}
    </p>
    {#if skill.conviction_cost === 3 && skill.id !== "last_sanctuary"}
      <!-- Source: server-scripts/PlayerSkills.cs:SpendConviction,StartLastSanctuary — spending 3 points empowers the active aura, except for Last Sanctuary. -->
      <p>
        Spending the Conviction also
        <a class="reference-link" href="/mechanics/combat#conviction">
          empowers your active aura
        </a>.
      </p>
    {/if}
  {/if}
  <p class="text-muted-foreground">
    See <a class="reference-link" href="/mechanics/combat#conviction">
      how to gain and spend Conviction
    </a>.
  </p>
</div>
