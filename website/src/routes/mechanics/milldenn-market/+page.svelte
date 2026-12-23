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
    marketListId,
  } from "#lib/data/milldenn-market.ts";
  import type { MarketGood, MarketList } from "#lib/server/milldenn-market.ts";
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  const link = "reference-link";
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
  const visibleShelves = $derived(
    shelves.filter((list) => matching(list).length > 0),
  );
  const visibleFinds = $derived(
    finds.filter((list) => matching(list).length > 0),
  );
  const matchCount = $derived(
    data.lists.reduce((sum, list) => sum + matching(list).length, 0),
  );
</script>

{#snippet goodsList(goods: MarketGood[])}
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
          <span class="text-currency">
            {range(good.price)}g
          </span>
          <span class="block text-sm">
            ×{range(good.quantity)} · {formatStockChance(good.stockChance)}
          </span>
        </span>
      </li>
    {/each}
  </ul>
{/snippet}

<Seo
  title="Milldenn Market - Ancient Kingdoms"
  description="Where the Milldenn Market's traders stand, what they sell, what it costs, and how the stock rotates."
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
      <!-- Source: server-scripts/AmbientWorldPopulation.cs:TickMilldennMarket,PopulateMarketStands; MilldennMarketGoods.cs:Tick,Advance,AfterSale -->
      <p>
        Look for {proseRange(data.stallCount)} traders around the fountain in
        <a href="/zones/crescent_coast" class={link}>Crescent Coast</a>. Stalls
        1 to {formatNumber(
          data.stalls.filter((stall) => stall.alwaysStaffed).length,
        )} always have a trader.
      </p>
      <p>
        Each stall starts with {proseRange(data.stockLots)} offers and adds one every
        {proseRange(data.stockMinutes)} minutes, even while you're away from Milldenn.
        At {data.capacity} offers, the oldest makes way for the next arrival. Buying
        a lot removes it without changing the schedule.
      </p>
      <!-- Source: server-scripts/MilldennMarketGoods.cs:MakeLot -->
      <p>
        Ordinary goods cost {proseRange(data.priceMultiplier)} times their normal
        price. Rare materials and equipment can cost more.
        {#if data.dungeonPriceMultiplier}Dungeon finds cost {data.dungeonPriceMultiplier}
          times their normal price.{/if}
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
              class="absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-sm font-bold text-white shadow {stall.alwaysStaffed
                ? 'bg-amber-800'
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
        Each row shows the price for the whole lot, how many items you get and
        the chance of seeing it in the first stall's opening stock. Later
        arrivals depend on what's still for sale and what other players buy.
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
            class="w-full max-w-64 rounded-md border border-border bg-background px-3 py-1.5 text-foreground"
          />
        </label>
        {#if needle}
          <span role="status">
            {formatNumber(matchCount)}
            {matchCount === 1 ? "item matches" : "items match"}
          </span>
        {/if}
      </div>

      <!-- Source: server-scripts/MilldennMarketGoods.cs:TryOffer,PickExclusive; AmbientAdventurer.cs:RefreshMarketStock,TickMarketStall -->
      {#if visibleFinds.length}
        <section id="rare-finds" class="space-y-4">
          <h2 class="text-base font-semibold text-foreground">Rare Finds</h2>
          <p>
            Traders announce exclusive offers. An exclusive cannot appear while
            another stall has it or while it is among the most recent half of
            the exclusive list.
          </p>
          {#each visibleFinds as list (list.id)}
            <div id={marketListId(list.id)} class="space-y-2">
              <h3 class="font-medium text-foreground">{list.name}</h3>
              <p>
                Opening chance for this group: {formatStockChance(
                  list.stockChance,
                )}
              </p>
              {@render goodsList(matching(list))}
            </div>
          {/each}
        </section>
      {/if}
      <!-- Source: server-scripts/MilldennMarketGoods.cs:TryOffer,Category — the other lots come from weighted shelves, at most one per group, the four equipment shelves forming one group, and epic equipment only as the first lot. -->

      {#if visibleShelves.length}
        <section id="shelves" class="space-y-4">
          <h2 class="text-base font-semibold text-foreground">Shelves</h2>
          <p>
            At opening, each stall draws from different groups. Later it can
            repeat a group, but it can only hold one ore offer at a time.
          </p>
          <div class="overflow-x-auto">
            <table class="w-full border-collapse text-sm">
              <thead>
                <tr class="border-b border-border text-foreground">
                  <th class="py-2 pr-4 text-left font-medium">Shelf</th>
                  <th class="py-2 pr-4 text-right font-medium">
                    Opening Chance
                  </th>
                  <th class="py-2 pr-4 text-right font-medium">Lot</th>
                  <th class="py-2 pr-4 text-right font-medium">
                    {needle ? "Matches" : "Items"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {#each visibleShelves as list (list.id)}
                  <tr class="border-b border-border/50">
                    <td class="py-2 pr-4">
                      <a href="#{marketListId(list.id)}" class={link}>
                        {list.name}
                      </a>
                    </td>
                    <td class="py-2 pr-4 text-right font-mono">
                      {formatStockChance(list.stockChance)}
                    </td>
                    <td
                      class="py-2 pr-4 text-right font-mono whitespace-nowrap"
                    >
                      {range(list.quantity)}
                    </td>
                    <td class="py-2 pr-4 text-right font-mono">
                      {formatNumber(matching(list).length)}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          {#each visibleShelves as list (list.id)}
            <div id={marketListId(list.id)} class="space-y-2">
              <h3 class="font-medium text-foreground">{list.name}</h3>
              <p>
                Opening chance for this group: {formatStockChance(
                  list.stockChance,
                )}
              </p>
              {@render goodsList(matching(list))}
            </div>
          {/each}
        </section>
      {/if}
    </Card.Content>
  </Card.Root>
</div>
