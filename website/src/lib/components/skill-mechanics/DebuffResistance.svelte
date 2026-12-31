<script lang="ts">
  import { immuneDebuffBypass } from "#lib/skills/skill-facts.ts";
  import { getMechanicsContext } from "./context";
  import { statName } from "#lib/stats.ts";
  import { DEFENSE_RATES } from "#lib/calculation/combat.ts";
  import { formatNumber } from "#lib/utils/format.ts";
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
</script>

<!-- Source: server-scripts/TargetDebuffSkill.cs:Apply; AreaDebuffSkill.cs:Apply — typed debuffs roll the matching resist; untyped debuffs skip this roll. -->
<!-- Source: server-scripts/DangerousGround.cs:OnTriggerStay2D,ActivateDangerousGround; ZoneTrigger.cs:ApplyHazardEvery5s,OnTriggerEnter2D,ActiveEnviromentHazard — ground adds its debuff every second, effectTrapReduced instead for a mercenary or companion, and a zone on entry and every 5 seconds to a player or mercenary below its resist threshold. Neither rolls a resist. -->
<div class="space-y-1">
  <h3 class="font-semibold">Resist Chance</h3>
  <p class="text-muted-foreground">
    {#if hazards}
      {#each hazards.ground as { affects, other } (`${affects}-${other?.id}`)}
        {#if affects === "everyone"}
          Dangerous ground applies this debuff every second to you, your
          mercenaries and your companion while they stand on it, without a
          resist roll.
        {:else if affects === "player"}
          Dangerous ground applies this debuff every second while you stand on
          it, without a resist roll.
          {#if other}
            Mercenaries and companions get the weaker
            <a class="reference-link" href="/skills/{other.id}">{other.name}</a> instead.
          {/if}
        {:else}
          Dangerous ground applies this debuff every second to a mercenary or
          companion that stands on it, without a resist roll.
          {#if other}
            You get the stronger
            <a class="reference-link" href="/skills/{other.id}">{other.name}</a> instead.
          {/if}
        {/if}
      {/each}
      {#each hazards.zones as zone (`${zone.id}-${zone.threshold}`)}
        <a class="reference-link" href="/zones/{zone.id}">{zone.name}</a>
        applies this debuff to you and your mercenaries every 5 seconds, without a
        resist roll.
        {#if zone.threshold > 0}
          {formatNumber(zone.threshold)} {debuffResistance} prevents it.
        {/if}
      {/each}
    {:else if debuffResistance}
      <ResistChance
        stat={debuffResistance}
        resists="this {skill.is_dispel ? 'skill' : 'debuff'}"
      />
      See
      <a class="reference-link" href="/mechanics/combat#avoidance">
        resistance and avoidance
      </a>.
    {:else}
      The target gets no resist roll against this debuff.
    {/if}
  </p>
  {#if (skill.healing_per_second_bonus?.base_value ?? 0) < 0}
    <p class="text-muted-foreground">
      The target's {tickStat} reduces each damage tick by {DEFENSE_RATES.reductionPerPoint}
      per point, up to {DEFENSE_RATES.maxReduction}. See
      <a class="reference-link" href="/mechanics/combat#damage-over-time">
        damage-over-time calculations
      </a>.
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
</div>
