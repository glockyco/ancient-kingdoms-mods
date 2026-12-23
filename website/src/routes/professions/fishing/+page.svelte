<script lang="ts">
  import GatheringSetup from "#lib/components/professions/GatheringSetup.svelte";
  import { afterNavigate } from "$app/navigation";
  import { formatPercent as displayChance } from "#lib/utils/format.ts";
  import { lowestCatchableSkillPercent } from "#lib/utils/fishing.ts";
  import GatheringStep from "#lib/components/professions/GatheringStep.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import SteppedSelect from "#lib/components/SteppedSelect.svelte";
  function formatPercent(value: number, digits = 1): string {
    return `${(value * 100).toFixed(digits)}%`;
  }
  import Seo from "#lib/components/Seo.svelte";
  import GuideColumns from "#lib/components/professions/GuideColumns.svelte";
  import ProfessionGuide from "#lib/components/professions/ProfessionGuide.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import MapLink from "#lib/components/MapLink.svelte";
  import Fish from "@lucide/svelte/icons/fish";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import ProfessionCalculator from "#lib/components/professions/ProfessionCalculator.svelte";
  import SkillControl from "#lib/components/professions/SkillControl.svelte";
  import CalculatorResults from "#lib/components/professions/CalculatorResults.svelte";
  import MasteryCurve from "#lib/components/professions/MasteryCurve.svelte";
  import {
    PROFESSION_MECHANICS,
    rawTierSuccessChance,
  } from "#lib/data/professions/mechanics.ts";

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

  let selectedSpotId = $state(untrack(() => data.spots[0]?.id ?? ""));
  let selectedRodId = $state(untrack(() => data.rods[0]?.item_id ?? ""));

  const castDelay = fishingCastDelaySecondsRange();
  const spotTiers = $derived(
    Array.from(new Set(data.spots.map((spot) => spot.level))).sort(
      (a, b) => a - b,
    ),
  );

  const highestSpotTier = $derived(spotTiers.at(-1) ?? 0);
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

  const rule = PROFESSION_MECHANICS.fishing.success;
  const curves = $derived(
    spotTiers.map((tier) => ({
      id: String(tier),
      label: formatTier(tier),
      chanceAt: (level: number) =>
        rawTierSuccessChance(rule, tier, level, selectedRodQuality),
      isEffortlessAt: (level: number) =>
        fishingMasteryGainChance({ fishingPercent: level, spotTier: tier }) ===
        0,
    })),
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

  function outcomesForSpot(spot: PageData["spots"][number]) {
    const success = fishingSpotSuccessChance({
      rodQuality: selectedRodQuality,
      fishingPercent: skillLevel,
      spotTier: spot.level,
    });

    const method = data.spotMethods.find((method) =>
      method.providers.some(
        (provider) =>
          provider.ref.kind === "resource_spawns" &&
          provider.ref.id === spot.id,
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
        const fish = spot.drops.find((drop) => drop.item_id === entry.item_id);
        return {
          itemId: entry.item_id ?? entry.id,
          itemName: fish?.item_name ?? "",
          quality: entry.quality ?? 0,
          tooltipHtml: fish?.tooltip_html ?? null,
          probability: entry.probability,
        };
      });

    return {
      spot,
      success,
      rows: fishOutcomeRowsForSpot({
        spotDrops,
        fishPoolsByQuality,
        fishingPercent: skillLevel,
        fishermanCostumePieces,
        spotTier: spot.level,
      }).map((row) => {
        if (!isFishOutcome(row)) {
          return {
            kind: row.kind,
            label: row.label,
            itemId: null,
            tooltipHtml: null,
            quality: null,
            note: null,
            chance: success * row.chancePerBite,
          };
        }
        return {
          kind: row.kind,
          label: row.itemName,
          itemId: data.acquisitionItems[row.itemId] ? row.itemId : null,
          tooltipHtml: row.tooltipHtml,
          quality: row.quality,
          note:
            row.kind === "primary_fish"
              ? "Fish from this spot"
              : "Lower-tier fish",
          chance: success * row.chancePerBite,
        };
      }),
    };
  }

  const comparisons = $derived(data.spots.map(outcomesForSpot));
  const outcomeRows = $derived(comparisons[selectedSpotIndex]?.rows ?? []);
  const fishOptions = $derived.by(() => {
    const ids = new Set(
      comparisons.flatMap((c) =>
        c.rows.flatMap((row) => (row.itemId ? [row.itemId] : [])),
      ),
    );
    return Array.from(ids, (id) => ({ id, ...data.acquisitionItems[id] })).sort(
      (a, b) => a.name.localeCompare(b.name),
    );
  });
  let targetId = $state("");
  afterNavigate(({ to }) => {
    const requested = to?.url.searchParams.get("fish");
    if (requested && fishOptions.some((fish) => fish.id === requested))
      targetId = requested;
  });
  const target = $derived(
    fishOptions.find((fish) => fish.id === targetId) ?? fishOptions[0],
  );
  const ranked = $derived(
    comparisons
      .flatMap(({ spot, success, rows }, index) => {
        const matches = rows.filter((row) => row.itemId === target?.id);
        if (!matches.length) return [];
        const chance = matches.reduce((sum, row) => sum + row.chance, 0);
        const minimum = success
          ? null
          : Math.ceil(
              lowestCatchableSkillPercent(selectedRodQuality, spot.level),
            );
        return [
          {
            spot,
            index,
            chance,
            success,
            minimum,
            primary: matches.some((row) => row.kind === "primary_fish"),
          },
        ];
      })
      .sort(
        (a, b) =>
          b.chance - a.chance || b.success - a.success || a.index - b.index,
      ),
  );
  const detailFishRows = $derived(
    outcomeRows
      .filter((row) => row.itemId)
      .sort((a, b) => {
        const aPrimary = a.kind === "primary_fish" ? 0 : 1;
        const bPrimary = b.kind === "primary_fish" ? 0 : 1;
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
      if (row.kind === "primary_fish") primaryFish += row.chance;
      else if (row.kind === "fallback_fish") fallbackFish += row.chance;
      else if (row.kind === "trash") trash += row.chance;
      else if (row.kind === "escape") escape += row.chance;
    }

    return [
      { label: "Failed spot roll", chance: 1 - selectedSpotSuccessChance },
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

  function selectRod(index: number): void {
    const clampedIndex = Math.min(data.rods.length - 1, Math.max(0, index));
    selectedRodId = data.rods[clampedIndex]?.item_id ?? "";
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
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description="See how Fishing skill and rod quality change your catch odds. Compare spots, bite windows, skill gains and recipes that use each fish."
  path="/professions/fishing"
/>

<ProfessionGuide name={data.profession.name}>
  <ProfessionHeader
    profession={data.profession}
    icon={Fish}
    iconClass="text-cyan-500"
    iconBackgroundClass="bg-cyan-500/10"
    sections={[
      { id: "how-it-works", label: "How to fish" },
      { id: "calculator", label: "Calculator" },
      { id: "find-fish", label: "Find a fish" },
      { id: "fishing-rods", label: "Rods" },
      { id: "fishing-spots", label: "Spots" },
      { id: "fish-uses", label: "Fish uses" },
    ]}
  >
    Catch fish for <a class="reference-link" href="/professions/cooking">
      Cooking
    </a>
    and <a class="reference-link" href="/professions/alchemy">Alchemy</a>. A
    better rod lets you fish at higher-tier spots sooner.
  </ProfessionHeader>

  <section id="how-it-works" class="space-y-4">
    <h2 class="text-xl font-semibold">How to fish</h2>
    <!-- Source: server-scripts/Utils.cs:582-591 — Fishing spot success chance per tier. -->
    <!-- Source: server-scripts/GatherItem.cs:718-726 — < 0.2 spot success hard-blocks fishing. -->
    <!-- Source: server-scripts/GatherItem.cs:726-748,750-761,763-780,782-798,800-817 — successful spot rolls pick one configured fish; a failed primary roll gives tier-specific trash / lower-tier fish / escape. -->
    <!-- Source: server-scripts/GatherItem.cs:730-745 — selected fish chance = drop rate + Fishing/2 + 2pp per Fisherman costume piece. -->
    <!-- Source: server-scripts/GatherItem.cs:819-850 — Fishing mastery gain and XP table. -->
    <!-- Source: server-scripts/GatherItem.cs:1126-1140 — click-window length per tier and valid response. -->
    <!-- Source: server-scripts/Player.cs:12523-12537; server-scripts/PlayerInventory.cs:820-834 — a missing or invalid rod selection falls back to the best inventory rod; a cast starts after Random.Range(3, 8) seconds. -->

    <!-- Source: server-scripts/GatherItem.cs:1122-1140 — the second interaction must fall inside the tier's bite window. -->
    <!-- Source: server-scripts/GatherItem.cs:718-728 — rod quality, Fishing skill, and spot tier determine a separate success roll. -->
    <!-- Source: server-scripts/GatherItem.cs:728-817 — after a bite, the spot's fish gets the first chance. On failure, lower-tier fish, trash, or escape can follow. -->
    <GuideColumns ordered>
      <GatheringStep title="Cast your line">
        Carry a <a href="#fishing-rods" class="reference-link">fishing rod</a>
        and click a <a href="#fishing-spots" class="reference-link">spot</a>. If
        your selected rod is unavailable, the game uses the best one in your
        inventory. Your rod and skill must give you at least {formatPercent(
          rule.floor,
          0,
        )} success at that tier.
      </GatheringStep>
      <GatheringStep title="Reel in the fish">
        <p>
          Wait {formatRange(castDelay.min, castDelay.max)} seconds for a bite, then
          click the spot again. Click too early or too late and the fish escapes.
        </p>
        <dl
          aria-label="Time to respond after a bite"
          class="grid grid-cols-4 divide-x rounded-lg border bg-muted/25 py-3 text-center"
        >
          {#each spotTiers as tier (tier)}<div>
              <dt class="text-sm">{formatTier(tier)}</dt>
              <dd class="mt-1 font-semibold tabular-nums text-foreground">
                {fishingClickWindowSeconds(tier)}s
              </dd>
            </div>{/each}
        </dl>
      </GatheringStep>
      <GatheringStep title="Check your catch">
        A successful cast earns XP even if the fish escapes. It can also raise
        Fishing until you pass the tier's skill limit. You hook a random fish
        from that spot. Every 10% Fishing adds 5 percentage points to your
        chance of landing it. Each Fisherman costume piece adds another 2. If it
        escapes, you may get a <a
          class="reference-link"
          href="#fishing-fallback-pools"
        >
          lower-tier fish
        </a>, <a class="reference-link" href="#fishing-trash">trash</a> or nothing.
      </GatheringStep>
    </GuideColumns>
    <!-- Source: server-scripts/RegionalEvents.cs:RecordFish — a fish caught in the region during The Fishers' Request advances its goal. -->
    <p class="text-sm leading-relaxed text-muted-foreground">
      Each fish you catch also counts toward
      <a href="/mechanics/regional-events#regions" class="reference-link">
        The Fishers' Request
      </a> while that regional event runs in your region.
    </p>
  </section>

  <section id="calculator" class="space-y-4">
    <div class="flex items-center gap-2">
      <h2 class="text-xl font-semibold">Fishing Calculator</h2>
    </div>

    <p class="text-sm text-muted-foreground">
      <a href="#find-fish" class="reference-link">
        Compare spots for {target?.name}
      </a>
      or check one of {formatNumber(data.stats.spot_count)} spots below. The odds
      assume you click in time. Spot success means you hook a fish. Check the catch
      chances below to see what you'll bring home.
    </p>
    {#if selectedSpot}
      <ProfessionCalculator
        title="Fishing setup"
        reset={() => {
          skillLevel = 0;
          selectSpot(0);
          selectRod(0);
          selectedCostumeIds.clear();
        }}
      >
        {#snippet controls()}
          <SkillControl
            label="Fishing skill"
            id="fishing-skill"
            bind:value={skillLevel}
          />
          <div class="js-only space-y-4">
            <SteppedSelect
              id="fishing-spot-selection"
              label="Fishing spot"
              bind:value={selectedSpotId}
              index={selectedSpotIndex}
              count={data.spots.length}
              onselectindex={selectSpot}
            >
              {#each data.spots as spot, index (spot.id)}
                <option value={spot.id}>
                  Spot {index + 1}: {spot.name} ({formatTier(spot.level)}) —
                  {formatZoneList(spot.zones)}
                </option>
              {/each}
            </SteppedSelect>
            <p class="text-sm text-muted-foreground" aria-live="polite">
              {formatTier(selectedSpot.level)} · {formatZoneList(
                selectedSpot.zones,
              )}
            </p>
            {#if data.rods.length > 0}
              <SteppedSelect
                label="Fishing rod"
                bind:value={selectedRodId}
                index={selectedRodIndex}
                count={data.rods.length}
                onselectindex={selectRod}
              >
                {#each data.rods as rod (rod.item_id)}
                  <option value={rod.item_id}>
                    {rod.item_name}
                  </option>
                {/each}
              </SteppedSelect>
            {:else}
              <p class="text-sm text-muted-foreground">
                No fishing rods are listed.
              </p>
            {/if}
            <div>
              <div class="grid gap-2 rounded-md border bg-background p-2">
                {#each data.costumePieces as piece (piece.item_id)}
                  <div
                    class="flex min-h-10 items-center gap-2 rounded-md border border-transparent px-2 py-1.5 transition-colors hover:border-border hover:bg-muted"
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
                      class="size-6 shrink-0 cursor-pointer accent-amber-600 dark:accent-amber-400"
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
          <noscript>
            <p class="text-sm">
              {selectedSpot.name} · {formatTier(selectedSpot.level)} · {data
                .rods[0]?.item_name} · No costume
            </p>
          </noscript>
          <GatheringSetup
            profession="fishing"
            bind:skill={skillLevel}
            tool={selectedRodId}
            gear={[...selectedCostumeIds]}
            apply={({ tool, gear }) => {
              if (
                !tool ||
                !data.rods.some((rod) => rod.item_id === tool) ||
                !gear.every((id) =>
                  data.costumePieces.some((piece) => piece.item_id === id),
                )
              )
                return false;
              selectedRodId = tool;
              selectedCostumeIds.clear();
              for (const id of gear) selectedCostumeIds.add(id);
              return true;
            }}
          />
        {/snippet}
        <CalculatorResults
          label="Spot success"
          value={formatPercent(selectedSpotSuccessChance)}
          secondaryLabel="Skill gain chance"
          secondaryValue={formatPercent(
            selectedSpotSuccessChance * masteryGainChance,
          )}
        />
        <MasteryCurve
          series={curves}
          {skillLevel}
          ariaLabel="Spot success by Fishing skill and tier with the selected rod"
          skillLabel="Fishing skill"
          floor={rule.floor}
        />

        <p class="mt-2 text-sm text-muted-foreground">
          Dashed lines fall below the fishing minimum.
        </p>
        {#snippet extra()}
          <div
            class="grid grid-cols-2 gap-4 border-t p-5 md:grid-cols-4 lg:px-7"
          >
            <div class="min-w-0">
              <div class="text-sm text-muted-foreground">
                XP per successful cast
              </div>
              <div class="text-lg font-semibold tabular-nums">
                {formatNumber(fishingExperienceForTier(selectedSpot.level))}
              </div>
            </div>
            <div class="min-w-0">
              <div class="text-sm text-muted-foreground">
                Amount per skill gain
              </div>
              <div class="text-lg font-semibold tabular-nums">
                {#if !selectedSpotSuccessChance}<span class="text-base">
                    Below the spot minimum
                  </span>{:else if masteryGainChance > 0}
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
            <div class="min-w-0">
              <div class="text-sm text-muted-foreground">Click Window</div>
              <div class="text-lg font-semibold tabular-nums">
                {fishingClickWindowSeconds(selectedSpot.level).toFixed(2)}s
              </div>
            </div>
            <div class="min-w-0">
              <div class="text-sm text-muted-foreground">Cast Delay</div>
              <div class="text-lg font-semibold tabular-nums">
                {formatRange(`${castDelay.min}s`, `${castDelay.max}s`)}
              </div>
            </div>
          </div>
          <div class="overflow-hidden border-t text-sm">
            <ScrollRegion label="Outcomes per cast">
              <table class="w-full">
                <thead class="bg-muted/50">
                  <tr>
                    <th class="p-3 text-left font-medium">Outcome</th>
                    <th class="p-3 text-right font-medium">
                      Chance per timed cast
                    </th>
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
            </ScrollRegion>
          </div>

          <details class="border-t px-5 py-2 text-sm lg:px-7">
            <summary class="cursor-pointer py-2 font-medium">
              Detailed fish chances
            </summary>
            <div class="mt-3 overflow-hidden rounded-lg border">
              <ScrollRegion label="Fish chances">
                <table class="w-full whitespace-nowrap">
                  <thead class="bg-muted/50">
                    <tr>
                      <th class="p-3 text-left font-medium">Fish</th>
                      <th class="p-3 text-left font-medium">Source</th>
                      <th class="p-3 text-right font-medium">
                        Chance per timed cast
                      </th>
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
                            colorClass={getQualityTextColorClass(
                              row.quality ?? 0,
                            )}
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
              </ScrollRegion>
            </div>
          </details>
        {/snippet}
      </ProfessionCalculator>
    {:else}
      <p class="mt-4 text-sm text-muted-foreground">
        No fishing spots are listed.
      </p>
    {/if}
  </section>
  {#if target}
    <section id="find-fish" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-xl font-semibold">Find a fish</h2>
        <select
          class="js-only h-11 max-w-full rounded-md border bg-background px-3"
          aria-label="Target fish"
          value={target.id}
          onchange={(event) => (targetId = event.currentTarget.value)}
        >
          {#each fishOptions as fish (fish.id)}
            <option value={fish.id}>{fish.name}</option>
          {/each}
        </select>
      </div>
      {#if ranked[0]?.chance > 0}
        <p class="text-sm leading-relaxed" aria-live="polite">
          At your best matching spot, expect about <strong>
            {formatNumber(ranked[0].chance * 100, { decimals: 2 })}
            {target.name}
          </strong> per 100 timed casts on average.
        </p>
      {/if}
      <div class="overflow-hidden rounded-xl border bg-muted/20">
        <header
          class="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/30 p-4"
        >
          <ItemLink
            variant="reference"
            fallback={Fish}
            itemId={target.id}
            itemName={target.name}
            quality={target.quality}
            imageAvailable={target.icon_path}
            tooltipHtml={target.tooltip_html}
            colorClass={getQualityTextColorClass(target.quality)}
          />
          <div
            class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"
          >
            <span>{skillLevel}% Fishing</span><span>
              {selectedRod?.item_name}
            </span>
            <span>
              Fisherman set {fishermanCostumePieces}/{data.costumePieces.length}
            </span>
            <a class="reference-link js-only" href="#calculator">
              Change setup
            </a>
          </div>
        </header>
        <ul class="divide-y">
          {#each ranked as row (row.spot.id)}
            <li
              class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 p-4 text-sm md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem_5rem]"
            >
              <div class="min-w-0">
                <a
                  class="reference-link font-medium"
                  href="/gather-items/{row.spot.resource_id}"
                >
                  {row.spot.name}
                </a>
                <div class="text-muted-foreground">
                  {formatZoneList(row.spot.zones)} · #{row.index + 1}
                </div>
              </div>
              <div
                class="col-start-1 row-start-2 text-muted-foreground md:col-auto md:row-auto"
              >
                {row.primary ? "Direct catch" : "After another fish escapes"}
                <div>
                  {fishingClickWindowSeconds(row.spot.level)}s to reel in
                </div>
              </div>
              <div class="text-right tabular-nums">
                {#if row.success}
                  <strong class="text-base">
                    {displayChance(row.chance, {
                      decimals: 2,
                      preserveNonzero: true,
                    })}
                  </strong>
                  <div class="text-muted-foreground">per cast</div>
                {:else}
                  <strong>
                    {row.minimum === null
                      ? "Better rod needed"
                      : "Needs " + row.minimum + "%"}
                  </strong>
                  {#if row.minimum !== null}<div class="text-muted-foreground">
                      Fishing
                    </div>{/if}
                {/if}
              </div>
              <div class="text-right">
                {#if row.spot.mapped}<MapLink
                    entityId={row.spot.id}
                    entityType="resource"
                    compact
                    name="{row.spot.name} #{row.index + 1} in {formatZoneList(
                      row.spot.zones,
                    )}"
                  />
                {:else}<span class="text-muted-foreground">Unmapped</span>{/if}
              </div>
            </li>
          {/each}
        </ul>
      </div>
      <p class="text-sm leading-relaxed text-muted-foreground">
        Odds assume you reel in on time. {#if ranked.some((row) => !row.primary)}You
          can also catch {target.name} when a higher-tier fish escapes. Fisherman
          pieces help land the first fish, so you get fewer second chances.{/if}
      </p>
    </section>
  {/if}
  <details id="fishing-rods" class="border-t py-2">
    <summary class="cursor-pointer py-3 text-lg font-semibold">
      Fishing Rods ({formatNumber(data.rods.length)})
    </summary>

    <div class="mt-4 overflow-hidden rounded-lg border">
      <ScrollRegion label="Fishing rods">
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
                              class="reference-link"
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
      </ScrollRegion>
    </div>
  </details>
  <details id="fishing-spots" class="border-t py-2">
    <summary class="cursor-pointer py-3 text-lg font-semibold">
      Fishing Spots ({formatNumber(data.spots.length)})
    </summary>
    <p class="mt-2 text-sm text-muted-foreground">
      These are your base chances of landing each fish after you hook it. Use
      the <a href="#calculator" class="reference-link">calculator</a> for your chances
      per cast.
    </p>

    <div class="mt-4 overflow-hidden rounded-lg border">
      <ScrollRegion label="Fishing spots">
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
                    class="reference-link"
                  >
                    {spot.name}
                  </a>
                </td>
                <td class="p-3">{toRomanNumeral(spot.level)}</td>
                <td class="p-3">
                  <div class="flex flex-wrap gap-x-3 gap-y-1">
                    {#each spot.drops as drop (drop.item_id)}
                      <span class="inline-flex items-center gap-1">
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
                        <span class="text-sm text-muted-foreground">
                          {formatPercent(drop.configured_drop_rate)}
                        </span>
                      </span>{/each}
                  </div>
                  <div class="mt-1 text-sm text-muted-foreground">
                    Lower-tier fish: {getFallbackSummaryForSpot(spot.level)}
                  </div>
                </td>
                <td class="p-3">
                  <div class="flex flex-wrap gap-x-3 gap-y-1">
                    {#each spot.zones as zone (zone.id)}
                      <a href="/zones/{zone.id}" class="reference-link">
                        {zone.name}
                      </a>
                    {/each}
                  </div>
                </td>
                <td class="p-3 text-right">
                  {#if spot.mapped}<MapLink
                      entityId={spot.id}
                      entityType="resource"
                      compact
                      name="{spot.name} #{index + 1} in {formatZoneList(
                        spot.zones,
                      )}"
                    />{:else}Unmapped{/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ScrollRegion>
    </div>
  </details>

  <details id="fishing-fallback-pools" class="border-t py-2">
    <summary class="cursor-pointer py-3 text-lg font-semibold">
      Fish from Lower Tiers
    </summary>

    <div class="mt-4 grid gap-4 md:grid-cols-3">
      {#each Array.from({ length: Math.max(0, highestSpotTier) }, (_, index) => index + 1) as tier (tier)}
        {@const pool = getFishPoolByTier(tier)}
        <div class="min-w-0">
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
  </details>

  <details id="fishing-trash" class="border-t py-2">
    <summary class="cursor-pointer py-3 text-lg font-semibold">
      Fishing Trash ({formatNumber(trashFish.length)})
    </summary>

    <div class="mt-4 overflow-hidden rounded-lg border">
      <ScrollRegion label="Trash fish">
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
      </ScrollRegion>
    </div>
  </details>

  <section id="fish-uses" class="space-y-4">
    <h2 class="text-xl font-semibold">Fish uses</h2>
    <p>
      Use your catch in <a class="reference-link" href="/professions/cooking">
        Cooking
      </a>
      and <a class="reference-link" href="/professions/alchemy">Alchemy</a>.
    </p>
    {#each [{ id: "fish-foods", label: "Food", recipes: data.foods }, { id: "fish-potions", label: "Potions", recipes: data.potions }] as { id, label, recipes } (id)}
      {#if recipes.length}
        <details {id} class="border-t">
          <summary class="cursor-pointer py-3 font-medium">
            {label} ({formatNumber(recipes.length)})
          </summary>
          <div class="mt-4 overflow-hidden rounded-lg border">
            <ScrollRegion label={label + " ingredients"}>
              <table class="w-full whitespace-nowrap">
                <thead class="bg-muted/50">
                  <tr>
                    <th class="p-3 text-left font-medium">{label}</th>
                    <th class="p-3 text-left font-medium">Fish Ingredients</th>
                  </tr>
                </thead>
                <tbody>
                  {#each recipes as recipe (recipe.recipe_id)}
                    <tr class="border-t hover:bg-muted/25">
                      <td class="p-3">
                        <ItemLink
                          variant="reference"
                          fallback={Package}
                          itemId={recipe.result_item_id}
                          itemName={recipe.result_item_name}
                          quality={recipe.result_quality}
                          tooltipHtml={recipe.result_tooltip_html}
                          imageAvailable={data.itemIconPaths[
                            recipe.result_item_id
                          ]}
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
                                <span class="text-sm text-muted-foreground">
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
            </ScrollRegion>
          </div>
        </details>
      {/if}
    {/each}
  </section>
</ProfessionGuide>
