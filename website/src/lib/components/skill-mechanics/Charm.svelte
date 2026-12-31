<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import { ATTRIBUTE_RATES } from "#lib/calculation/attribute-rules.ts";
  import Calculation from "#lib/components/Calculation.svelte";
  import { charmDamageCalculation } from "#lib/skills/damage-calculations.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
</script>

<!-- Source: BardCharmSongSkill.cs:GetCharmTarget,GetCharmResistChance,Apply and Combat.cs:GetProbResistMagic -->
<div class="space-y-1">
  <h3 class="font-semibold">Charm</h3>
  <Calculation calculation={charmDamageCalculation(skill)} />
  <!-- Source: server-scripts/BardCharmSongSkill.cs:GetCharmResistChance — ordinary Magic Resist roll without Accuracy, then +2.5 percentage points per higher target level and −0.02 per nonnegative Charisma, capped at 95%. -->
  <p class="text-muted-foreground">
    Charm uses the target's <a
      class="reference-link"
      href="/mechanics/combat#avoidance"
    >
      Magic Resist roll
    </a>, without Accuracy. Each level the target is above you adds 2.5% to its
    chance to resist. Each point of your Charisma above 0 subtracts {ATTRIBUTE_RATES.charmResistPerCharisma}
    from that chance. The final chance is between 0% and 95%.
  </p>
  <!-- Source: server-scripts/BardCharmSongSkill.cs:IsValidCharmTarget,GetCharmTarget,Apply — debuff immunity blocks charm, and recasts roll resistance against the active charm. -->
  <p class="text-muted-foreground">
    <span class="block">
      You cannot charm bosses, elites, training dummies, dead monsters, monsters
      returning home or monsters immune to debuffs.
    </span>
    <span class="block">A Bard can control one charmed monster at a time.</span>
    <span class="block">
      While you control a charmed monster, casting the song again targets that
      monster instead of your selected target and rolls its resist again. A
      resisted recast leaves the existing charm running.
    </span>
  </p>
  <SeeAlso
    links={[
      {
        href: "/mechanics/bard#charm",
        label: "Bard Charm: Verse of Beguilement",
      },
    ]}
  />
</div>
