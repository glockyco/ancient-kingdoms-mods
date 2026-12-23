<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import {
    formatNumber,
    formatPercent,
    distinctSubzoneName,
  } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import GuideColumns from "#lib/components/professions/GuideColumns.svelte";
  import ProfessionGuide from "#lib/components/professions/ProfessionGuide.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import MapLink from "#lib/components/MapLink.svelte";
  import { calculateChestRewards } from "#lib/calculation/chest-rewards.ts";
  import { snapshot } from "$app/navigation";
  import MapIcon from "@lucide/svelte/icons/map";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import MonsterSources from "#lib/components/professions/MonsterSources.svelte";
  import ProfessionCalculator from "#lib/components/professions/ProfessionCalculator.svelte";
  import CalculatorResults from "#lib/components/professions/CalculatorResults.svelte";
  import SkillControl from "#lib/components/professions/SkillControl.svelte";
  import ProfessionTable from "#lib/components/professions/ProfessionTable.svelte";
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
  const comparisonSkill = $derived(skillLevel === 0 ? 100 : 0);
  const comparisonRewards = $derived(
    calculateChestRewards(data.buriedChest, comparisonSkill / 100),
  );
  const adjustedChestRewards = $derived(
    calculateChestRewards(data.buriedChest, skillFraction).map(
      (reward, index) => ({
        ...reward,
        comparisonChance: comparisonRewards[index].open_chance,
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

  let sourceQuery = $state("");
  let relicId = $state("");
  const drops = $derived(
    data.drops.filter((drop) =>
      [drop.monster_name, ...drop.zones.map((zone) => zone.zone_name)].some(
        (text) => text.toLowerCase().includes(sourceQuery.trim().toLowerCase()),
      ),
    ),
  );
  const relics = $derived(
    adjustedChestRewards.filter(
      (r) => r.scales_with_treasure_hunter && !r.withheld,
    ),
  );
  const target = $derived(
    relics.find((r) => r.item_id === relicId) ?? relics[0],
  );
  const odds = (value: number) =>
    formatPercent(value, { decimals: 2, preserveNonzero: true });
  snapshot({
    id: "treasure",
    capture: () => ({ skillLevel, relicId, relicsOnly, sourceQuery }),
    restore: (state) => {
      ({ skillLevel, relicId, relicsOnly, sourceQuery } = state);
    },
  });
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
      { id: "calculator", label: "Calculator" },
      { id: "rewards", label: "Rewards" },
      { id: "treasure-maps", label: "Clues" },
    ]}
  >
    Follow treasure maps to dig up chests. Higher Treasure Hunter skill improves
    your chance of finding relics when you open them.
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
      <summary class="py-3 cursor-pointer font-medium">
        Random Map drops ({data.drops.length})
      </summary>
      <div
        class="flex flex-wrap items-center justify-between gap-3 pb-3 text-sm"
      >
        <p>
          Each {@render keyItem("random_map")} gives one of {data.treasureMaps.filter(
            (map) => map.chance !== null,
          ).length} maps.
        </p>
        <input
          aria-label="Search map drops"
          class="js-only h-11 w-full rounded-md border bg-background px-3 sm:w-72"
          type="search"
          placeholder="Monster or zone"
          bind:value={sourceQuery}
        />
      </div>
      {#if drops.length}
        <MonsterSources portraits={data.monsterPortraits} sources={drops} />
      {:else}
        <p class="pb-4 text-sm text-muted-foreground" role="status">
          No matching monsters or zones.
        </p>
      {/if}
    </details>
  </section>
  <section id="calculator" class="space-y-4">
    <h2 class="text-xl font-semibold">Treasure Hunter calculator</h2>
    <ProfessionCalculator
      title="Target relic"
      reset={() => {
        skillLevel = 0;
        relicId = "";
        relicsOnly = false;
      }}
    >
      {#snippet controls()}
        <select
          aria-label="Target relic"
          class="js-only h-11 w-full rounded-md border bg-background px-2 text-sm"
          bind:value={relicId}
        >
          {#each relics as relic, i (relic.item_id)}
            <option value={i ? relic.item_id : ""}>{relic.display_name}</option>
          {/each}
        </select>
        <SkillControl
          label="Treasure Hunter skill"
          id="treasure-hunter-skill-slider"
          step={0.5}
          bind:value={skillLevel}
        />
        <p class="text-sm text-muted-foreground">
          {#if successfulDigsToCap}{successfulDigsToCap}
            {successfulDigsToCap === 1 ? "dig" : "digs"} to full mastery{:else}Full
            mastery{/if}
        </p>
      {/snippet}
      {#if target}
        <div class="space-y-5">
          <div>
            <ItemLink
              variant="reference"
              fallback={Package}
              itemId={target.item_id}
              itemName={target.display_name}
              quality={target.quality}
              tooltipHtml={target.tooltip_html}
              imageAvailable={data.itemIconPaths[target.item_id]}
            />
          </div>
          <CalculatorResults
            label="Chance per chest"
            value={odds(target.open_chance)}
            secondaryLabel="Average chests needed"
            secondaryValue={target.open_chance
              ? formatNumber(1 / target.open_chance, { decimals: 1 })
              : "Unavailable"}
          />
          <p class="text-sm leading-relaxed text-muted-foreground">
            At {comparisonSkill}% skill, the chance is {odds(
              target.comparisonChance,
            )} per chest. The average assumes you open every chest at {skillLevel}%
            skill.
          </p>
        </div>
      {/if}
      {#snippet extra()}
        <details class="border-t text-sm">
          <summary class="cursor-pointer px-5 py-3 font-medium lg:px-7">
            How chest rewards work
          </summary>
          <!-- Source: server-scripts/ChestItem.cs:24,61. Stop at the reward limit or ten passes. -->
          <p class="px-5 pb-4 leading-relaxed text-muted-foreground lg:px-7">
            The chest checks the reward list up to 10 times, stopping once it
            awards {data.buriedChestRewardLimit} different items. At {skillLevel}%
            skill, each relic roll gains {formatNumber(relicRollBonus * 100, {
              decimals: 2,
            })} percentage points. Relics can fill slots that would otherwise go to
            other items.
          </p>
        </details>
      {/snippet}
    </ProfessionCalculator>
    <details class="border-y" id="rewards">
      <summary class="cursor-pointer py-3 font-medium">
        Rewards per chest ({adjustedChestRewards.filter((r) => !r.withheld)
          .length})
      </summary>
      <label class="js-only flex gap-2 items-center min-h-11 text-sm">
        <input type="checkbox" class="size-4" bind:checked={relicsOnly} />Relics
        only
      </label>
      <ProfessionTable label="Rewards per chest" class="rounded-lg border mb-4">
        <table class="w-full tabular-nums">
          <thead class="bg-muted/50">
            <tr>
              <th class="p-3 text-left font-medium">Reward</th>
              <th class="p-3 text-right font-medium">
                At {comparisonSkill}% skill
              </th>
              <th class="p-3 text-right font-medium">At {skillLevel}% skill</th>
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
                  {#if reward.relic_buff_id}<a
                      href="/skills/{reward.relic_buff_id}"
                      class="reference-link ml-9 block"
                    >
                      {reward.relic_buff_name === reward.display_name
                        ? "View effect"
                        : reward.relic_buff_name ||
                          reward.relic_buff_id.replace(/_/g, " ")}
                    </a>{/if}
                </td>
                <td
                  class="p-3 text-right"
                  data-label="{comparisonSkill}% skill"
                >
                  {odds(reward.comparisonChance)}
                </td>
                <td class="p-3 text-right" data-label="{skillLevel}% skill">
                  {odds(reward.open_chance)}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ProfessionTable>
    </details>
  </section>
  <section id="treasure-maps" class="space-y-4">
    <h2 class="text-xl font-semibold">
      Treasure maps ({formatNumber(data.treasureMaps.length)})
    </h2>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                class="w-full aspect-[4/3] rounded-md bg-muted/40 object-contain"
                loading="lazy"
              />
            </a>
          {/if}
          <div class="flex items-center justify-between gap-2">
            <a class="reference-link" href="/zones/{map.destination_zone_id}">
              {map.destination_zone_name}{#if map.destination_sub_zone_name && distinctSubzoneName(map.destination_zone_name, map.destination_sub_zone_name)}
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
                </a>.{/each}{:else if map.chance !== null}{odds(map.chance)} of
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
