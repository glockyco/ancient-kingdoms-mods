<script lang="ts">
  import Package from "@lucide/svelte/icons/package";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
  import { MECHANICS_SECTIONS } from "#lib/data/mechanics-sections.ts";
  import {
    formatStockChance,
    formatMarketWait,
    marketListId,
  } from "#lib/data/milldenn-market.ts";
  import type { MarketGood, MarketList } from "#lib/server/milldenn-market.ts";
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  const link = "text-blue-600 hover:underline dark:text-blue-400";
  const shelves = $derived(data.lists.filter((list) => list.kind === "shelf"));
  const finds = $derived(data.lists.filter((list) => list.kind !== "shelf"));
  const range = (value: { min: number; max: number }) =>
    value.min === value.max
      ? formatNumber(value.min)
      : formatRange(value.min, value.max);
  const proseRange = (value: { min: number; max: number }) =>
    value.min === value.max
      ? formatNumber(value.min)
      : `${formatNumber(value.min)} to ${formatNumber(value.max)}`;

  // Every item stays in the page. A name narrows every list to its matches.
  let query = $state("");
  const needle = $derived(query.trim().toLowerCase());
  const matching = (list: MarketList): MarketGood[] =>
    needle
      ? list.goods.filter((good) => good.name.toLowerCase().includes(needle))
      : list.goods;
  const matchCount = $derived(
    data.lists.reduce((sum, list) => sum + matching(list).length, 0),
  );
  // The smallest lot of the first ore, priced at the lowest and highest multiplier.
  const example = $derived.by(() => {
    const good = shelves.find((list) => list.id === "ores")?.goods[0];
    if (!good) return null;
    const count = good.quantity.min;
    const price = (multiplier: number) =>
      Math.ceil(good.buyPrice * count * multiplier);
    return {
      count,
      name: good.name,
      buyPrice: good.buyPrice,
      min: price(data.priceMultiplier.min),
      max: price(data.priceMultiplier.max),
    };
  });
</script>

