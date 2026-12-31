<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import { formatPercent } from "#lib/utils/format.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
</script>

<!-- Source: server-scripts/Buff.cs:numberCounters; BuffSkill.cs:GetCleanseCountersRemoved; TargetBuffSkill.cs:HasMatchingCleanseDebuff,TryApplyBuff; AreaBuffSkill.cs:TryApplyBuff; Skills.cs:GetFinalDamageDoT — elemental type matching, three layers, cleanser Accuracy and rounded-up 75%/60% damage-over-time ticks. -->
<div class="space-y-1">
  <h3 class="font-semibold">Cleanse Resist</h3>
  {#if !skill.is_disease_debuff && !skill.is_poison_debuff && !skill.is_cold_debuff && !skill.is_fire_debuff && !skill.is_magic_debuff}
    <p class="text-muted-foreground">No cleanse can remove this debuff.</p>
  {:else if skill.prob_ignore_cleanse >= 1}
    <p class="text-muted-foreground">This debuff cannot be cleansed.</p>
  {:else if skill.prob_ignore_cleanse <= 0}
    <p class="text-muted-foreground">
      A matching cleanse removes this debuff completely in a single cast.
    </p>
  {:else}
    <p class="text-muted-foreground">
      A matching cleanse removes at least one of the three layers. You may need
      up to three casts to clear the debuff.
      {#if (skill.healing_per_second_bonus?.base_value ?? 0) < 0}
        <span class="block">
          Each tick deals 75% of its usual damage with two layers left and 60%
          with one, rounded up.
        </span>
      {/if}
    </p>
    <details class="text-sm text-muted-foreground">
      <summary class="cursor-pointer py-1 font-medium text-foreground">
        Chance to Remove Extra Layers
      </summary>
      <p>
        With {formatPercent(skill.prob_ignore_cleanse, {
          decimals: 2,
          preserveNonzero: true,
        })} Cleanse Resist and 0% Accuracy, each of the two extra layers has a {formatPercent(
          1 - skill.prob_ignore_cleanse,
          { decimals: 2, preserveNonzero: true },
        )} chance to come off. Each layer rolls separately. Multiply that chance by
        (100% + 35% of the cleanser's Accuracy), capped at 100%.
      </p>
    </details>
    <SeeAlso
      links={[{ href: "/mechanics/combat#cleanse", label: "Cleanse" }]}
    />
  {/if}
</div>
