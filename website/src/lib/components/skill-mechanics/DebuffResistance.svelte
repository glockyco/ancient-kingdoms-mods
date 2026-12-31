<script lang="ts">
  import { immuneDebuffBypass } from "#lib/skills/skill-facts.ts";
  import { getMechanicsContext } from "./context";
  import { statName } from "#lib/stats.ts";
  import { DEFENSE_RATES } from "#lib/calculation/combat.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import ResistChance from "./ResistChance.svelte";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
  const { debuffResistance, hazards } = $derived(mechanics.facts);
  // Source: server-scripts/Skills.cs:GetFinalDamageDoT — melee, Intelligence-scaled poison or disease, poison, fire, cold and disease ticks are checked in that order, and any other tick meets Magic Resist.
  const tickStat = $derived(
    statName(
      skill.is_melee_debuff
        ? "armor_class"
        : skill.poison_disease_scales_with_intelligence &&
            (skill.is_poison_debuff || skill.is_disease_debuff)
          ? skill.is_disease_debuff
            ? "disease_resist"
            : "poison_resist"
          : skill.is_poison_debuff
            ? "poison_resist"
            : skill.is_fire_debuff
              ? "fire_resist"
              : skill.is_cold_debuff
                ? "cold_resist"
                : skill.is_disease_debuff
                  ? "disease_resist"
                  : "magic_resist",
    ),
  );
  const bypass = $derived(immuneDebuffBypass(skill, skill.max_level || 1));
  const damagesOverTime = $derived(
    (skill.healing_per_second_bonus?.base_value ?? 0) < 0,
  );
  const related = $derived([
    ...(!hazards && debuffResistance
      ? [
          {
            href: "/mechanics/combat#avoidance",
            label: "Block, Miss and Resist",
          },
        ]
      : []),
    ...(damagesOverTime
      ? [
          {
            href: "/mechanics/combat#damage-over-time",
            label: "Damage over Time",
          },
        ]
      : []),
  ]);
</script>

<!-- Source: server-scripts/TargetDebuffSkill.cs:Apply; AreaDebuffSkill.cs:Apply — typed debuffs roll the matching resist; untyped debuffs skip this roll. -->
<!-- Source: server-scripts/DangerousGround.cs:OnTriggerStay2D,ActivateDangerousGround; ZoneTrigger.cs:ApplyHazardEvery5s,OnTriggerEnter2D,ActiveEnviromentHazard — ground adds its debuff every second, effectTrapReduced instead for a mercenary or companion, and a zone on entry and every 5 seconds to a player or mercenary below its resist threshold. Neither rolls a resist. -->
<div class="space-y-1">
  <h3 class="font-semibold">
    {hazards ? "Hazard" : "Resist Chance"}
  </h3>
  <p class="text-muted-foreground">
    {#if hazards}
      {#each hazards.ground as { affects, other } (`${affects}-${other?.id}`)}
        {#if affects === "everyone"}
          Dangerous ground puts this debuff on you, your mercenaries and your
          companion every second while they stand on it. It cannot be resisted.
        {:else if affects === "player"}
          Dangerous ground puts this debuff on you every second while you stand
          on it. You cannot resist it.
          {#if other}
            Mercenaries and companions get the weaker
            <a class="reference-link" href="/skills/{other.id}">{other.name}</a> instead.
          {/if}
        {:else}
          Dangerous ground puts this debuff on a mercenary or companion every
          second while it stands there. It cannot be resisted.
          {#if other}
            You get the stronger
            <a class="reference-link" href="/skills/{other.id}">{other.name}</a> instead.
          {/if}
        {/if}
      {/each}
      {#each hazards.zones as zone (`${zone.id}-${zone.threshold}`)}
        <a class="reference-link" href="/zones/{zone.id}">{zone.name}</a>
        puts this debuff on you and your mercenaries every 5 seconds.
        {#if zone.threshold > 0}
          You need {formatNumber(zone.threshold)}
          {debuffResistance} to prevent it.
        {:else}
          It cannot be resisted.
        {/if}
      {/each}
    {:else if debuffResistance}
      <ResistChance
        stat={debuffResistance}
        resists="this {skill.is_dispel ? 'skill' : 'debuff'}"
      />
    {:else}
      This debuff cannot be resisted.
    {/if}
  </p>
  {#if damagesOverTime}
    <p class="text-muted-foreground">
      {hazards ? "Each point of" : "Each point of the target's"}
      {tickStat} reduces its damage by {DEFENSE_RATES.reductionPerPoint}, up to {DEFENSE_RATES.maxReduction}.
    </p>
  {/if}
  {#if !hazards}
    <!-- Source: server-scripts/TargetDebuffSkill.cs:Apply; AreaDebuffSkill.cs:ApplyToCandidates; BuffSkill.cs:IgnoreImmuneDebuff,IsDamageOnlyOverTime — immunity lets through pure damage over time with an optional slow on every flagged monster, plus resistance-decrease skills and positive Health Regeneration on non-boss monsters. -->
    <p class="text-muted-foreground">
      {#if bypass.boss && bypass.otherMonster}
        This debuff works even on monsters marked "Immune to Debuffs".
      {:else if bypass.otherMonster}
        This debuff bypasses "Immune to Debuffs" on non-boss monsters. Bosses
        with that immunity still ignore it.
      {:else}
        This {skill.is_dispel ? "skill" : "debuff"} fails against monsters marked
        "Immune to Debuffs".
      {/if}
    </p>
  {/if}
  {#if related.length > 0}
    <SeeAlso links={related} />
  {/if}
</div>