{#snippet goodsList(goods: MarketGood[], showWait: boolean)}
  <ul class="gap-x-8 md:columns-2">
    {#each goods as good (good.id)}
      <li
        class="flex break-inside-avoid items-center justify-between gap-3 border-b border-border/50 py-1.5"
      >
        <ItemLink
          itemId={good.id}
          itemName={good.name}
          quality={good.quality}
          tooltipHtml={good.tooltipHtml}
          imageAvailable={data.itemIconPaths[good.id]}
          variant="reference"
          fallback={Package}
        />
        <span class="text-right font-mono whitespace-nowrap">
          <span class="text-yellow-600 dark:text-yellow-400">
            {range(good.price)}g
          </span>
          {#if showWait}
            <span class="block text-xs">
              {formatMarketWait(good.averageWaitHours)}
            </span>
          {/if}
        </span>
      </li>
    {/each}
  </ul>
{/snippet}

<Seo
  title="Milldenn Market - Ancient Kingdoms"
  description="Where the Milldenn Market's traders stand, what they sell, what it costs, and the average wait for each item."
  path="/mechanics/milldenn-market"
/>

<div class="container mx-auto max-w-5xl space-y-8 p-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Mechanics", href: "/mechanics" },
      { label: "Milldenn Market" },
    ]}
  />

  <h1 class="text-4xl font-bold">Milldenn Market</h1>
  <PageSections sections={MECHANICS_SECTIONS["/mechanics/milldenn-market"]} />

  <Card.Root id="how" class="bg-muted/30">
    <Card.Header>
      <Card.Title>How It Works</Card.Title>
      <Card.Description>
        Traders around the fountain in Milldenn sell random goods.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/AmbientWorldPopulation.cs:TickMilldennMarket,MarketZoneActiveChanged,PopulateMarketStands — the market runs while Crescent Coast is active and staffs the first 5 to 8 stalls in order. -->
      <p>
        The market is open while a player is in
        <a href="/zones/crescent_coast" class={link}>Crescent Coast</a>.
        {formatNumber(data.stallCount.min)} to {formatNumber(
          data.stallCount.max,
        )}
        traders stand at the stalls on the map. Stalls 1 to {formatNumber(
          data.stalls.filter((stall) => stall.alwaysStaffed).length,
        )} always have one.
      </p>
      <!-- Source: server-scripts/MilldennMarketGoods.cs:Draw; server-scripts/MilldennMarketStock.cs:AfterSale; server-scripts/AmbientAdventurer.cs:TickMarketStall,OnInteract — a restock holds 3 to 5 lots and lasts 180 to 300 seconds, a sale removes only its lot, and interacting with a trader opens its stall. -->
      <p>
        Each trader offers {proseRange(data.stockLots)} lots at once, each one item
        or a small stack. Talk to a trader to see and buy them. Every {proseRange(
          data.stockMinutes,
        )} minutes the trader restocks with new lots. A lot you buy stays gone until
        then.
      </p>
      <!-- Source: server-scripts/MilldennMarketGoods.cs:Draw — gold = ceil(buyPrice * quantity * Range(200, 501) / 100). -->
      <p>
        A lot costs {formatNumber(data.priceMultiplier.min)} to {formatNumber(
          data.priceMultiplier.max,
        )} times the item's normal price. {example
          ? `${formatNumber(example.count)} ${example.name}, normally ${formatNumber(example.buyPrice)} gold each, cost ${formatNumber(example.min)} to ${formatNumber(example.max)} gold.`
          : ""}
        {data.dungeonPriceMultiplier
          ? `A dungeon find costs ${formatNumber(data.dungeonPriceMultiplier)} times its normal price.`
          : ""}
      </p>
      {#if data.map}
        {@const map = data.map}
        <div
          class="relative max-w-3xl overflow-hidden rounded border border-border/50"
        >
          <img
            src="/{map.path}"
            width={map.width}
            height={map.height}
            alt="The fountain square in Milldenn with the market's stalls numbered"
            class="block h-auto w-full [image-rendering:pixelated]"
          />
          {#each data.stalls as stall (stall.id)}
            <span
              class="absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white shadow {stall.alwaysStaffed
                ? 'bg-amber-600'
                : 'bg-slate-600'}"
              style:left="{((stall.x - map.left) / map.widthYards) * 100}%"
              style:top="{((map.top - stall.y) / map.depthYards) * 100}%"
            >
              {stall.index + 1}
            </span>
          {/each}
        </div>
      {/if}
      <MapLink
        entityId={data.stalls[0].id}
        entityType="market_stall"
        name="Milldenn Market stalls"
      />
    </Card.Content>
  </Card.Root>

  <Card.Root id="goods" class="bg-muted/30">
    <Card.Header>
      <Card.Title>What They Sell</Card.Title>
      <Card.Description>
        Average Wait is an average over many waits for a trader to offer an
        item, counting only time the market is open and assuming nobody buys the
        lots first. A single wait can be much shorter or longer.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-6 text-sm text-muted-foreground">
      <div class="flex flex-wrap items-end gap-3">
        <label class="grid gap-1">
          <span class="text-foreground">Find an item</span>
          <input
            type="search"
            bind:value={query}
            placeholder="Item name"
            class="w-64 rounded-md border border-border bg-background px-3 py-1.5 text-foreground"
          />
        </label>
        {#if needle}
          <span role="status">
            {formatNumber(matchCount)}
            {matchCount === 1 ? "item matches" : "items match"}
          </span>
        {/if}
      </div>

      <!-- Source: server-scripts/MilldennMarketGoods.cs:RollFind,Draw — a time-based roll can start a restock with boss equipment, dungeon equipment or a market-only item, and that restock has no equipment shelf lot. -->
      <section id="rare-finds" class="space-y-4">
        <h2 class="text-base font-semibold text-foreground">Rare Finds</h2>
        <p>
          Now and then a restock starts with a rare find. That restock has no
          other equipment.
        </p>
        {#each finds.filter((list) => matching(list).length > 0) as list (list.id)}
          <div id={marketListId(list.id)} class="space-y-2">
            <h3 class="font-medium text-foreground">{list.name}</h3>
            <p>
              Average wait for any of them: {formatMarketWait(
                list.averageWaitHours,
              )}. {list.itemWaitHours === null
                ? ""
                : `For one in particular: ${formatMarketWait(list.itemWaitHours)}.`}
            </p>
            {@render goodsList(matching(list), list.itemWaitHours === null)}
          </div>
        {/each}
      </section>

      <!-- Source: server-scripts/MilldennMarketGoods.cs:Draw,Category — the other lots come from weighted shelves, at most one per group, the four equipment shelves forming one group, and epic equipment only as the first lot. -->
      <section id="shelves" class="space-y-4">
        <h2 class="text-base font-semibold text-foreground">Shelves</h2>
        <p>
          The other lots come from shelves. A restock takes at most one lot from
          potions, plants, ores, gems, food and drink, sundries and equipment
          each. Epic equipment is only ever the first lot.
        </p>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-sm">
            <thead>
              <tr class="border-b border-border text-foreground">
                <th class="py-2 pr-4 text-left font-medium">Shelf</th>
                <th class="py-2 pr-4 text-right font-medium">
                  Chance per Restock
                </th>
                <th class="py-2 pr-4 text-right font-medium">Lot</th>
                <th class="py-2 pr-4 text-right font-medium">Items</th>
              </tr>
            </thead>
            <tbody>
              {#each shelves as list (list.id)}
                <tr class="border-b border-border/50">
                  <td class="py-2 pr-4">
                    <a href="#{marketListId(list.id)}" class={link}>
                      {list.name}
                    </a>
                  </td>
                  <td class="py-2 pr-4 text-right font-mono">
                    {formatStockChance(list.stockChance)}
                  </td>
                  <td class="py-2 pr-4 text-right font-mono whitespace-nowrap">
                    {range(list.quantity)}
                  </td>
                  <td class="py-2 pr-4 text-right font-mono">
                    {formatNumber(list.goods.length)}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#each shelves.filter((list) => matching(list).length > 0) as list (list.id)}
          <div id={marketListId(list.id)} class="space-y-2">
            <h3 class="font-medium text-foreground">{list.name}</h3>
            <p>
              In {formatStockChance(list.stockChance)} of restocks, {proseRange(
                list.quantity,
              )} per lot. {list.itemWaitHours === null
                ? ""
                : `Average wait for each item: ${formatMarketWait(list.itemWaitHours)}.`}
            </p>
            {@render goodsList(matching(list), list.itemWaitHours === null)}
          </div>
        {/each}
      </section>
    </Card.Content>
  </Card.Root>
</div>
