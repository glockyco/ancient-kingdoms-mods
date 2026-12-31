<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import Calculation from "#lib/components/Calculation.svelte";
  import { aggroCalculation } from "#lib/skills/effect-calculations.ts";
  import { atRank, describeRankScaling } from "#lib/calculation/format.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
  const { usedByMercenary } = $derived(mechanics.facts);
  const negativeThreat = $derived(
    skill.aggro !== null && atRank(skill.aggro, 1) < 0,
  );
</script>

<div class="space-y-2">
  <h3 class="font-semibold">Threat</h3>
  {#if negativeThreat && skill.aggro}
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — negative skill threat lowers existing monster threat to at least 1 and ignores the hit's damage. -->
    <p class="text-muted-foreground">
      Each hit on a monster lowers the attacker's threat by
      {describeRankScaling(
        {
          base_value: -skill.aggro.base_value,
          bonus_per_level: -skill.aggro.bonus_per_level,
        },
        skill.max_level,
        formatNumber,
      )}, but not below 1. The hit's damage adds no threat.
    </p>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — NPC threat adds signed skill threat plus damage and crowd-control contributions, limited to the NPC's current Health. -->
    <p class="text-muted-foreground">
      Against an NPC, the hit's damage and crowd-control threat offset the
      reduction, and the attacker's threat can fall below 1.
    </p>
  {:else}
    <Calculation
      calculation={aggroCalculation(
        skill,
        skill.player_classes.length > 0
          ? "player"
          : usedByMercenary
            ? "mercenary"
            : "other",
      )}
    />
  {/if}
  {#if skill.id === "shield_of_judgment"}
    <!-- Source: server-scripts/Combat.cs:DealDamageAt; TargetProjectileSkill.cs:Apply — a Paladin player's thrown shield adds half of the skill threat and the Health share again while the monster targets a party ally. -->
    <p class="text-muted-foreground">
      While the monster targets a member of your party or one of their
      mercenaries or companions, Skill Threat and the Hit Points Contribution
      count 50% more. Your own mercenaries and companions count too.
    </p>
  {/if}
  <SeeAlso links={[{ href: "/mechanics/combat#threat", label: "Threat" }]} />
</div>
