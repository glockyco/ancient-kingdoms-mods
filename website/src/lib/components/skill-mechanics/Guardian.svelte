<script lang="ts">
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
</script>

<div class="space-y-1">
  <h3 class="font-semibold">Damage Reduction</h3>
  <!-- Source: server-scripts/Combat.cs:DealDamageAt; PaladinGuardianSkill.cs:Protect — guardian buffs cut a monster's direct hit after defenses, Ward and Mana Shield, rounded, to no less than 1. -->
  <p>
    It reduces a monster's direct hit after Armor Class, resists, Ward and Mana
    Shield. The result is rounded, and at least 1 damage remains.
  </p>
  <div class="space-y-1 text-muted-foreground">
    {#if skill.paladin_guardian_intercepts}
      <!-- Source: server-scripts/PaladinGuardianSkill.cs:Protect — the intercepting buff is removed by the first hit that has damage left. -->
      <p>
        The first hit that gets through ends the effect. A hit that Ward or Mana
        Shield absorbs completely does not.
      </p>
    {:else}
      <!-- Source: server-scripts/PaladinGuardianSkill.cs:Protect — a player needs a usable shield and no movement when the hit lands. -->
      <p>
        You must stand still and have a usable shield when the hit lands. Moving
        does not end the effect.
      </p>
    {/if}
    <!-- Source: server-scripts/PaladinGuardianSkill.cs:Protect — the remaining shares of all guardian buffs multiply. -->
    <p>
      If <a class="reference-link" href="/skills/hold_the_line">
        Hold the Line
      </a>
      and
      <a class="reference-link" href="/skills/intercession">Intercession</a>
      are both active, the second reduces what the first leaves. See
      <a class="reference-link" href="/mechanics/combat#ward-and-mana-shield">
        Ward and Mana Shield
      </a>.
    </p>
  </div>
</div>
