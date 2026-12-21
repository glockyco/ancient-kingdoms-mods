<script lang="ts">
  import { formatPercent, formatNumber } from "#lib/utils/format.ts";
  import {
    type MarketStallMapEntity,
    type HouseMapEntity,
    type ShrineMapEntity,
  } from "#lib/types/map.ts";
  let {
    entity,
  }: { entity: HouseMapEntity | MarketStallMapEntity | ShrineMapEntity } =
    $props();
</script>

<!-- House Section -->
{#if entity.type === "house"}
  {@const house = entity}
  <div class="flex justify-between border-t pt-2">
    <span class="text-muted-foreground">Base Price</span>
    <span>{formatNumber(house.basePrice)} gold</span>
  </div>
  {#if house.subZoneName}
    <div class="flex justify-between">
      <span class="text-muted-foreground">Area</span>
      <span>{house.subZoneName}</span>
    </div>
  {/if}
  {#if house.factionId}
    <div class="flex justify-between">
      <span class="text-muted-foreground">Faction</span>
      <span>{house.factionId}</span>
    </div>
  {/if}
  {#if house.factionRequired > 0}
    <div class="flex justify-between">
      <span class="text-muted-foreground">Faction Required</span>
      <span>{formatNumber(house.factionRequired)}</span>
    </div>
  {/if}
{/if}

{#if entity.type === "market_stall"}
  <div class="flex justify-between border-t pt-2">
    <span class="text-muted-foreground">Chance of being staffed</span>
    <span>{formatPercent(entity.staffedProbability, { decimals: 0 })}</span>
  </div>
{/if}

{#if entity.type === "shrine"}
  {@const shrine = entity}
  <div class="flex justify-between gap-4">
    <span class="text-muted-foreground">Blessing</span>
    <span class="text-right text-pretty">{shrine.blessingSummary}</span>
  </div>
{/if}
