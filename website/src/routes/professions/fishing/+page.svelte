<script lang="ts">
  function formatPercent(value: number, digits = 1): string {
    return `${(value * 100).toFixed(digits)}%`;
  }
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import MapLink from "#lib/components/MapLink.svelte";
  import Fish from "@lucide/svelte/icons/fish";
  import AchievementLink from "#lib/components/AchievementLink.svelte";
  import CalculatorIcon from "@lucide/svelte/icons/calculator";
  import MapPin from "@lucide/svelte/icons/map-pin";
  import ChefHat from "@lucide/svelte/icons/chef-hat";
  import FlaskConical from "@lucide/svelte/icons/flask-conical";
  import { untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { SOURCE_TYPE_CONFIG } from "#lib/constants/source-types.ts";
  import {
    fishFallbackPoolForSpotTier,
    fishOutcomeRowsForSpot,
    fishingCastDelaySecondsRange,
    fishingClickWindowSeconds,
    fishingExperienceForTier,
    fishingMasteryGainChance,
    fishingMasteryGainRange,
    fishingSpotSuccessChance,
    type FishingOutcomeRow,
    type FishPoolItem,
  } from "#lib/utils/fishing.ts";
  import {
    formatNumber,
    getQualityTextColorClass,
    toRomanNumeral,
    formatRange,
  } from "#lib/utils/format.ts";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();
  const MAX_VISIBLE_SOURCES_PER_TYPE = 3;

  let skillLevel = $state(0);
  let selectedCostumeIds = new SvelteSet<string>();
  let showCalculatorDetails = $state(false);
  let selectedSpotId = $state(untrack(() => data.spots[0]?.id ?? ""));
  let selectedRodId = $state(untrack(() => data.rods[0]?.item_id ?? ""));

  const castDelay = fishingCastDelaySecondsRange();
  const spotTiers = $derived(
    Array.from(new Set(data.spots.map((spot) => spot.level))).sort(
      (a, b) => a - b,
    ),
  );
  const lowestSpotTier = $derived(spotTiers[0] ?? 0);
  const highestSpotTier = $derived(spotTiers.at(-1) ?? lowestSpotTier);
  const fishermanCostumePieces = $derived(selectedCostumeIds.size);
  const trashFish = $derived(data.trashFish);
  const fishPoolsByQuality = $derived.by(() => {
    const pools: Record<number, FishPoolItem[]> = {};
    const fallbackPoolIds = new Set(
      data.spotAcquisitionRows.pools
        .filter((pool) => pool.kind === "fishing_fallback")
        .map((pool) => pool.id),
    );
    for (const entry of data.spotAcquisitionRows.poolEntries) {
      if (!fallbackPoolIds.has(entry.pool_id) || entry.quality === null)
        continue;
      const fish = data.fishPoolsByQuality[entry.quality]?.find(
        (fish) => fish.item_id === entry.item_id,
      );
      (pools[entry.quality] ??= []).push({
        itemId: entry.item_id ?? entry.id,
        itemName: fish?.item_name ?? "",
        quality: entry.quality,
        tooltipHtml: fish?.tooltip_html ?? null,
      });
    }
    return pools;
  });

  const selectedSpotIndex = $derived.by(() => {
    const index = data.spots.findIndex((spot) => spot.id === selectedSpotId);
    return index === -1 ? 0 : index;
  });
  const selectedSpot = $derived(data.spots[selectedSpotIndex]);

  const selectedRodIndex = $derived.by(() => {
    const index = data.rods.findIndex((rod) => rod.item_id === selectedRodId);
    return index === -1 ? 0 : index;
  });
  const selectedRod = $derived(data.rods[selectedRodIndex]);
  const selectedRodQuality = $derived(selectedRod?.quality ?? 0);
  const selectedSpotSuccessChance = $derived(
    selectedSpot
      ? fishingSpotSuccessChance({
          rodQuality: selectedRodQuality,
          fishingPercent: skillLevel,
          spotTier: selectedSpot.level,
        })
      : 0,
  );

  const masteryGainChance = $derived(
    selectedSpot
      ? fishingMasteryGainChance({
          fishingPercent: skillLevel,
          spotTier: selectedSpot.level,
        })
      : 0,
  );

  function isFishOutcome(
    row: FishingOutcomeRow,
  ): row is Extract<
    FishingOutcomeRow,
    { kind: "primary_fish" | "fallback_fish" }
  > {
    return row.kind === "primary_fish" || row.kind === "fallback_fish";
  }

  const masteryGainRange = $derived(
    fishingMasteryGainRange(selectedSpotSuccessChance),
  );

  const outcomeRows = $derived.by(() => {
    if (!selectedSpot) return [];

    const method = data.spotMethods.find((method) =>
      method.providers.some(
        (provider) =>
          provider.ref.kind === "resource_spawns" &&
          provider.ref.id === selectedSpot.id,
      ),
    );
    const binding =
      data.spotAcquisitionRows.facts.acquisition_method_fishing_rules?.find(
        (row) => row.method_id === method?.methodId,
      );
    const rule = data.spotAcquisitionRows.facts.loot_fishing_rules?.find(
      (row) => row.id === binding?.fishing_rule_id,
    );
    const spotDrops = data.spotAcquisitionRows.poolEntries
      .filter((entry) => entry.pool_id === rule?.primary_pool_id)
      .map((entry) => {
        const fish = selectedSpot.drops.find(
          (drop) => drop.item_id === entry.item_id,
        );
        return {
          itemId: entry.item_id ?? entry.id,
          itemName: fish?.item_name ?? "",
          quality: entry.quality ?? 0,
          tooltipHtml: fish?.tooltip_html ?? null,
          probability: entry.probability,
        };
      });

    return [
      ...fishOutcomeRowsForSpot({
        spotDrops,
        fishPoolsByQuality,
        fishingPercent: skillLevel,
        fishermanCostumePieces,
        spotTier: selectedSpot.level,
      }).map((row) => {
        if (!isFishOutcome(row)) {
          return {
            label: row.label,
            itemId: null,
            tooltipHtml: null,
            quality: null,
            note: null,
            chance: selectedSpotSuccessChance * row.chancePerBite,
          };
        }
        return {
          label: row.itemName,
          itemId: data.acquisitionItems[row.itemId] ? row.itemId : null,
          tooltipHtml: row.tooltipHtml,
          quality: row.quality,
          note:
            row.kind === "primary_fish"
              ? "Fish from this spot"
              : "Lower-tier fish",
          chance: selectedSpotSuccessChance * row.chancePerBite,
        };
      }),
      {
        label: "No Bite",
        itemId: null,
        tooltipHtml: null,
        quality: null,
        note: null,
        chance: 1 - selectedSpotSuccessChance,
      },
    ];
  });

  const detailFishRows = $derived(
    outcomeRows
      .filter((row) => row.itemId)
      .sort((a, b) => {
        const aPrimary = a.note === "Fish from this spot" ? 0 : 1;
        const bPrimary = b.note === "Fish from this spot" ? 0 : 1;
        if (aPrimary !== bPrimary) return aPrimary - bPrimary;
        return (
          (b.quality ?? 0) - (a.quality ?? 0) || a.label.localeCompare(b.label)
        );
      }),
  );

  const outcomeSummaryRows = $derived.by(() => {
    let primaryFish = 0;
    let fallbackFish = 0;
    let trash = 0;
    let escape = 0;

    for (const row of outcomeRows) {
      if (row.note === "Fish from this spot") primaryFish += row.chance;
      else if (row.note === "Lower-tier fish") fallbackFish += row.chance;
      else if (row.label === "Trash Catch") trash += row.chance;
      else if (row.label === "Fish Escapes") escape += row.chance;
    }

    return [
      { label: "No Bite", chance: 1 - selectedSpotSuccessChance },
      { label: "Fish from This Spot", chance: primaryFish },
      { label: "Fish from Lower Tiers", chance: fallbackFish },
      { label: "Trash Catch", chance: trash },
      { label: "Fish Escapes", chance: escape },
    ];
  });

  function getFallbackFishForSpot(level: number): FishPoolItem[] {
    return fishFallbackPoolForSpotTier(level, fishPoolsByQuality);
  }

  function getFallbackTierLabelsForSpot(level: number): string {
    if (level <= 0) return "—";
    if (level === 1) return "Tier I fish";
    return `Tier ${formatRange("I", toRomanNumeral(level - 1))} fish`;
  }

  function getFallbackSummaryForSpot(level: number): string {
    const fishCount = getFallbackFishForSpot(level).length;
    if (fishCount === 0) return "—";
    return `${getFallbackTierLabelsForSpot(level)} (${formatNumber(fishCount)})`;
  }

  function getFishPoolByTier(tier: number): FishPoolItem[] {
    return (fishPoolsByQuality[tier - 1] ?? []).filter(
      (fish) => data.acquisitionItems[fish.itemId],
    );
  }

  function getSourcesByType(
    sources: PageData["rods"][number]["sources"],
  ): [
    PageData["rods"][number]["sources"][number]["type"],
    PageData["rods"][number]["sources"],
  ][] {
    const grouped: [
      PageData["rods"][number]["sources"][number]["type"],
      PageData["rods"][number]["sources"],
    ][] = [];

    for (const source of sources) {
      const group = grouped.find(([type]) => type === source.type);
      if (group) {
        group[1].push(source);
      } else {
        grouped.push([source.type, [source]]);
      }
    }

    return grouped;
  }

  function visibleSources<T>(sources: T[]): T[] {
    return sources.slice(0, MAX_VISIBLE_SOURCES_PER_TYPE);
  }

  function selectSpot(index: number): void {
    const clampedIndex = Math.min(data.spots.length - 1, Math.max(0, index));
    selectedSpotId = data.spots[clampedIndex]?.id ?? "";
  }

  function selectPreviousSpot(): void {
    selectSpot(selectedSpotIndex - 1);
  }

  function selectNextSpot(): void {
    selectSpot(selectedSpotIndex + 1);
  }

  function selectRod(index: number): void {
    const clampedIndex = Math.min(data.rods.length - 1, Math.max(0, index));
    selectedRodId = data.rods[clampedIndex]?.item_id ?? "";
  }

  function selectPreviousRod(): void {
    selectRod(selectedRodIndex - 1);
  }

  function selectNextRod(): void {
    selectRod(selectedRodIndex + 1);
  }

  function toggleCostume(itemId: string, checked: boolean) {
    if (checked) selectedCostumeIds.add(itemId);
    else selectedCostumeIds.delete(itemId);
  }

  function formatTier(tier: number): string {
    return `Tier ${toRomanNumeral(tier)}`;
  }

  function formatZoneList(zones: Array<{ id: string; name: string }>): string {
    return zones.map((zone) => zone.name).join(", ");
  }
</script>

<Seo
  title={`${data.profession.name} - Ancient Kingdoms`}
  description={`${data.profession.description} Fishing spot tiers, bite timing, fish catch odds, Fisherman set bonuses, foods, and potions.`}
  path="/professions/fishing"
/>

<div class="container mx-auto max-w-6xl space-y-10 p-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Professions", href: "/professions" },
      { label: data.profession.name },
    ]}
  />

  <section class="rounded-lg border p-6 md:p-8">
    <div class="flex flex-wrap items-start gap-4">
      <div class="rounded-lg bg-cyan-500/10 p-3">
        <Fish class="h-7 w-7 text-cyan-500 dark:text-cyan-400" />
      </div>
      <div class="min-w-0 flex-1">
        <h1 class="text-3xl font-bold tracking-tight md:text-4xl">
          {data.profession.name}
        </h1>
        <p class="mt-2 max-w-3xl text-muted-foreground">
          Catch fish at fishing spots to gain experience and improve Fishing.
        </p>
      </div>
    </div>

    <div class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.rod_count)}
        </div>
        <div class="text-sm text-muted-foreground">Fishing Rods</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.spot_count)}
        </div>
        <div class="text-sm text-muted-foreground">Fishing Spots</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.fish_count)}
        </div>
        <div class="text-sm text-muted-foreground">Fish</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.food_count)}
        </div>
        <div class="text-sm text-muted-foreground">Fish Foods</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.potion_count)}
        </div>
        <div class="text-sm text-muted-foreground">Fish Potions</div>
      </div>
    </div>
  </section>

  <section id="how-it-works" class="rounded-lg border p-5">
    <h2 class="text-xl font-semibold">How Fishing Works</h2>
    <!-- Source: server-scripts/Utils.cs:582-591 — Fishing spot success chance per tier. -->
    <!-- Source: server-scripts/GatherItem.cs:718-726 — < 0.2 spot success hard-blocks fishing. -->
    <!-- Source: server-scripts/GatherItem.cs:726-748,750-761,763-780,782-798,800-817 — successful spot rolls pick one configured fish; a failed primary roll gives tier-specific trash / lower-tier fish / escape. -->
    <!-- Source: server-scripts/GatherItem.cs:730-745 — selected fish chance = drop rate + Fishing/2 + 2pp per Fisherman costume piece. -->
    <!-- Source: server-scripts/GatherItem.cs:819-850 — Fishing mastery gain and XP table. -->
    <!-- Source: server-scripts/GatherItem.cs:1126-1140 — click-window length per tier and valid response. -->
    <!-- Source: server-scripts/Player.cs:12449-12463; server-scripts/PlayerInventory.cs:818-832 — a missing or invalid rod selection falls back to the best inventory rod; a cast starts after Random.Range(3, 8) seconds. -->

    <div class="mt-4 divide-y">
      <div class="grid gap-3 py-4 first:pt-0 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">1</div>
        <div>
          <div>
            Carry a <a
              href="#fishing-rods"
              class="text-blue-600 hover:underline dark:text-blue-400"
            >
              Fishing Rod
            </a>.
          </div>
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            If your selected rod is missing or invalid, the game selects the
            highest-quality Fishing Rod in your inventory.
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">2</div>
        <div>
          <div>
            Click a <a
              href="#fishing-spots"
              class="text-blue-600 hover:underline dark:text-blue-400"
            >
              Fishing Spot
            </a>.
          </div>
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            You can fish at {formatNumber(data.stats.spot_count)} spots across {formatNumber(
              spotTiers.length,
            )}
            tiers, from Tier {toRomanNumeral(lowestSpotTier)} to Tier
            {toRomanNumeral(highestSpotTier)}.
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">3</div>
        <div>
          <div>Interact with the spot when the fish bites.</div>
          <!-- Source: server-scripts/GatherItem.cs:1122-1140 — the second interaction must fall inside the tier's bite window. -->
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            <span class="block">
              After the {formatRange(castDelay.min, castDelay.max)} second cast delay,
              interact with the spot again.
            </span>
            <span class="block">
              The response window lasts 2 seconds at Tier I, 1.5 at Tier II, 1
              at Tier III, and 0.75 at Tier IV.
            </span>
            <span class="block">An early or late response fails.</span>
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">4</div>
        <div>
          <div>Wait for a bite.</div>
          <!-- Source: server-scripts/GatherItem.cs:718-728 — rod quality, Fishing skill, and spot tier determine a separate success roll. -->
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            Rod quality, Fishing skill, and spot tier decide whether the attempt
            succeeds.
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">5</div>
        <div>
          <div>Catch a fish, trash, or nothing.</div>
          <!-- Source: server-scripts/GatherItem.cs:728-817 — after a bite, the spot's fish gets the first chance. On failure, lower-tier fish, trash, or escape can follow. -->
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            <span class="block">
              When a fish bites, the game first tries to catch one of the fish
              listed for that spot.
            </span>
            <span class="block">
              If the first attempt does not catch a fish, higher-tier spots can
              instead catch a random <a
                href="#fishing-fallback-pools"
                class="text-blue-600 hover:underline dark:text-blue-400"
              >
                fish from lower tiers
              </a>.
            </span>
            <span class="block">
              Tier II spots can catch Tier I fish, Tier III spots can catch Tier
              I - II fish, and Tier IV spots can catch Tier I - III fish.
            </span>
          </p>
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            If you catch no fish from the spot or a lower tier, you either catch
            <a
              href="#fishing-trash"
              class="text-blue-600 hover:underline dark:text-blue-400"
            >
              trash
            </a> or the fish gets away.
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 last:pb-0 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">6</div>
        <div>
          <div>Gain experience and possibly Fishing skill.</div>
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            A bite gives experience based on the spot's tier and can improve
            Fishing until you pass that tier's skill limit.
          </p>
          <p
            class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm leading-6 text-muted-foreground"
          >
            <span>Max. Level: {data.profession.max_level}%</span>
            {#if data.profession.achievement_id}
              <AchievementLink
                achievementId={data.profession.achievement_id}
                achievementName={data.profession.achievement_name}
              />
            {/if}
          </p>
        </div>
      </div>
    </div>
    <!-- Source: server-scripts/RegionalEvents.cs:RecordFish — a fish caught in the region during The Fishers' Request advances its goal. -->
    <p class="mt-4 text-sm text-muted-foreground">
      Each fish you catch also counts toward
      <a
        href="/mechanics/regional-events#regions"
        class="text-blue-600 hover:underline dark:text-blue-400"
      >
        The Fishers' Request
      </a> while that regional event runs in your region.
    </p>
  </section>

  <section id="calculator" class="rounded-lg border p-5">
    <div class="flex items-center gap-2">
      <CalculatorIcon class="h-5 w-5 text-cyan-500" />
      <h2 class="text-xl font-semibold">Fishing Calculator</h2>
    </div>

    {#if selectedSpot}
      <div class="mt-4 grid gap-4">
        <label class="flex items-center gap-3">
          <span class="shrink-0 text-sm font-medium">Fishing Skill</span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            bind:value={skillLevel}
            class="min-w-0 flex-1"
          />
          <span class="w-12 shrink-0 text-right text-sm text-muted-foreground">
            {skillLevel}%
          </span>
        </label>

        <div
          class="grid grid-cols-2 gap-2 sm:grid-cols-[4.5rem_minmax(0,1fr)_4.5rem]"
        >
          <div class="relative col-span-2 min-w-0 sm:order-2 sm:col-span-1">
            <select
              id="fishing-spot-selection"
              bind:value={selectedSpotId}
              aria-label="Fishing spot"
              class="field-text h-11 w-full appearance-none rounded-md border bg-background px-3 pr-10 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {#each data.spots as spot, index (spot.id)}
                <option value={spot.id}>
                  Spot {index + 1}: {spot.name} ({formatTier(spot.level)}) —
                  {formatZoneList(spot.zones)}
                </option>
              {/each}
            </select>
            <svg
              class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>
          <button
            type="button"
            class="inline-flex h-11 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 sm:order-1"
            disabled={selectedSpotIndex === 0}
            onclick={selectPreviousSpot}
            aria-label="Previous fishing spot"
          >
            Prev
          </button>
          <button
            type="button"
            class="inline-flex h-11 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 sm:order-3"
            disabled={selectedSpotIndex === data.spots.length - 1}
            onclick={selectNextSpot}
            aria-label="Next fishing spot"
          >
            Next
          </button>
        </div>
        {#if data.rods.length > 0}
          <div
            class="grid grid-cols-2 gap-2 sm:grid-cols-[4.5rem_minmax(0,1fr)_4.5rem]"
          >
            <div class="relative col-span-2 min-w-0 sm:order-2 sm:col-span-1">
              <select
                bind:value={selectedRodId}
                aria-label="Fishing rod"
                class="field-text h-11 w-full appearance-none rounded-md border bg-background px-3 pr-10 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {#each data.rods as rod (rod.item_id)}
                  <option value={rod.item_id}>
                    {rod.item_name}
                  </option>
                {/each}
              </select>
              <svg
                class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
            <button
              type="button"
              class="inline-flex h-11 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 sm:order-1"
              disabled={selectedRodIndex === 0}
              onclick={selectPreviousRod}
              aria-label="Previous fishing rod"
            >
              Prev
            </button>
            <button
              type="button"
              class="inline-flex h-11 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 sm:order-3"
              disabled={selectedRodIndex === data.rods.length - 1}
              onclick={selectNextRod}
              aria-label="Next fishing rod"
            >
              Next
            </button>
          </div>
        {:else}
          <p class="text-sm text-muted-foreground">
            No fishing rods are listed.
          </p>
        {/if}
        <div>
          <div
            class="grid gap-2 rounded-md border bg-background p-2 sm:grid-cols-3"
          >
            {#each data.costumePieces as piece (piece.item_id)}
              <div
                class="flex min-h-10 items-center gap-2 rounded-md border border-transparent px-2 py-1.5 transition-colors hover:border-cyan-500/30 hover:bg-cyan-500/10"
              >
                <input
                  type="checkbox"
                  aria-label={piece.item_name}
                  checked={selectedCostumeIds.has(piece.item_id)}
                  onchange={(event) =>
                    toggleCostume(
                      piece.item_id,
                      (event.currentTarget as HTMLInputElement).checked,
                    )}
                  class="h-4 w-4 rounded border-border accent-primary"
                />
                <ItemLink
                  variant="reference"
                  fallback={Package}
                  itemId={piece.item_id}
                  itemName={piece.item_name}
                  quality={piece.quality}
                  tooltipHtml={piece.tooltip_html}
                  imageAvailable={data.itemIconPaths[piece.item_id]}
                  colorClass={getQualityTextColorClass(piece.quality)}
                />
              </div>
            {/each}
          </div>
        </div>
      </div>

      <div class="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div class="rounded-lg border p-4">
          <div class="text-sm text-muted-foreground">Bite Chance per Cast</div>
          <div class="text-2xl font-semibold">
            {formatPercent(selectedSpotSuccessChance)}
          </div>
        </div>
        <div class="rounded-lg border p-4">
          <div class="text-sm text-muted-foreground">
            XP per Successful Cast
          </div>
          <div class="text-2xl font-semibold">
            {formatNumber(fishingExperienceForTier(selectedSpot.level))}
          </div>
        </div>
        <div class="rounded-lg border p-4">
          <div class="text-sm text-muted-foreground">
            Fishing Gain Chance per Cast
          </div>
          <div class="text-2xl font-semibold">
            {formatPercent(selectedSpotSuccessChance * masteryGainChance)}
          </div>
        </div>
        <div class="rounded-lg border p-4">
          <div class="text-sm text-muted-foreground">
            Fishing Gain per Increase
          </div>
          <div class="text-2xl font-semibold">
            {#if masteryGainChance > 0}
              {formatRange(
                `${masteryGainRange.min.toFixed(2)}%`,
                `${masteryGainRange.max.toFixed(2)}%`,
              )}
            {:else if skillLevel >= 100}
              <span class="text-base">No further skill gain</span>
            {:else}
              <span class="text-base">No skill gain at this spot</span>
            {/if}
          </div>
        </div>
        <div class="rounded-lg border p-4">
          <div class="text-sm text-muted-foreground">Click Window</div>
          <div class="text-2xl font-semibold">
            {fishingClickWindowSeconds(selectedSpot.level).toFixed(2)}s
          </div>
        </div>
        <div class="rounded-lg border p-4">
          <div class="text-sm text-muted-foreground">Cast Delay</div>
          <div class="text-2xl font-semibold">
            {formatRange(`${castDelay.min}s`, `${castDelay.max}s`)}
          </div>
        </div>
      </div>

      <div class="mt-5 overflow-hidden rounded-lg border">
        <div class="overflow-x-auto">
          <table class="w-full whitespace-nowrap">
            <thead class="bg-muted/50">
              <tr>
                <th class="p-3 text-left font-medium">Outcome</th>
                <th class="p-3 text-right font-medium">Chance per Cast</th>
              </tr>
            </thead>
            <tbody>
              {#each outcomeSummaryRows as row (row.label)}
                <tr class="border-t hover:bg-muted/25">
                  <td class="p-3">{row.label}</td>
                  <td class="p-3 text-right font-mono">
                    {formatPercent(row.chance)}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>

      <button
        type="button"
        class="mt-3 text-sm text-blue-600 hover:underline dark:text-blue-400"
        onclick={() => (showCalculatorDetails = !showCalculatorDetails)}
      >
        {showCalculatorDetails
          ? "Hide Detailed Fish Chances"
          : "Show Detailed Fish Chances"}
      </button>

      {#if showCalculatorDetails}
        <div class="mt-3 overflow-hidden rounded-lg border">
          <div class="overflow-x-auto">
            <table class="w-full whitespace-nowrap">
              <thead class="bg-muted/50">
                <tr>
                  <th class="p-3 text-left font-medium">Fish</th>
                  <th class="p-3 text-left font-medium">Source</th>
                  <th class="p-3 text-right font-medium">Chance per Cast</th>
                </tr>
              </thead>
              <tbody>
                {#each detailFishRows as row (row.itemId)}
                  <tr class="border-t hover:bg-muted/25">
                    <td class="p-3">
                      <ItemLink
                        variant="reference"
                        fallback={Package}
                        itemId={row.itemId ?? ""}
                        itemName={row.label}
                        quality={row.quality ?? undefined}
                        tooltipHtml={row.tooltipHtml}
                        imageAvailable={row.itemId
                          ? data.itemIconPaths[row.itemId]
                          : null}
                        colorClass={getQualityTextColorClass(row.quality ?? 0)}
                      />
                    </td>
                    <td class="p-3 text-sm text-muted-foreground">
                      {row.note}
                    </td>
                    <td class="p-3 text-right font-mono">
                      {formatPercent(row.chance)}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </div>
      {/if}
    {:else}
      <p class="mt-4 text-sm text-muted-foreground">
        No fishing spots are listed.
      </p>
    {/if}
  </section>
  <section id="fishing-rods" class="rounded-lg border p-5">
    <div class="flex items-center gap-2">
      <h2 class="text-xl font-semibold">
        Fishing Rods ({formatNumber(data.rods.length)})
      </h2>
    </div>
    <div class="mt-4 overflow-hidden rounded-lg border">
      <div class="overflow-x-auto">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="p-3 text-left font-medium">Rod</th>
              <th class="p-3 text-right font-medium">Source Level</th>
              <th class="p-3 text-left font-medium">Known Sources</th>
            </tr>
          </thead>
          <tbody>
            {#each data.rods as rod (rod.item_id)}
              <tr class="border-t align-top hover:bg-muted/25">
                <td class="p-3">
                  <ItemLink
                    variant="reference"
                    fallback={Package}
                    itemId={rod.item_id}
                    itemName={rod.item_name}
                    quality={rod.quality}
                    tooltipHtml={rod.tooltip_html}
                    imageAvailable={data.itemIconPaths[rod.item_id]}
                    colorClass={getQualityTextColorClass(rod.quality)}
                  />
                </td>
                <td class="p-3 text-right font-mono">
                  {#if rod.min_source_level !== null}
                    {rod.min_source_level}
                  {:else}
                    <span class="text-muted-foreground">—</span>
                  {/if}
                </td>
                <td class="p-3">
                  {#if rod.sources.length > 0}
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {#each getSourcesByType(rod.sources) as [type, sources] (type)}
                        {@const sourceConfig = SOURCE_TYPE_CONFIG[type]}
                        <div class="flex flex-wrap items-center gap-1.5">
                          <sourceConfig.icon
                            class="h-4 w-4 shrink-0 {sourceConfig.color}"
                            aria-hidden="true"
                          />
                          <span class="text-sm text-muted-foreground">
                            {sourceConfig.label}:
                          </span>
                          {#each visibleSources(sources) as source, i (source.id)}
                            <a
                              href="{sourceConfig.linkPrefix}{source.id}"
                              class="text-blue-600 hover:underline dark:text-blue-400"
                            >
                              {source.name}
                            </a>
                            {#if i < visibleSources(sources).length - 1}<span
                                class="text-muted-foreground"
                              >
                                ,
                              </span>{/if}
                          {/each}
                          {#if sources.length > MAX_VISIBLE_SOURCES_PER_TYPE}
                            <a
                              href="/items/{rod.item_id}"
                              class="text-sm text-muted-foreground hover:underline"
                            >
                              +{sources.length - MAX_VISIBLE_SOURCES_PER_TYPE}
                              more
                            </a>
                          {/if}
                        </div>
                      {/each}
                    </div>
                  {:else}
                    <span class="text-muted-foreground">—</span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </section>
  <section id="fishing-spots" class="rounded-lg border p-5">
    <div class="flex items-center gap-2">
      <MapPin class="h-5 w-5 text-emerald-500" />
      <h2 class="text-xl font-semibold">
        Fishing Spots ({formatNumber(data.spots.length)})
      </h2>
    </div>
    <div class="mt-4 overflow-hidden rounded-lg border">
      <div class="overflow-x-auto">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="p-3 text-left font-medium">#</th>
              <th class="p-3 text-left font-medium">Spot</th>
              <th class="p-3 text-left font-medium">Tier</th>
              <th class="p-3 text-left font-medium">Fish</th>
              <th class="p-3 text-left font-medium">Zones</th>
              <th class="p-3 text-right font-medium">Map</th>
            </tr>
          </thead>
          <tbody>
            {#each data.spots as spot, index (spot.id)}
              <tr class="border-t align-top hover:bg-muted/25">
                <td class="p-3 font-mono text-muted-foreground">
                  {index + 1}
                </td>
                <td class="p-3">
                  <a
                    href="/gather-items/{spot.resource_id}"
                    class="text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {spot.name}
                  </a>
                </td>
                <td class="p-3">{toRomanNumeral(spot.level)}</td>
                <td class="p-3">
                  <div class="flex flex-wrap gap-x-3 gap-y-1">
                    {#each spot.drops as drop (drop.item_id)}
                      <ItemLink
                        variant="reference"
                        fallback={Package}
                        itemId={drop.item_id}
                        itemName={drop.item_name}
                        quality={drop.quality}
                        tooltipHtml={drop.tooltip_html}
                        imageAvailable={data.itemIconPaths[drop.item_id]}
                        colorClass={getQualityTextColorClass(drop.quality)}
                      />
                    {/each}
                  </div>
                  <div class="mt-1 text-sm text-muted-foreground">
                    Lower-tier fish: {getFallbackSummaryForSpot(spot.level)}
                  </div>
                </td>
                <td class="p-3">
                  <div class="flex flex-wrap gap-x-3 gap-y-1">
                    {#each spot.zones as zone (zone.id)}
                      <a
                        href="/zones/{zone.id}"
                        class="text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {zone.name}
                      </a>
                    {/each}
                  </div>
                </td>
                <td class="p-3 text-right">
                  <MapLink
                    entityId={spot.resource_id}
                    entityType="resource"
                    compact
                  />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <section id="fishing-fallback-pools" class="rounded-lg border p-5">
    <div class="flex items-center gap-2">
      <Fish class="h-5 w-5 text-cyan-500" />
      <h2 class="text-xl font-semibold">Fish from Lower Tiers</h2>
    </div>
    <div class="mt-4 grid gap-4 md:grid-cols-3">
      {#each Array.from({ length: Math.max(0, highestSpotTier) }, (_, index) => index + 1) as tier (tier)}
        {@const pool = getFishPoolByTier(tier)}
        <div class="rounded-lg border p-4">
          <div class="mb-2 font-medium">
            Tier {toRomanNumeral(tier - 1)} fish ({formatNumber(pool.length)})
          </div>
          <div class="flex flex-wrap gap-x-3 gap-y-1">
            {#each pool as fish (fish.itemId)}
              <ItemLink
                variant="reference"
                fallback={Package}
                itemId={fish.itemId}
                itemName={fish.itemName}
                quality={fish.quality}
                tooltipHtml={fish.tooltipHtml}
                imageAvailable={data.itemIconPaths[fish.itemId]}
                colorClass={getQualityTextColorClass(fish.quality)}
              />
            {/each}
          </div>
        </div>
      {/each}
    </div>
  </section>

  <section id="fishing-trash" class="rounded-lg border p-5">
    <div class="flex items-center gap-2">
      <Fish class="h-5 w-5 text-cyan-500" />
      <h2 class="text-xl font-semibold">
        Fishing Trash ({formatNumber(trashFish.length)})
      </h2>
    </div>
    <div class="mt-4 overflow-hidden rounded-lg border">
      <div class="overflow-x-auto">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="p-3 text-left font-medium">Item</th>
            </tr>
          </thead>
          <tbody>
            {#each trashFish as item (item.item_id)}
              <tr class="border-t hover:bg-muted/25">
                <td class="p-3">
                  <ItemLink
                    variant="reference"
                    fallback={Package}
                    itemId={item.item_id}
                    itemName={item.item_name}
                    quality={item.quality}
                    tooltipHtml={item.tooltip_html}
                    imageAvailable={data.itemIconPaths[item.item_id]}
                    colorClass={getQualityTextColorClass(item.quality)}
                  />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <section id="fish-foods" class="rounded-lg border p-5">
    <div class="flex items-center gap-2">
      <ChefHat class="h-5 w-5 text-orange-500" />
      <h2 class="text-xl font-semibold">
        Fish Foods ({formatNumber(data.foods.length)})
      </h2>
    </div>
    <div class="mt-4 overflow-hidden rounded-lg border">
      <div class="overflow-x-auto">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="p-3 text-left font-medium">Food</th>
              <th class="p-3 text-left font-medium">Fish Ingredients</th>
            </tr>
          </thead>
          <tbody>
            {#each data.foods as recipe (recipe.recipe_id)}
              <tr class="border-t hover:bg-muted/25">
                <td class="p-3">
                  <ItemLink
                    variant="reference"
                    fallback={Package}
                    itemId={recipe.result_item_id}
                    itemName={recipe.result_item_name}
                    quality={recipe.result_quality}
                    tooltipHtml={recipe.result_tooltip_html}
                    imageAvailable={data.itemIconPaths[recipe.result_item_id]}
                    colorClass={getQualityTextColorClass(recipe.result_quality)}
                  />
                </td>
                <td class="p-3">
                  <div class="flex flex-wrap gap-x-3 gap-y-1">
                    {#each recipe.ingredients as ingredient (ingredient.item_id)}
                      <span class="inline-flex items-center gap-1">
                        <ItemLink
                          variant="reference"
                          fallback={Package}
                          itemId={ingredient.item_id}
                          itemName={ingredient.item_name}
                          quality={ingredient.quality}
                          tooltipHtml={ingredient.tooltip_html}
                          imageAvailable={data.itemIconPaths[
                            ingredient.item_id
                          ]}
                          colorClass={getQualityTextColorClass(
                            ingredient.quality,
                          )}
                        />
                        {#if ingredient.amount > 1}
                          <span class="text-xs text-muted-foreground">
                            ×{formatNumber(ingredient.amount)}
                          </span>
                        {/if}
                      </span>
                    {/each}
                  </div>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  {#if data.potions.length > 0}
    <section id="fish-potions" class="rounded-lg border p-5">
      <div class="flex items-center gap-2">
        <FlaskConical class="h-5 w-5 text-purple-500" />
        <h2 class="text-xl font-semibold">
          Fish Potions ({formatNumber(data.potions.length)})
        </h2>
      </div>
      <div class="mt-4 overflow-hidden rounded-lg border">
        <div class="overflow-x-auto">
          <table class="w-full whitespace-nowrap">
            <thead class="bg-muted/50">
              <tr>
                <th class="p-3 text-left font-medium">Potion</th>
                <th class="p-3 text-left font-medium">Fish Ingredients</th>
              </tr>
            </thead>
            <tbody>
              {#each data.potions as recipe (recipe.recipe_id)}
                <tr class="border-t hover:bg-muted/25">
                  <td class="p-3">
                    <ItemLink
                      variant="reference"
                      fallback={Package}
                      itemId={recipe.result_item_id}
                      itemName={recipe.result_item_name}
                      quality={recipe.result_quality}
                      tooltipHtml={recipe.result_tooltip_html}
                      imageAvailable={data.itemIconPaths[recipe.result_item_id]}
                      colorClass={getQualityTextColorClass(
                        recipe.result_quality,
                      )}
                    />
                  </td>
                  <td class="p-3">
                    <div class="flex flex-wrap gap-x-3 gap-y-1">
                      {#each recipe.ingredients as ingredient (ingredient.item_id)}
                        <span class="inline-flex items-center gap-1">
                          <ItemLink
                            variant="reference"
                            fallback={Package}
                            itemId={ingredient.item_id}
                            itemName={ingredient.item_name}
                            quality={ingredient.quality}
                            tooltipHtml={ingredient.tooltip_html}
                            imageAvailable={data.itemIconPaths[
                              ingredient.item_id
                            ]}
                            colorClass={getQualityTextColorClass(
                              ingredient.quality,
                            )}
                          />
                          {#if ingredient.amount > 1}
                            <span class="text-xs text-muted-foreground">
                              ×{formatNumber(ingredient.amount)}
                            </span>
                          {/if}
                        </span>
                      {/each}
                    </div>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  {/if}
</div>
