<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
</script>

<!-- Source: server-scripts/Combat.cs:DealDamageAt; Skills.cs:AbsorbWithWards — Mana Shield absorbs direct hits after Ward and ends only when remaining damage exceeds current Mana; ticks and Damage Shield bypass it. -->
<div class="space-y-1">
  <h3 class="font-semibold">Mana Shield</h3>
  <p class="text-muted-foreground">
    Mana Shield absorbs direct hits after Ward, spending 1 Mana per point of
    damage. When a hit deals more damage than your current Mana, the shield ends
    and the remainder reduces your Hit Points. A hit that spends exactly your
    remaining Mana leaves the shield active. Damage-over-time ticks and Damage
    Shield damage bypass Mana Shield.
  </p>
  <SeeAlso
    links={[
      {
        href: "/mechanics/combat#ward-and-mana-shield",
        label: "Ward and Mana Shield",
      },
    ]}
  />
</div>
