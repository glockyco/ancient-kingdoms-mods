<script lang="ts" module>
  export interface MasteryCurveSeries {
    id: string;
    label: string;
    chanceAt: (skillPercent: number) => number;
    isEffortlessAt?: (skillPercent: number) => boolean;
    /** A jump from zero at this exact level, e.g. Slayer mitigation. */
    activatesAt?: number;
  }
</script>

<script lang="ts">
  import { formatPercent } from "#lib/utils/format.ts";
  let {
    series,
    skillLevel,
    ariaLabel,
    skillLabel,
    floor = 0,
    unavailableLabel = "Unavailable",
    yMax = 1,
    yTicks = [0, 0.25, 0.5, 0.75, 1],
    showMarker = true,
  }: {
    series: MasteryCurveSeries[];
    skillLevel: number;
    ariaLabel: string;
    skillLabel: string;
    floor?: number;
    unavailableLabel?: string;
    yMax?: number;
    yTicks?: number[];
    showMarker?: boolean;
  } = $props();
  const uid = $props.id();
  const strokes = [
    "text-amber-700 dark:text-amber-400",
    "text-sky-700 dark:text-sky-400",
    "text-emerald-700 dark:text-emerald-400",
    "text-purple-700 dark:text-purple-300",
    "text-rose-700 dark:text-rose-400",
  ];
  const y = (chance: number) =>
    100 - (100 * Math.min(yMax, Math.max(0, chance))) / yMax;
  const percent = (fraction: number) =>
    formatPercent(fraction, { decimals: 3 });
  const curves = $derived(
    series.map((entry, i) => {
      // The game curves are monotone. Split at the usable floor so each stroke
      // ends exactly where the other starts, even between whole skill levels.
      const available: string[] = [];
      const unavailable: string[] = [];
      let previous = entry.chanceAt(0);
      for (let x = 0; x <= 100; x++) {
        const chance = entry.chanceAt(x);
        if (entry.activatesAt === x) available.push(x + " 100");
        if (previous < floor && chance >= floor) {
          const point =
            x - 1 + (floor - previous) / (chance - previous) + " " + y(floor);
          unavailable.push(point);
          available.push(point);
        }
        (chance < floor ? unavailable : available).push(x + " " + y(chance));
        previous = chance;
      }
      return {
        ...entry,
        stroke: strokes[i % strokes.length],
        available: available.length > 1 ? "M" + available.join("L") : null,
        unavailable:
          unavailable.length > 1 ? "M" + unavailable.join("L") : null,
      };
    }),
  );
</script>

<figure class="mt-7" aria-label={ariaLabel}>
  <div class="relative mr-5 ml-11 h-40">
    {#each yTicks as tick (tick)}
      <div
        class="absolute w-full border-t"
        style:bottom={(tick / yMax) * 100 + "%"}
      >
        <span
          class="absolute right-full mr-2 -translate-y-1/2 text-sm tabular-nums text-muted-foreground"
        >
          {percent(tick)}
        </span>
      </div>
    {/each}
    {#each [0, 25, 50, 75, 100] as tick (tick)}
      <span
        class="absolute top-full mt-2 -translate-x-1/2 text-sm tabular-nums text-muted-foreground"
        style:left={tick + "%"}
      >
        {tick}%
      </span>
    {/each}
    {#if floor > 0}
      <div
        class="absolute bottom-0 w-full border-t border-dashed border-muted-foreground/60 bg-muted-foreground/5"
        style:height={(100 * floor) / yMax + "%"}
      ></div>
    {/if}
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      class="absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
    >
      {#each curves as curve (curve.id)}
        <g class={curve.stroke} fill="none">
          {#if curve.unavailable}<path
              d={curve.unavailable}
              stroke="currentColor"
              stroke-dasharray="3 4"
              stroke-opacity=".6"
              stroke-width="2"
              vector-effect="non-scaling-stroke"
            />{/if}
          {#if curve.available}
            {#if curves.length === 1 && !curve.unavailable}
              <defs>
                <linearGradient id={uid + "-fill"} x1="0" x2="0" y1="0" y2="1">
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
              <path
                d={curve.available + " V100 H0 Z"}
                fill={"url(#" + uid + "-fill)"}
              />
            {/if}
            <path
              d={curve.available}
              stroke="currentColor"
              stroke-width="2.5"
              vector-effect="non-scaling-stroke"
            />
          {/if}
        </g>
      {/each}
    </svg>
    {#if showMarker}
      <div
        class="absolute inset-y-0 border-l border-dashed border-current/60 {curves.length ===
        1
          ? curves[0].stroke
          : 'text-muted-foreground'}"
        style:left={skillLevel + "%"}
      ></div>
      {#each curves as curve (curve.id)}
        {@const value = curve.chanceAt(skillLevel)}
        <span
          class="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow {curve.stroke} {value <
            floor || curve.isEffortlessAt?.(skillLevel)
            ? 'border-current bg-background'
            : 'border-background bg-current'}"
          style:left={skillLevel + "%"}
          style:top={y(value) + "%"}
        ></span>
      {/each}
    {/if}
  </div>
  <figcaption class="mt-9 text-center text-sm text-muted-foreground">
    {skillLabel}
  </figcaption>
</figure>
{#if curves.length > 1}
  <ul class="mt-4 divide-y text-sm">
    {#each curves as curve (curve.id)}
      {@const value = curve.chanceAt(skillLevel)}
      <li class="flex flex-wrap items-center gap-2 py-2">
        <span class="size-2.5 shrink-0 rounded-full bg-current {curve.stroke}"
        ></span>
        <span class="flex-1">{curve.label}</span>
        {#if value < floor}<span class="text-muted-foreground">
            {unavailableLabel}
          </span>
        {:else}
          {#if curve.isEffortlessAt?.(skillLevel)}<span
              class="text-muted-foreground"
            >
              No skill gain
            </span>{/if}
          <span class="font-medium tabular-nums">{percent(value)}</span>
        {/if}
      </li>
    {/each}
  </ul>
{/if}
