<script lang="ts">
  import { atRank } from "#lib/calculation/format.ts";
  import { paladinValues } from "#lib/skills/paladin-rules.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
  const [bonus] = $derived(paladinValues(skill));
  const atMaximum = $derived(
    `${formatNumber(atRank(bonus.value, skill.max_level), { decimals: 2 })}${bonus.unit}`,
  );
</script>

<div class="space-y-1">
  <h3 class="font-semibold">{bonus.label}</h3>
  {#if skill.id === "divine_resonance"}
    <!-- Source: server-scripts/PaladinAuraSkill.cs:EmpowerDuration. -->
    <p>
      At rank {skill.max_level}, your
      <a class="reference-link" href="/mechanics/combat#conviction">
        empowered auras
      </a>
      last {atMaximum} longer.
    </p>
  {:else if skill.id === "kindled_mercy"}
    <!-- Source: server-scripts/PaladinDevotionSkill.cs:OnConvictionSpent. -->
    <p>
      At rank {skill.max_level}, each
      <a class="reference-link" href="/mechanics/combat#conviction">
        Conviction
      </a>
      you spend cuts the remaining cooldown of
      <a class="reference-link" href="/skills/lay_on_hands">Lay on Hands</a> by
      {atMaximum}. A skill that spends 3 Conviction cuts it three times as much.
      Conviction spent while Lay on Hands is ready has no effect on its next
      cooldown.
    </p>
  {:else if skill.id === "keeper_of_the_flame"}
    <!-- Source: server-scripts/TargetHealSkill.cs:Apply — the share counts the Health actually restored to someone else, and the Paladin's own ReceivedHealing applies. -->
    <p>
      At rank {skill.max_level}, you recover {atMaximum} of the Hit Points that
      <a class="reference-link" href="/skills/merciful_light">
        Merciful Light
      </a>
      restores to someone else, rounded. Healing beyond the target's maximum Hit Points
      does not count.
    </p>
  {:else}
    <!-- Source: server-scripts/PlayerSkills.cs:OnMonsterAttack — a shield block that gives Conviction rolls the bonus once every 3s, unless Vigil of Dawn already doubles it. -->
    <p>
      At rank {skill.max_level}, a shield block that gives
      <a class="reference-link" href="/mechanics/combat#conviction">
        Conviction
      </a>
      has a {atMaximum} chance to give 2 instead of 1. While
      <a class="reference-link" href="/skills/vigil_of_dawn">Vigil of Dawn</a> is
      active, these blocks always give 2.
    </p>
  {/if}
</div>
