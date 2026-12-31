<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import { statName, formatStat } from "#lib/stats.ts";
  import * as fmt from "#lib/calculation/format.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
  const amount = $derived(
    fmt.atRank(skill.critical_chance_bonus!, skill.max_level),
  );
</script>

<!-- Source: server-scripts/Combat.cs:criticalChance — sum the signed bonuses and clamp the total to 0–70%. -->
<div class="space-y-1">
  <h3 class="font-semibold">{statName("critical_chance")}</h3>
  <p class="text-muted-foreground">
    <span class="block">
      {amount < 0 ? "Subtracts" : "Adds"}
      {formatStat("critical_chance", Math.abs(amount))}
      {amount < 0 ? "from" : "to"} the affected character's Critical Strike at rank
      {skill.max_level}{skill.scales_with_charisma
        ? ", before Charisma scaling"
        : ""}. Total Critical Strike
      {amount < 0 ? "cannot fall below 0%" : "cannot exceed 70%"}.
    </span>
  </p>
  <SeeAlso
    links={[
      { href: "/mechanics/combat#critical-hits", label: "Critical Hits" },
    ]}
  />
</div>
