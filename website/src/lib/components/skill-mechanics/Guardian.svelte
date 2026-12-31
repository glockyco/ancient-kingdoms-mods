<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
</script>

<div class="space-y-1">
  <h3 class="font-semibold">Damage Reduction</h3>
  <!-- Source: server-scripts/Combat.cs:DealDamageAt; PaladinGuardianSkill.cs:Protect — Hold the Line cuts a monster's direct hit after defenses, Ward and Mana Shield, rounded, to no less than 1. -->
  <p>
    It reduces a monster's direct hit after Armor Class, resists, Ward and Mana
    Shield. The result is rounded, and at least 1 damage remains.
  </p>
  <div class="space-y-1 text-muted-foreground">
    <!-- Source: server-scripts/PaladinGuardianSkill.cs:Protect — a player needs a usable shield and no movement when the hit lands. -->
    <p>
      You must stand still and have a usable shield when the hit lands. Moving
      does not end the effect.
    </p>
  </div>
  <SeeAlso
    links={[
      {
        href: "/mechanics/combat#ward-and-mana-shield",
        label: "Ward and Mana Shield",
      },
    ]}
  />
</div>
