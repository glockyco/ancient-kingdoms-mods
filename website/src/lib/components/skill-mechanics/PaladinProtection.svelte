<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import { formatSeconds } from "#lib/calculation/format.ts";
  import { formatLinear } from "#lib/skills/skill-format.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
</script>

<div class="space-y-1">
  {#if skill.id === "last_sanctuary"}
    <h3 class="font-semibold">All Auras at Once</h3>
    <!-- Source: server-scripts/PlayerSkills.cs:StartLastSanctuary,RefreshPaladinAura,EndLastSanctuary — every learned aura at its own rank reaches the party within Last Sanctuary's range, and only the former aura stays afterwards. -->
    <p>
      For {formatSeconds(skill.duration_base)}, every aura you have learned
      reaches you and your party within {formatLinear(skill.cast_range, " yd")},
      each at its own rank. Afterwards, the aura you had active before
      continues.
    </p>
    <!-- Source: server-scripts/PlayerSkills.cs:StartLastSanctuary,TryUse,TogglePaladinAura — without a learned aura the cast is refused, and the auras cannot be switched while it is active. -->
    <p class="text-muted-foreground">
      You need at least one learned aura to cast it. While it is active, you
      cannot switch or empower auras yourself.
    </p>
  {:else if skill.id === "divine_favor"}
    <h3 class="font-semibold">Fatal Damage</h3>
    <!-- Source: server-scripts/Health.cs:ApplyDamage; EnergyResource.cs:Recover; PlayerSkills.cs:HasDivineFavor,TriggerDivineFavor — direct hits, damage shields, traps and damage-over-time ticks all take Health through ApplyDamage. -->
    <p>
      The next damage that would kill you restores all of your Hit Points
      instead and ends the effect. This includes damage over time.
    </p>
  {:else}
    <h3 class="font-semibold">Damage Reduction</h3>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt; PaladinPartySkill.cs:ReduceDamage; PaladinAfterglowSkill.cs:ReduceDamage — both cut the hit of a DamageSkill before Ward and Mana Shield, Intercession first. -->
    <p>
      It reduces direct hits after Armor Class and resists, before Ward and Mana
      Shield absorb them. The amount is rounded. Damage over time ignores it.
    </p>
    <div class="space-y-1 text-muted-foreground">
      {#if skill.id === "intercession"}
        <!-- Source: server-scripts/PaladinPartySkill.cs:TryActivate; BardSongSkill.cs:CollectPartyInRange — the party in range with mercenaries and companions but not familiars. A stronger or longer Intercession stays. -->
        <p>
          It reaches you and your party, including mercenaries and companions,
          within {formatLinear(skill.cast_range, " yd")}. It does not reach
          familiars. Two Paladins' Intercessions do not add up.
        </p>
      {:else}
        <!-- Source: server-scripts/PaladinAfterglowSkill.cs:HitLimit. -->
        <p>
          It takes at most {formatNumber(skill.paladin_afterglow_hit_limit)} damage
          off one hit, plus {formatNumber(
            skill.paladin_afterglow_hit_limit_per_wisdom,
          )} per point of your Wisdom.
        </p>
      {/if}
    </div>
    <SeeAlso
      links={[
        {
          href: "/mechanics/combat#ward-and-mana-shield",
          label: "Ward and Mana Shield",
        },
      ]}
    />
  {/if}
</div>
