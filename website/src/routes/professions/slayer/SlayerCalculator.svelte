<script lang="ts">
  import SectionHeading from "#lib/components/page/SectionHeading.svelte";
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import ProfessionCalculator from "#lib/components/professions/ProfessionCalculator.svelte";
  import MasteryCurve from "#lib/components/professions/MasteryCurve.svelte";
  import {
    KILLS_PER_PERCENT,
    KILL_LIMIT,
    slayerMastery,
    slayerReduction,
  } from "#lib/calculation/slayer.ts";
  import { PROFESSION_MECHANICS } from "#lib/data/professions/mechanics.ts";
  import { formatNumber, formatPercent } from "#lib/utils/format.ts";

  const rule = PROFESSION_MECHANICS.slayer;
  const threshold = rule.damageReduction.thresholdPercent;
  const ceiling = slayerReduction(rule.capPercent);
  const series = [
    {
      id: "slayer",
      label: "Damage Reduction",
      chanceAt: slayerReduction,
      activatesAt: threshold,
    },
  ];
  let capped = $state<number | undefined>(30);
  let other = $state<number | undefined>(120);
  let direct = $state(false);
  let chosen = $state<number | undefined>();
  const valid = (value: number | undefined) =>
    value !== undefined && Number.isSafeInteger(value) && value >= 0;
  const estimate = $derived(slayerMastery(capped ?? 0, other ?? 0));
  const invalidCounts = $derived(
    !valid(capped) || !valid(other) || !Number.isSafeInteger(estimate.count),
  );
  const invalid = $derived(!direct && invalidCounts);
  const level = $derived(
    direct && chosen !== undefined
      ? chosen
      : invalidCounts
        ? 0
        : estimate.total * 100,
  );
  const reduction = $derived(slayerReduction(level));
  const percent = (fraction: number) =>
    formatPercent(fraction, { decimals: 3 });
</script>

