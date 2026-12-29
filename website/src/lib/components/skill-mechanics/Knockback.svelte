<script lang="ts">
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
</script>

<!-- Source: server-scripts/Combat.cs:knockbackTime,knockbackObstacleDamageBonus,DealDamageAt — knockbackTime is 0.25, knockbackObstacleDamageBonus is 0.0125, and the knockbackChance roll follows the stun and fear rolls. -->
<div class="space-y-1">
  <h3 class="font-semibold">Knockback</h3>
  <p class="text-muted-foreground">
    <span class="block">
      Knockback cannot affect a stunned target or a hit that causes stun or
      fear.
    </span>
    <span class="block">
      It pushes the target back{skill.knockback_distance
        ? ` ${skill.knockback_distance} yd`
        : ""} and stuns it for 0.25 seconds.
    </span>
    <span class="block">
      If an obstacle blocks the path, the target also takes 1.25% of the damage
      just dealt, rounded up to at least 1.
    </span>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — the knockbackChance roll needs a victim less than 15 levels above the attacker, unless the attacker is a boss. -->
    <span class="block">
      Targets 15 or more levels above the attacker cannot be knocked back,
      unless the attacker is a boss.
    </span>
  </p>
</div>
