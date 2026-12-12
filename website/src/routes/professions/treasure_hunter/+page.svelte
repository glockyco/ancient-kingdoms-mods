<script lang="ts">
  import { formatNumber } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import MapLink from "#lib/components/MapLink.svelte";
  import { calculateChestRewards } from "#lib/calculation/chest-rewards.ts";
  import CalculatorIcon from "@lucide/svelte/icons/calculator";
  import MapIcon from "@lucide/svelte/icons/map";
  import AchievementLink from "#lib/components/AchievementLink.svelte";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  let skillLevel = $state(0);

  const skillFraction = $derived(skillLevel / 100);
  // Source: server-scripts/ChestItem.cs:30 — relic per-roll bonus is `treasureHunterLevel * 0.1f`, so a fully capped skill adds +10 pp to every relic roll.
  const relicRollBonus = $derived(skillFraction * 0.1);
  // Source: server-scripts/TreasureLocation.cs:87-90 — each successful dig below the 100% cap grants +0.5% Treasure Hunter, so capping takes (100 - current) / 0.5 successful digs.
  const successfulDigsToCap = $derived(Math.ceil((100 - skillLevel) / 0.5));
  const baselineChestRewards = $derived(
    calculateChestRewards(data.buriedChest, 0),
  );
  const adjustedChestRewards = $derived(
    calculateChestRewards(data.buriedChest, skillFraction).map(
      (reward, index) => ({
        ...reward,
        baseline_open_chance: baselineChestRewards[index].open_chance,
        adjusted_open_chance: reward.open_chance,
        change_from_baseline:
          reward.open_chance - baselineChestRewards[index].open_chance,
      }),
    ),
  );
  const displayedChestRewards = $derived(
    adjustedChestRewards
      .filter(
        (reward) => reward.scales_with_treasure_hunter && !reward.withheld,
      )
      .sort((a, b) => a.display_name.localeCompare(b.display_name)),
  );

  function formatPercent(value: number, digits = 1): string {
    return `${(value * 100).toFixed(digits)}%`;
  }

  function formatPercentagePoints(value: number, digits = 1): string {
    return `${formatNumber(value * 100, { decimals: digits, trailingZeros: true })} pp`;
  }

  function formatSignedPercentagePoints(value: number, digits = 1): string {
    const sign = value > 0 ? "+" : "";
    return `${sign}${formatNumber(value * 100, { decimals: digits, trailingZeros: true })} pp`;
  }

  function sameDestination(zone: string, subZone: string): boolean {
    const normalize = (name: string) =>
      name.toLocaleLowerCase().replace(/^the /, "");
    return normalize(zone) === normalize(subZone);
  }
</script>

