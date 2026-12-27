<script lang="ts">
  import { formatLinear } from "#lib/skills/skill-format.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
</script>

<div class="space-y-1">
  <h3 class="font-semibold">Damage Sharing</h3>
  <!-- Source: server-scripts/PaladinSacrificeSkill.cs:Apply,CollectAllies,Intercept — the buff goes to every party ally in range at the cast, and a share moves only while the ally is still in range. -->
  <p>
    The effect goes to your party, its mercenaries and its companions within
    {formatLinear(skill.cast_range, " yd")} when you cast it. You take a share of
    an ally's damage only while the ally stays within that range.
  </p>
  <div class="space-y-1 text-muted-foreground">
    <!-- Source: server-scripts/Combat.cs:DealDamageAt; PaladinSacrificeSkill.cs:Intercept — the share is taken after the ally's defenses, Ward and Mana Shield, rounded, straight from the Paladin's Health. -->
    <p>
      The share is taken from the damage left after the ally's defenses, Ward
      and Mana Shield, rounded. You lose that many Hit Points. Your own Armor
      Class, resists and Ward do not reduce it.
    </p>
    <!-- Source: server-scripts/PaladinSacrificeSkill.cs:Intercept — the share stops at a tenth of maximum Health, rounded up. -->
    <p>
      The share never takes you below 10% of your maximum Hit Points. The ally
      takes what you cannot.
    </p>
    <!-- Source: server-scripts/PaladinSacrificeSkill.cs:InterceptDebuff; Skills.cs:GetBuffHealthRecoveryBonus — ticks of a Monster's timed target or area debuffs, but not of auras, songs or permanent effects. -->
    <p>
      It covers direct hits and damage over time from monsters. It does not
      cover damage from monster auras, songs or permanent effects.
    </p>
  </div>
</div>
