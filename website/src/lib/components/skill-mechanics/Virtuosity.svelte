<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import { formatPercent } from "#lib/utils/format.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
</script>

<!-- Source: server-scripts/BardVirtuositySkill.cs:IsDamageBonusActive,GetAdditionalDamagePercentBonus; Combat.cs:damage,magicDamage — the bonus needs three active songs, and each song beyond three adds the per-song bonus to Attack Power and Spell Power. -->
<div class="space-y-1">
  <h3 class="font-semibold">Virtuosity</h3>
  <p>
    Virtuosity's Attack Power and Spell Power bonuses apply while at least three
    of your songs are active.
    {#if skill.additional_damage_percent_per_song}
      Each active song beyond three adds another
      {formatPercent(skill.additional_damage_percent_per_song, {
        decimals: 2,
        preserveNonzero: true,
      })} to both, so five active songs add
      {formatPercent(2 * skill.additional_damage_percent_per_song, {
        decimals: 2,
        preserveNonzero: true,
      })} more.
    {/if}
  </p>
  <SeeAlso
    links={[
      { href: "/mechanics/bard#songs", label: "Bard Songs and Moving Auras" },
    ]}
  />
</div>
