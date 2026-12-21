<script lang="ts">
  import LootRow from "./LootRow.svelte";
  import MapItemLink from "#lib/components/map/MapItemLink.svelte";
  import { formatAltarRewardTier } from "#lib/calculation/altar.ts";
  import { formatPercent } from "#lib/utils/format.ts";
  import { type AltarMapEntity } from "#lib/types/map.ts";
  import { loadAltarPopupDetails } from "#lib/queries/popup.ts";
  import DeferredDetails from "./DeferredDetails.svelte";
  import { altarItemIds } from "./altar-items.ts";
  import type { Snippet } from "svelte";
  let {
    altar,
    zone,
    onSelectMonster,
    onSelectItem,
    onHoverMonster,
  }: {
    altar: AltarMapEntity;
    zone: Snippet;
    onSelectMonster: (monsterId: string) => void;
    onSelectItem: (itemId: string) => void;
    onHoverMonster?: (monsterId: string | null) => void;
  } = $props();
</script>

<DeferredDetails
  id={altar.id}
  name={altar.name}
  load={loadAltarPopupDetails}
  itemIds={altarItemIds}
>
  {#snippet children(altarDetails, isLoading, itemIconPaths)}
    {@render zone()}
    {#if altar.minLevel > 0}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Level</span>
        <span>{altar.minLevel}+</span>
      </div>
    {/if}
    <div class="flex justify-between">
      <span class="text-muted-foreground">Waves</span>
      <span>{altar.totalWaves}</span>
    </div>
    {#if altar.activationItemName && altar.activationItemId}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Requires</span>
        <MapItemLink
          itemId={altar.activationItemId}
          itemName={altar.activationItemName}
          tooltipHtml={null}
          onSelect={onSelectItem}
        />
      </div>
    {:else if altar.activationItemName}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Requires</span>
        <span>{altar.activationItemName}</span>
      </div>
    {/if}

    <!-- Boss names prominently -->
    {#if altar.finalBossNames.length > 0}
      <div class="mt-1 rounded bg-red-500/20 px-2 py-1">
        <span class="text-red-400">Boss: </span>
        {#each altar.finalBossNames as bossName, i (i)}{#if i > 0},&nbsp;{/if}{#if altar.finalBossIds[i]}<button
              type="button"
              onclick={() => onSelectMonster(altar.finalBossIds[i])}
              onmouseenter={() => onHoverMonster?.(altar.finalBossIds[i])}
              onmouseleave={() => onHoverMonster?.(null)}
              class="cursor-pointer text-red-200 underline hover:opacity-80"
            >
              {bossName}
            </button>{:else}<span class="text-red-200">
              {bossName}
            </span>{/if}{/each}
      </div>
    {/if}

    <!-- Event radius info -->
    {#if altar.radiusEvent > 0}
      <div class="flex items-center gap-2 border-t pt-2">
        <span
          class="inline-block h-2 w-2 rounded-full border border-orange-400 bg-orange-400/20"
        ></span>
        <span class="text-muted-foreground">
          Event radius {altar.radiusEvent} yd
        </span>
      </div>
    {/if}
    {#if altar.eventSpawnPositions.length > 0}
      <div class="flex items-center gap-2">
        <span
          class="inline-block h-2 w-2 rounded-full border border-orange-900 bg-orange-400"
        ></span>
        <span class="text-muted-foreground">Monster Spawn Points</span>
      </div>
    {/if}

    <!-- Rewards by tier (lazy-loaded) -->
    {#if isLoading}
      <div
        aria-hidden="true"
        class="py-2 text-center text-sm text-muted-foreground"
      >
        Loading...
      </div>
    {:else if altarDetails && altarDetails.rewards.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">
          Rewards
        </div>
        <div class="space-y-2">
          {#each altarDetails.rewards as reward (reward.tier)}
            <div>
              <MapItemLink
                itemId={reward.itemId}
                itemName={reward.itemName}
                tooltipHtml={itemIconPaths ? reward.tooltipHtml : null}
                imageAvailable={itemIconPaths?.[reward.itemId]}
                quality={reward.quality}
                class="truncate"
                onSelect={onSelectItem}
              />
              <div class="text-sm text-muted-foreground">
                {formatAltarRewardTier(reward.tier, reward, reward.maxLevel)}
                {#if reward.dropRate !== null}
                  · {formatPercent(reward.dropRate, {
                    decimals: 1,
                    trailingZeros: true,
                  })}
                {/if}
              </div>
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Boss bestiary drops (lazy-loaded) -->
    {#if altarDetails && altarDetails.bossDrops.length > 0}
      {#each altarDetails.bossDrops as bossDrop (bossDrop.monsterId)}
        <div class="border-t pt-2">
          <div class="mb-1 text-sm font-medium text-muted-foreground">
            <button
              type="button"
              onclick={() => onSelectMonster(bossDrop.monsterId)}
              onmouseenter={() => onHoverMonster?.(bossDrop.monsterId)}
              onmouseleave={() => onHoverMonster?.(null)}
              class="cursor-pointer underline hover:opacity-80"
            >
              {bossDrop.monsterName}
            </button>
            Drops
          </div>
          <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
            {#each bossDrop.drops as drop, i (i)}
              <LootRow {drop} {itemIconPaths} {onSelectItem} />
            {/each}
          </div>
        </div>
      {/each}
    {/if}
  {/snippet}
</DeferredDetails>
