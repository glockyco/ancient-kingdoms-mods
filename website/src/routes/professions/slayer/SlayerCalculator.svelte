<script lang="ts">
  import Shield from "@lucide/svelte/icons/shield";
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
  const y = (level: number) => 100 - (100 * slayerReduction(level)) / ceiling;
  const line = `M0 100 H${threshold} V${y(threshold)} L100 0`;

  let capped = $state<number | undefined>(30);
  let other = $state<number | undefined>(120);
  let direct = $state(false);
  let chosen = $state<number | undefined>();
  const valid = (value: number | undefined) =>
    value !== undefined && Number.isSafeInteger(value) && value >= 0;
  const estimate = $derived(slayerMastery(capped ?? 0, other ?? 0));
  const invalid = $derived(
    !direct &&
      (!valid(capped) ||
        !valid(other) ||
        !Number.isSafeInteger(estimate.count)),
  );
  const level = $derived(
    direct && chosen !== undefined
      ? chosen
      : invalid
        ? 0
        : estimate.total * 100,
  );
  const reduction = $derived(slayerReduction(level));
  const percent = (fraction: number) =>
    formatPercent(fraction, { decimals: 3 });
</script>

<section id="mastery" class="space-y-4">
  <h2 class="text-xl font-semibold">Slayer calculator</h2>
  <!-- Source: server-scripts/Database.cs:CalculateSlayerLevelForAccount — each target adds 0.02% per account kill up to 50 kills, and the total stops at 100%. -->
  <div class="overflow-hidden rounded-xl border bg-muted/20">
    <div class="grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div class="space-y-5 p-5 lg:p-7">
        <div class="flex items-center justify-between gap-3">
          <h3 class="font-semibold">Account mastery</h3>
          <button
            class="js-only min-h-10 px-1 text-sm reference-link"
            onclick={() => {
              capped = 30;
              other = 120;
              direct = false;
              chosen = undefined;
            }}
          >
            Reset
          </button>
        </div>
        <fieldset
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
              {mode ? "Mastery %" : "Kill counts"}
            </label>
          {/each}
        </fieldset>
        {#if direct}
          <label class="block space-y-3">
            <span class="flex items-baseline justify-between">
              Slayer mastery <strong class="tabular-nums">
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
              Targets with {KILL_LIMIT}+ kills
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
              Kills on other targets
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
      </div>
      <!-- Source: server-scripts/Combat.cs:DealDamageAt — damage reduction starts at 10% and scales continuously thereafter. -->
      <div
        id="payoff"
        class="min-w-0 border-t bg-background/60 p-5 md:border-t-0 md:border-l lg:p-7"
      >
        <div class="grid grid-cols-2 gap-3" aria-live="polite">
          <div>
            <div class="text-sm text-muted-foreground">
              {direct ? "Mastery" : "Estimated mastery"}
            </div>
            <div class="mt-1 text-2xl font-semibold tabular-nums md:text-3xl">
              {invalid ? "—" : percent(level / 100)}
            </div>
          </div>
          <div>
            <div
              class="flex items-center gap-1.5 text-sm text-muted-foreground"
            >
              <Shield
                class="hidden size-4 sm:inline"
                aria-hidden="true"
              />Damage reduction
            </div>
            <div
              class="mt-1 text-2xl font-semibold tabular-nums text-amber-800 md:text-3xl dark:text-amber-300"
            >
              {invalid ? "—" : percent(reduction)}
            </div>
          </div>
        </div>
        <figure class="mt-7" aria-label="Damage reduction by Slayer mastery">
          <div
            class="relative mr-5 ml-11 h-40 text-amber-700 dark:text-amber-400"
          >
            {#each [0, 0.25, 0.5, 0.75, 1] as fraction (fraction)}
              <div
                class="absolute w-full border-t"
                style:bottom={fraction * 100 + "%"}
              >
                <span
                  class="absolute right-full mr-2 -translate-y-1/2 text-sm tabular-nums text-muted-foreground"
                >
                  {percent(ceiling * fraction)}
                </span>
              </div>
              <span
                class="absolute top-full mt-2 -translate-x-1/2 text-sm tabular-nums text-muted-foreground"
                style:left={fraction * 100 + "%"}
              >
                {percent(fraction)}
              </span>
            {/each}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              class="absolute inset-0 size-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="slayer-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop
                    offset="0%"
                    stop-color="currentColor"
                    stop-opacity=".24"
                  />
                  <stop
                    offset="100%"
                    stop-color="currentColor"
                    stop-opacity=".02"
                  />
                </linearGradient>
              </defs>
              <path d={line + " V100 Z"} fill="url(#slayer-fill)" />
              <path
                d={line}
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                vector-effect="non-scaling-stroke"
              />
            </svg>
            {#if !invalid}<div
                class="absolute inset-y-0 border-l border-dashed border-current/60"
                style:left={level + "%"}
              ></div>
              <span
                class="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-current shadow"
                style:left={level + "%"}
                style:top={y(level) + "%"}
              ></span>
            {/if}
          </div>
          <figcaption class="mt-9 text-center text-sm text-muted-foreground">
            Slayer mastery
          </figcaption>
        </figure>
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
            Bosses and elites deal {percent(reduction)} less damage before armor and
            resistances.
          {/if}
        </p>
      </div>
    </div>
    <details class="border-t px-5 lg:px-7">
      <summary class="cursor-pointer py-4 text-sm font-medium">
        How mastery and damage are calculated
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
          Every race starts at 0%. Bestiary counts stay with each character and
          continue past {KILL_LIMIT} kills. The game adds each target separately,
          so rounding near the threshold can affect the estimate.
        </p>
        <p>
          At {threshold}% mastery, damage reduction begins at 1%. It increases
          by 0.1 percentage points per point of mastery up to 10%. The game
          rounds the damage removed up to the next whole number. At 10% mastery,
          even a hit for 10 damage loses 1.
        </p>
      </div>
    </details>
  </div>
</section>
