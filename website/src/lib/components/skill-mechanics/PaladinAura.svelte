<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import Calculation from "#lib/components/Calculation.svelte";
  import {
    auraCalculation,
    empoweredAuraText,
  } from "#lib/skills/paladin-aura.ts";
  import { formatLinear } from "#lib/skills/skill-format.ts";
  import { formatSeconds } from "#lib/calculation/format.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
  const mercenary = $derived(skill.is_mercenary_skill);
  const kind = $derived(skill.paladin_aura_kind!);
  const healingLinks = $derived(
    kind === "Mercy"
      ? [{ href: "/mechanics/combat#heal-bonus", label: "Wisdom Heal Bonus" }]
      : [],
  );
</script>

<div class="space-y-3">
  <h3 class="font-semibold">Aura</h3>
  <Calculation calculation={auraCalculation(skill)} />
  <div class="space-y-1 text-muted-foreground">
    <!-- Source: server-scripts/BardSongSkill.cs:CollectPartyInRange,AddPlayerAndFollowers; PlayerSkills.cs:RefreshPaladinAura; PaladinMercenarySkills.cs:Pulse — the owner's party in the same zone and range, with mercenaries and companions but not familiars. -->
    <p>
      The aura reaches you and your party, including mercenaries and companions,
      within {formatLinear(skill.cast_range, " yd")} of {mercenary
        ? "the mercenary"
        : "you"}. It does not reach familiars.
    </p>
    {#if kind === "Devotion"}
      <!-- Source: server-scripts/Buff.cs:fearResistChanceBonus,criticalResistBonus — Devotion adds its value to both stats. -->
      <p>
        Critical Resist lowers the extra damage of
        <a class="reference-link" href="/mechanics/combat#critical-hits">
          critical hits
        </a>. Fear Resist is the chance to resist a
        <a class="reference-link" href="/mechanics/combat#fear">fear</a>.
      </p>
    {:else if kind === "Retribution"}
      <!-- Source: server-scripts/Combat.cs:DealDamageAt,ApplyDamageShield; PaladinAuraSkill.cs:ReflectedDamage — Retribution joins the damage shields; the attacker's Magic Resist counts fully against a mercenary's aura and 75% against a player's. -->
      <p>
        It hurts attackers like a
        <a class="reference-link" href="/mechanics/combat#damage-shields">
          damage shield
        </a>. The attacker's Magic Resist reduces the damage{mercenary
          ? "."
          : ", but only 75% of it counts."}
      </p>
      {#if !mercenary}
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — an avoided physical hit also triggers a player's Retribution when the target has a usable shield. -->
        <p>
          A physical attack that is blocked or misses also hurts the attacker if
          its target has a usable shield.
        </p>
      {/if}
    {:else if kind === "Mercy"}
      <!-- Source: server-scripts/VirtueCombat.cs:ReceivedHealing — Mercy and Compassion add up before they multiply the heal. -->
      <p>It adds to the Compassion blessing.</p>
    {/if}
    <!-- Source: server-scripts/PaladinAuraSkill.cs:Offer — of two auras of one kind the stronger stays. -->
    <p>
      If two auras of the same kind reach you, only the stronger one counts.
    </p>
    {#if mercenary}
      <!-- Source: server-scripts/PaladinMercenarySkills.cs:selectedAura,CmdSelectAura; UIEquipmentMercenary.cs:CreateAuraButton — one selected aura, Devotion first, and a change starts every aura's cooldown. -->
      <p>
        The mercenary keeps one aura active, at first Aura of Devotion. You
        choose the aura in its equipment window. A change puts all of its auras
        on a {formatLinear(skill.cooldown, "s")} cooldown.
      </p>
      <!-- Source: server-scripts/PaladinAuraSkill.cs:Empowered — only a player's aura can be empowered. -->
      <p>A mercenary's aura cannot be empowered.</p>
    {:else}
      <!-- Source: server-scripts/PlayerSkills.cs:TogglePaladinAura,StartLastSanctuary and server-scripts/Skills.cs:OnDeath — one aura at a time outside Last Sanctuary, a switch starts every aura's cooldown, and death ends the aura. -->
      <p>
        You can keep one aura active. Starting another one puts all of your
        auras on a {formatLinear(skill.cooldown, "s")} cooldown. The aura ends when
        you die.
      </p>
      <p>
        <a class="reference-link" href="/skills/last_sanctuary">
          Last Sanctuary
        </a> activates all of your learned auras at once for a short time.
      </p>
    {/if}
  </div>
  {#if mercenary && healingLinks.length > 0}
    <SeeAlso links={healingLinks} />
  {/if}
</div>
{#if !mercenary}
  <div class="space-y-1">
    <h3 class="font-semibold">Empowered Aura</h3>
    <!-- Source: server-scripts/PlayerSkills.cs:TryUse,CmdInvokePaladinAura,TogglePaladinAura; PaladinAuraSkill.cs:EmpowerDuration. -->
    <p>
      Use the active aura again with {skill.conviction_cost} or more Conviction to
      empower it for {formatSeconds(skill.paladin_aura_empower_duration)}. This {empoweredAuraText(
        kind,
      )}.
    </p>
    <div class="space-y-1 text-muted-foreground">
      <p>
        With less Conviction, using the active aura again turns it off. While it
        is empowered, you cannot empower it again this way.
      </p>
      <!-- Source: server-scripts/PlayerSkills.cs:ConvictionCost,SpendConviction — every other skill that spends 3 Conviction, except Last Sanctuary, empowers the active aura and restarts its time. -->
      <p>
        <a class="reference-link" href="/skills/sunsteel_verdict">
          Sunsteel Verdict
        </a>,
        <a class="reference-link" href="/skills/divine_sacrifice">
          Divine Sacrifice
        </a>,
        <a class="reference-link" href="/skills/aegis_of_light">
          Aegis of Light
        </a>
        and
        <a class="reference-link" href="/skills/intercession">Intercession</a>
        also empower the active aura when they spend Conviction. If it is already
        empowered, its time starts over.
      </p>
      <!-- Source: server-scripts/PaladinAuraSkill.cs:EmpowerDuration; PaladinDevotionSkill.cs:ResonanceSecondsPerRank. -->
      <p>
        <a class="reference-link" href="/skills/divine_resonance">
          Divine Resonance
        </a>
        makes the time longer.
      </p>
    </div>
    <SeeAlso
      links={[
        ...healingLinks,
        { href: "/mechanics/combat#conviction", label: "Conviction" },
      ]}
    />
  </div>
{/if}
