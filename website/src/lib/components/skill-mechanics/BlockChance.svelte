<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import { statName, formatStat } from "#lib/stats.ts";
  import * as fmt from "#lib/calculation/format.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
  const amount = $derived(
    fmt.atRank(skill.block_chance_bonus!, skill.max_level),
  );
</script>

<!-- Source: server-scripts/Combat.cs:blockChance,GetProbResistMeleeDamage — signed Block Chance bonuses affect only physical hits, with a 0–80% stat cap and a 0–90% final avoidance roll. -->
<div class="space-y-1">
  <h3 class="font-semibold">{statName("block_chance")}</h3>
  <p class="text-muted-foreground">
    <span class="block">
      {amount < 0 ? "Subtracts" : "Adds"}
      {formatStat("block_chance", Math.abs(amount))}
      {amount < 0 ? "from" : "to"} the affected character's Block Chance at rank
      {skill.max_level}{skill.scales_with_charisma
        ? ", before Charisma scaling"
        : ""}. Total Block Chance {amount < 0
        ? "cannot fall below 0%"
        : "cannot exceed 80%"}. It applies only to physical hits.
    </span>
    {#if skill.id === "mercenary_vigil_of_dawn"}
      <!-- Source: server-scripts/PaladinMercenarySkills.cs:NextBuffSkill — cast while the mercenary's own target attacks it and it has at most 80% Health. -->
      <span class="block">
        The mercenary uses it when the monster it fights attacks it and it has
        80% or less of its maximum Hit Points.
      </span>
    {/if}
    <span class="block">
      Level difference and Accuracy change the final chance.
    </span>
  </p>
  <SeeAlso
    links={[
      { href: "/mechanics/combat#avoidance", label: "Block, Miss and Resist" },
    ]}
  />
</div>
