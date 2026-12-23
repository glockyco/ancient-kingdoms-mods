<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import GuideColumns from "#lib/components/professions/GuideColumns.svelte";
  import ProfessionGuide from "#lib/components/professions/ProfessionGuide.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import MapLink from "#lib/components/MapLink.svelte";
  import { calculateChestRewards } from "#lib/calculation/chest-rewards.ts";
  import CalculatorIcon from "@lucide/svelte/icons/calculator";
  import MapIcon from "@lucide/svelte/icons/map";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import MonsterSources from "#lib/components/professions/MonsterSources.svelte";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  let relicsOnly = $state(false);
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
        (reward) =>
          (!relicsOnly || reward.scales_with_treasure_hunter) &&
          !reward.withheld,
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

{#snippet keyItem(id: keyof PageData["keyItems"])}
  {@const item = data.keyItems[id]}
  <ItemLink
    variant="reference"
    fallback={Package}
    itemId={id}
    itemName={item.name}
    quality={item.quality}
    tooltipHtml={item.tooltip_html}
    imageAvailable={data.itemIconPaths[id]}
  />
{/snippet}
<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description="Find Random Map drops, match clue images to dig sites and compare relic odds per Buried Treasure Chest."
  path="/professions/treasure_hunter"
/>

<ProfessionGuide name={data.profession.name}>
  <ProfessionHeader
    profession={data.profession}
    icon={MapIcon}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[
      { id: "digging", label: "Digging" },
      { id: "sources", label: "Map drops" },
      { id: "calculator", label: "Rewards" },
      { id: "treasure-maps", label: "Clues" },
    ]}
  >
    Follow treasure maps to dig up Buried Treasure Chests. Higher Treasure
    Hunter skill improves your chances of finding relics inside.
  </ProfessionHeader>
  <!-- Source: server-scripts/uMMORPG.Scripts.ScriptableItems/TreasureMapItem.cs:12-15; server-scripts/Player.cs:12362-12379 — using a treasure map opens its dig-site clue image. -->
  <!-- Source: server-scripts/TreasureLocation.cs:13-18,31-37 — treasure locations require the matching map in inventory. -->
  <!-- Source: server-scripts/TreasureLocation.cs:61-63,78-90,119-131,160-163 — digging requires a matching map, a shovel, and room for the reward; success consumes the map and grants 0.5% skill until the 100% cap. -->
  <!-- Source: server-scripts/ChestItem.cs:24-31 — Buried Treasure Chest grants unique rewards and applies Treasure Hunter bonus to relic rolls only. -->
  <!-- Source: server-scripts/ChestItem.cs:16-20 — opening needs as many free inventory slots as the reward limit, or one fewer if this is the last chest in its stack. -->
  <section class="space-y-4" id="digging">
    <h2 class="text-xl font-semibold">Finding the dig site</h2>
    <GuideColumns>
      <p>
        Use a treasure map to see its clue. Bring the matching map, a {@render keyItem(
          "shovel",
        )} and one free inventory slot. A successful dig consumes the map and adds
        0.5% Treasure Hunter until you reach 100%.
      </p>
      <p>
        To open a {@render keyItem("buried_treasure_chest")}, leave {data.buriedChestRewardLimit}
        slots free, or {data.buriedChestRewardLimit - 1} if it's the last chest in
        the stack.
      </p>
    </GuideColumns>
    <details id="sources" class="border-y">
      <summary class="py-4 cursor-pointer font-semibold">
        Random Map drops ({data.drops.length})
      </summary>
      <p>
        These are the odds of getting a {@render keyItem("random_map")}. Which
        map you receive is decided separately.
      </p>
      <MonsterSources portraits={data.monsterPortraits} sources={data.drops} />
    </details>
  </section>
  <section id="calculator" class="space-y-4">
    <h2 class="flex items-center gap-2 text-xl font-semibold">
      <CalculatorIcon class="h-5 w-5 text-cyan-500" />
      Relic Reward Calculator
    </h2>
    <p class="text-sm text-muted-foreground">
      At full mastery, each relic roll gains 10 percentage points (pp).
    </p>

    <div class="grid rounded-xl border bg-muted/20 md:grid-cols-[2fr_3fr]">
      <label class="block space-y-3 p-5 lg:p-7">
        <span class="flex justify-between gap-2 font-semibold">
          Treasure Hunter <span class="tabular-nums">{skillLevel}%</span>
        </span>
        <input
          id="treasure-hunter-skill-slider"
          class="js-only w-full h-11 accent-amber-600 dark:accent-amber-400"
          type="range"
          min="0"
          max="100"
          step="0.5"
          bind:value={skillLevel}
        />
      </label>
      <div
        class="grid grid-cols-2 gap-3 p-5 lg:p-7 border-t md:border-t-0 md:border-l"
        aria-live="polite"
      >
        <div>
          <div class="text-sm text-muted-foreground">Bonus per relic roll</div>
          <div
            class="mt-1 text-2xl font-semibold tabular-nums text-amber-800 dark:text-amber-300"
          >
            +{formatPercentagePoints(relicRollBonus)}
          </div>
        </div>
        <div>
          <div class="text-sm text-muted-foreground">Digs to full mastery</div>
          <div class="mt-1 text-2xl font-semibold tabular-nums">
            {successfulDigsToCap}
          </div>
        </div>
      </div>
    </div>
    <details class="border-y">
      <summary class="cursor-pointer py-4 font-medium">
        Rewards per chest ({data.buriedChestRewards.length})
      </summary>
      <label class="js-only flex gap-2 items-center min-h-11 text-sm">
        <input type="checkbox" class="size-5" bind:checked={relicsOnly} />Relics
        only
      </label>
      <div class="overflow-hidden rounded-lg border">
        <ScrollRegion label="Rewards per chest">
          <table class="w-full whitespace-nowrap">
            <thead class="bg-muted/50">
              <tr>
                <th class="p-3 text-left font-medium">Reward</th>
                <th class="p-3 text-left font-medium">Effect</th>
                <th class="p-3 text-right font-medium">Baseline</th>
                <th class="p-3 text-right font-medium">At Selected Skill</th>
                <th class="p-3 text-right font-medium">
                  Change<sup
                    class="ml-0.5 text-sm font-normal text-muted-foreground"
                  >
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
                        class="reference-link"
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
        </ScrollRegion>
        <!-- Source: server-scripts/ChestItem.cs:24,61 — chest reward selection loop runs up to 10 passes until the slot count is filled. -->
        <p class="border-t bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
          <span aria-hidden="true">*</span> The chest checks its rewards up to 10
          times until it fills the available reward slots. Each check gives relics
          another chance, so the bonus shown above can have a larger effect per chest.
        </p>
      </div>
    </details>
  </section>
  <section id="treasure-maps" class="space-y-4">
    <h2 class="flex items-center gap-2 text-xl font-semibold">
      <MapIcon class="h-5 w-5 text-amber-500" />
      Treasure Maps ({formatNumber(data.treasureMaps.length)})
    </h2>
    <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {#each data.treasureMaps as map (map.treasure_location_id)}
        <article class="flex flex-col gap-3 rounded-xl border p-4 text-sm">
          <ItemLink
            variant="reference"
            fallback={Package}
            itemId={map.id}
            itemName={map.name}
            quality={map.quality}
            tooltipHtml={map.tooltip_html}
            imageAvailable={data.itemIconPaths[map.id]}
          />
          {#if map.treasure_map_image_location}
            {@const src = generatedImageAsset(map.treasure_map_image_location)}
            <a href={src} class="block">
              <img
                {src}
                alt={"Dig site clue for " + map.name}
                class="h-24 sm:h-36 w-full rounded-md bg-muted/40 object-contain"
                loading="lazy"
              />
            </a>
          {/if}
          <div class="flex items-center justify-between gap-2">
            <a class="reference-link" href="/zones/{map.destination_zone_id}">
              {map.destination_zone_name}{#if map.destination_sub_zone_name && !sameDestination(map.destination_zone_name, map.destination_sub_zone_name)}
                · {map.destination_sub_zone_name}{/if}
            </a>
            <MapLink
              entityId={map.treasure_location_id}
              entityType="treasure"
              compact
              name={"Dig site for " + map.name}
            />
          </div>
          <p class="text-muted-foreground">
            {#if map.id === "red_scabbard_map"}{#each data.special as source (source.quest_id)}Provided
                when you accept <a
                  class="reference-link"
                  href="/quests/{source.quest_id}"
                >
                  {source.quest_name}
                </a>.{/each}{:else if map.chance !== null}{formatPercent(
                map.chance,
              )} of
              <a href="#sources" class="reference-link">
                Random Map drops
              </a>{/if}
          </p>
          <div class="mt-auto border-t pt-3">
            <ItemLink
              variant="reference"
              fallback={Package}
              itemId={map.reward_item_id}
              itemName={map.reward_item_name}
              quality={map.reward_quality}
              tooltipHtml={map.reward_item_tooltip}
              imageAvailable={data.itemIconPaths[map.reward_item_id]}
            />
          </div>
        </article>{/each}
    </div>
  </section>
</ProfessionGuide>