<section id="mastery" class="space-y-4">
  <SectionHeading topic="chance">Slayer Calculator</SectionHeading>
  <!-- Source: server-scripts/Database.cs:CalculateSlayerLevelForAccount — each target adds 0.02% per account kill up to 50 kills, and the total stops at 100%. -->
  <ProfessionCalculator
    title="Account Mastery"
    resultId="payoff"
    reset={() => {
      capped = 30;
      other = 120;
      direct = false;
      chosen = undefined;
    }}
  >
    {#snippet controls()}<fieldset
        class="js-only grid grid-cols-2 rounded-lg border bg-background p-1 text-sm"
      >
        <legend class="sr-only">Calculate from</legend>
        {#each [false, true] as mode (mode)}
          <label
            class="relative flex min-h-10 cursor-pointer items-center justify-center rounded-md focus-within:ring-2 focus-within:ring-ring {direct ===
            mode
              ? 'bg-muted font-medium text-foreground'
              : 'text-muted-foreground'}"
          >
            <input
              type="radio"
              name="slayer-input"
              class="sr-only"
              bind:group={direct}
              onchange={() => (chosen = undefined)}
              value={mode}
            />
            {mode ? "Mastery %" : "Kill Counts"}
          </label>
        {/each}
      </fieldset>
      {#if direct}
        <label class="block space-y-3">
          <span class="flex items-baseline justify-between">
            Slayer Mastery <strong class="tabular-nums">
              {invalid ? "—" : percent(level / 100)}
            </strong>
          </span>
          <input
            type="range"
            min="0"
            max={rule.capPercent}
            step="0.02"
            aria-valuetext={percent(level / 100)}
            class="h-10 w-full accent-amber-600 dark:accent-amber-400"
            value={level}
            oninput={(event) => (chosen = event.currentTarget.valueAsNumber)}
          />
        </label>
      {:else}
        <noscript>
          <p class="text-sm">
            Example with 30 targets at the kill limit and 120 other kills.
          </p>
        </noscript>
        <div class="js-only space-y-3">
          <label class="flex items-center justify-between gap-4 text-sm">
            Targets with {KILL_LIMIT}+ Kills
            <input
              class="min-h-11 w-24 rounded-md border bg-background px-3 text-right text-base tabular-nums"
              type="number"
              min="0"
              step="1"
              required
              bind:value={capped}
            />
          </label>
          <label class="flex items-center justify-between gap-4 text-sm">
            Kills on Other Targets
            <input
              class="min-h-11 w-24 rounded-md border bg-background px-3 text-right text-base tabular-nums"
              type="number"
              min="0"
              step="1"
              required
              bind:value={other}
            />
          </label>
        </div>
      {/if}
      <p class="text-sm leading-relaxed text-muted-foreground">
        Each kill adds 0.02% across your account. Only the first {KILL_LIMIT} kills
        per target count, so full mastery takes a minimum of 100 targets.
      </p>
    {/snippet}
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — damage reduction starts at 10% and scales continuously thereafter. -->
    <div class="grid grid-cols-2 gap-3" aria-live="polite">
      <div>
        <div class="text-sm text-muted-foreground">
          {direct ? "Mastery" : "Estimated Mastery"}
        </div>
        <div class="mt-1 text-2xl font-semibold tabular-nums md:text-3xl">
          {invalid ? "—" : percent(level / 100)}
        </div>
      </div>
      <div>
        <div class="flex items-center gap-1.5 text-sm text-muted-foreground">
          <TopicIcon topic="defense" class="hidden size-4 sm:inline" />Damage
          reduction
        </div>
        <div
          class="mt-1 text-2xl font-semibold tabular-nums text-amber-800 md:text-3xl dark:text-amber-300"
        >
          {invalid ? "—" : percent(reduction)}
        </div>
      </div>
    </div>
    <MasteryCurve
      {series}
      skillLevel={level}
      showMarker={!invalid}
      ariaLabel="Damage reduction by Slayer mastery"
      skillLabel="Slayer mastery"
      yMax={ceiling}
      yTicks={[0, 0.025, 0.05, 0.075, 0.1]}
    />
    <p class="mt-4 text-sm leading-relaxed">
      {#if invalid}
        <span role="alert">
          Enter a nonnegative whole number in each field.
        </span>
      {:else if level < threshold}
        Damage reduction starts at {threshold}% mastery.
        {#if !direct}{@const remaining =
            threshold * KILLS_PER_PERCENT - estimate.count}You need {formatNumber(
            remaining,
          )} more credited {remaining === 1 ? "kill" : "kills"}.{/if}
      {:else}
        Bosses and elites deal {percent(reduction)} less damage before armor and resistances.
      {/if}
    </p>
    {#snippet extra()}<details class="border-t px-5 lg:px-7">
        <summary class="cursor-pointer py-4 text-sm font-medium">
          How Mastery and Damage Are Calculated
        </summary>
        <div
          class="max-w-3xl space-y-2 pb-5 text-sm leading-relaxed text-muted-foreground"
        >
          {#if !direct && !invalid}
            <p>
              {formatNumber(capped ?? 0)} × {KILL_LIMIT} + {formatNumber(
                other ?? 0,
              )} = {formatNumber(estimate.count)} credited kills. At 0.02% each, that
              gives {percent(estimate.total)} mastery after the 100% cap.
            </p>
          {/if}
          <p>
            Every race starts at 0%. Bestiary counts stay with each character
            and continue past {KILL_LIMIT} kills. The game adds each target separately,
            so rounding near the threshold can affect the estimate.
          </p>
          <p>
            At {threshold}% mastery, damage reduction begins at 1%. It increases
            by 0.1 percentage points per point of mastery up to 10%. The game
            rounds the damage removed up to the next whole number. At 10%
            mastery, even a hit for 10 damage loses 1.
          </p>
        </div>
      </details>{/snippet}
  </ProfessionCalculator>
</section>