<Seo
  title={`${data.profession.name} - Ancient Kingdoms`}
  description={`${data.profession.description} View treasure map sources, dig-site destinations, Buried Treasure Chest rewards, and Treasure Hunter relic odds.`}
  path="/professions/treasure_hunter"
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
      <div class="rounded-lg bg-amber-500/10 p-3">
        <MapIcon class="h-7 w-7 text-amber-500 dark:text-amber-400" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-3xl font-bold tracking-tight md:text-4xl">
            {data.profession.name}
          </h1>
        </div>
        <p class="mt-2 max-w-3xl text-muted-foreground">
          Find treasure maps, follow their clues, dig up buried rewards, and
          increase your chance of finding relics in treasure chests.
        </p>
      </div>
    </div>

    <div class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.map_count)}
        </div>
        <div class="text-sm text-muted-foreground">Treasure Maps</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.relic_reward_count)}
        </div>
        <div class="text-sm text-muted-foreground">Relic Rewards</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.zone_count)}
        </div>
        <div class="text-sm text-muted-foreground">Destination Zones</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          +{data.stats.skill_gain_percent.toFixed(1)}%
        </div>
        <div class="text-sm text-muted-foreground">Skill per Treasure</div>
      </div>
    </div>
  </section>

  <section class="rounded-lg border p-5">
    <h2 class="text-xl font-semibold">How It Works</h2>

    <div class="mt-4 divide-y">
      <div class="grid gap-3 py-4 first:pt-0 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">1</div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span>
              Find <ItemLink
                itemId={data.keyItems.random_map.id}
                itemName={data.keyItems.random_map.name}
                quality={data.keyItems.random_map.quality}
                tooltipHtml={data.keyItems.random_map.tooltip_html}
                imageAvailable={data.itemIconPaths[data.keyItems.random_map.id]}
              /> drops.
            </span>
            <MapLink entityId="random_map" entityType="item" compact />
          </div>
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            Each drop gives one of
            <a
              href="#treasure-maps"
              class="text-blue-600 hover:underline dark:text-blue-400"
            >
              {formatNumber(data.treasureMaps.length)} treasure maps
            </a>, and each treasure map leads to a Buried Treasure Chest.
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">2</div>
        <div>
          <div>Open the map clue.</div>
          <!-- Source: server-scripts/uMMORPG.Scripts.ScriptableItems/TreasureMapItem.cs:12-15; server-scripts/Player.cs:12288-12305 — using a treasure map opens its dig-site clue image. -->
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            Use the treasure map to see its dig-site clue.
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">3</div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span>Find the matching dig site.</span>
            <MapLink
              entityId="buried_treasure_chest"
              entityType="item"
              compact
            />
          </div>
          <!-- Source: server-scripts/TreasureLocation.cs:13-18,31-37 — treasure locations require the matching map in inventory. -->
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            Each treasure map points to one dig site. Use the clue or the map
            links on this page to find it.
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">4</div>
        <div>
          <div>
            Dig with a <ItemLink
              itemId={data.keyItems.shovel.id}
              itemName={data.keyItems.shovel.name}
              quality={data.keyItems.shovel.quality}
              tooltipHtml={data.keyItems.shovel.tooltip_html}
              imageAvailable={data.itemIconPaths[data.keyItems.shovel.id]}
            />.
          </div>
          <!-- Source: server-scripts/TreasureLocation.cs:61-63,78-90,119-131,160-163 — digging requires a matching map, a shovel, and room for the reward; success consumes the map and grants 0.5% skill until the 100% cap. -->
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            Bring a Shovel and at least one free inventory slot. A successful
            dig awards the treasure and gives +0.5% Treasure Hunter until 100%.
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 last:pb-0 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">5</div>
        <div>
          <div>
            Open the <ItemLink
              itemId={data.keyItems.buried_treasure_chest.id}
              itemName={data.keyItems.buried_treasure_chest.name}
              quality={data.keyItems.buried_treasure_chest.quality}
              tooltipHtml={data.keyItems.buried_treasure_chest.tooltip_html}
              imageAvailable={data.itemIconPaths[
                data.keyItems.buried_treasure_chest.id
              ]}
            />.
          </div>
          <!-- Source: server-scripts/ChestItem.cs:24-31 — Buried Treasure Chest grants unique rewards and applies Treasure Hunter bonus to relic rolls only. -->
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            Each chest gives up to {data.buriedChestRewardLimit} unique rewards. Treasure
            Hunter
            <a
              href="#calculator"
              class="text-blue-600 hover:underline dark:text-blue-400"
            >
              improves the chance
            </a> that those rewards include relics.
          </p>
          <!-- Source: server-scripts/ChestItem.cs:16-20 — opening needs as many free inventory slots as the reward limit, or one fewer if this is the last chest in its stack. -->
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            Opening the chest requires {data.buriedChestRewardLimit} free inventory
            slots, or {data.buriedChestRewardLimit - 1} if it is the last chest in
            its stack.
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
  </section>

  <section id="calculator" class="space-y-4">
    <h2 class="flex items-center gap-2 text-xl font-semibold">
      <CalculatorIcon class="h-5 w-5 text-cyan-500" />
      Relic Reward Calculator
    </h2>

    <div class="rounded-lg border bg-muted/15 p-4">
      <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label for="treasure-hunter-skill-slider" class="shrink-0">
          Treasure Hunter Skill
        </label>
        <input
          id="treasure-hunter-skill-slider"
          type="range"
          min="0"
          max="100"
          step="0.5"
          bind:value={skillLevel}
          class="h-2 w-48 cursor-pointer appearance-none rounded-lg bg-muted accent-primary"
        />
        <span class="w-16 font-mono">{skillLevel.toFixed(1)}%</span>
      </div>

      <div class="mt-4 grid gap-3 sm:grid-cols-3">
        <div class="rounded-lg border bg-background p-3">
          <div class="text-sm text-muted-foreground">Relic Chance Bonus</div>
          <div class="text-xl font-semibold">
            +{formatPercentagePoints(relicRollBonus)}
          </div>
        </div>
        <div class="rounded-lg border bg-background p-3">
          <div class="text-sm text-muted-foreground">Treasures to Cap</div>
          <div class="text-xl font-semibold">{successfulDigsToCap}</div>
        </div>
        <div class="rounded-lg border bg-background p-3">
          <div class="text-sm text-muted-foreground">Skill Gain</div>
          <!-- Source: server-scripts/TreasureLocation.cs:87-90 — successful digs grant +0.5% Treasure Hunter until the 100% cap. -->
          <div class="text-xl font-semibold">+0.5% per treasure until 100%</div>
        </div>
      </div>
    </div>

    <div class="overflow-hidden rounded-lg border">
      <div class="overflow-x-auto">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="p-3 text-left font-medium">Reward</th>
              <th class="p-3 text-left font-medium">Effect</th>
              <th class="p-3 text-right font-medium">Baseline</th>
              <th class="p-3 text-right font-medium">At Selected Skill</th>
              <th class="p-3 text-right font-medium">
                Change<sup class="ml-0.5 font-normal text-muted-foreground">
                  *
                </sup>
              </th>
            </tr>
          </thead>
          <tbody>
            {#each displayedChestRewards as reward (reward.item_id)}
              <tr class="border-t hover:bg-muted/25">
                <td class="p-3">
                  <ItemLink
                    variant="reference"
                    fallback={Package}
                    itemId={reward.item_id}
                    itemName={reward.display_name}
                    quality={reward.quality}
                    tooltipHtml={reward.tooltip_html}
                    imageAvailable={data.itemIconPaths[reward.item_id]}
                  />
                </td>
                <td class="p-3">
                  {#if reward.relic_buff_id}
                    <a
                      href="/skills/{reward.relic_buff_id}"
                      class="text-blue-600 hover:underline dark:text-blue-400"
                    >
                      {reward.relic_buff_name ||
                        reward.relic_buff_id.replace(/_/g, " ")}
                    </a>
                  {:else}
                    <span class="text-muted-foreground">—</span>
                  {/if}
                </td>
                <td class="p-3 text-right font-mono">
                  {formatPercent(reward.baseline_open_chance)}
                </td>
                <td class="p-3 text-right font-mono">
                  {formatPercent(reward.adjusted_open_chance)}
                </td>
                <td class="p-3 text-right font-mono">
                  {#if Math.abs(reward.change_from_baseline) < 0.0005}
                    <span class="text-muted-foreground">—</span>
                  {:else}
                    <span
                      class={reward.change_from_baseline > 0
                        ? "text-emerald-600 dark:text-emerald-300"
                        : "text-orange-600 dark:text-orange-300"}
                    >
                      {formatSignedPercentagePoints(
                        reward.change_from_baseline,
                      )}
                    </span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <!-- Source: server-scripts/ChestItem.cs:24,61 — chest reward selection loop runs up to 10 passes until the slot count is filled. -->
      <p class="border-t bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
        <span aria-hidden="true">*</span> The chest checks its rewards up to 10 times
        until it fills the available reward slots. Each check gives relics another
        chance, so the bonus shown above can have a larger effect per chest.
      </p>
    </div>
  </section>
  <section id="treasure-maps" class="space-y-4">
    <h2 class="flex items-center gap-2 text-xl font-semibold">
      <MapIcon class="h-5 w-5 text-amber-500" />
      Treasure Maps ({formatNumber(data.treasureMaps.length)})
    </h2>

    <div class="overflow-hidden rounded-lg border">
      <div class="overflow-x-auto">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="p-3 text-left font-medium">Map</th>
              <th class="p-3 text-left font-medium">Destination</th>
              <th class="p-3 text-left font-medium">Reward</th>
              <th class="p-3 text-left font-medium">Location</th>
            </tr>
          </thead>
          <tbody>
            {#each data.treasureMaps as map (map.id)}
              <tr class="border-t hover:bg-muted/25">
                <td class="p-3">
                  <ItemLink
                    variant="reference"
                    fallback={Package}
                    itemId={map.id}
                    itemName={map.name}
                    quality={map.quality}
                    tooltipHtml={map.tooltip_html}
                    imageAvailable={data.itemIconPaths[map.id]}
                  />
                </td>
                <td class="p-3">
                  <a
                    href="/zones/{map.destination_zone_id}"
                    class="text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {map.destination_zone_name}
                  </a>
                  {#if map.destination_sub_zone_name && !sameDestination(map.destination_zone_name, map.destination_sub_zone_name)}
                    <span class="text-muted-foreground">
                      / {map.destination_sub_zone_name}
                    </span>
                  {/if}
                </td>
                <td class="p-3">
                  <ItemLink
                    variant="reference"
                    fallback={Package}
                    itemId={map.reward_item_id}
                    itemName={map.reward_item_name}
                    quality={map.reward_quality}
                    tooltipHtml={map.reward_item_tooltip}
                    imageAvailable={data.itemIconPaths[map.reward_item_id]}
                  />
                </td>
                <td class="p-3">
                  <MapLink
                    entityId={map.treasure_location_id}
                    entityType="treasure"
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
</div>
