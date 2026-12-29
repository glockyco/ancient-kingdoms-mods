<script lang="ts">
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { facts } = $derived(mechanics);
</script>

<!-- Source: server-scripts/Combat.cs:DealDamageAt — DealDamageAt stun branch: one roll per hit, skipped while the victim is feared; the stun ends at the later of the new and the current end; a Bear mount resists 90%; a stunned player dismounts. -->
<div class="space-y-1">
  <h3 class="font-semibold">Stun</h3>
  <p class="text-muted-foreground">
    <span class="block">A feared target cannot be stunned.</span>
    <span class="block">
      A second stun only extends the first if it would end later.
    </span>
    {#if facts.usedByMonster}
      <span class="block">
        A stun knocks you off your mount. Riding a <a
          class="reference-link"
          href="/items/bear_mount"
        >
          Bear Mount
        </a> gives you a 90% chance to resist the stun.
      </span>
    {/if}
  </p>
</div>
