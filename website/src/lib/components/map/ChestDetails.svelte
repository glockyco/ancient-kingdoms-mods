<script lang="ts">
  import type { Snippet } from "svelte";
  import type { ChestMapEntity } from "#lib/types/map.ts";
  import { loadChestPopupDetails } from "#lib/queries/popup.ts";
  import MapItemLink from "./MapItemLink.svelte";
  import DeferredDetails from "./DeferredDetails.svelte";
  import LootRow from "./LootRow.svelte";
  import { formatDuration } from "#lib/utils/format.ts";
  let {
    chest,
    name,
    zone,
    onSelectItem,
  }: {
    chest: ChestMapEntity;
    name: string;
    zone: Snippet;
    onSelectItem: (id: string) => void;
  } = $props();
</script>

<DeferredDetails
  id={chest.id}
  {name}
  load={loadChestPopupDetails}
  itemIds={(details) => details.drops.map((drop) => drop.itemId)}
>
  {#snippet children(chestDetails, isLoading, itemIconPaths)}
    {@render zone()}
    {#if chest.keyRequiredName && chest.keyRequiredId}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Key</span>
        <MapItemLink
          itemId={chest.keyRequiredId}
          itemName={chest.keyRequiredName}
          tooltipHtml={null}
          onSelect={onSelectItem}
        />
      </div>
    {:else if chest.keyRequiredName}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Key</span>
        <span>{chest.keyRequiredName}</span>
      </div>
    {/if}
    <div class="flex justify-between">
      <span class="text-muted-foreground">Respawn</span>
      <span>{formatDuration(chest.respawnTime)}</span>
    </div>

    <!-- Drops (lazy-loaded) -->
    {#if isLoading}
      <div
        aria-hidden="true"
        class="py-2 text-center text-sm text-muted-foreground"
      >
        Loading...
      </div>
    {:else if chestDetails && chestDetails.drops.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">Drops</div>
        <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
          {#each chestDetails.drops as drop, i (i)}
            <div>
              <LootRow {drop} {itemIconPaths} {onSelectItem} />
              {#if drop.isRandomItem && drop.randomItemOutcomes}
                <div class="ml-2 truncate text-muted-foreground">
                  <span>Can Be:</span>
                  {#each drop.randomItemOutcomes.slice(0, 3) as outcome, j (j)}
                    <button
                      type="button"
                      onclick={() => onSelectItem(outcome.itemId)}
                      class="cursor-pointer item-link"
                    >
                      {outcome.itemName}{j <
                      Math.min(drop.randomItemOutcomes.length, 3) - 1
                        ? ","
                        : ""}
                    </button>
                  {/each}
                  {#if drop.randomItemOutcomes.length > 3}...{/if}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    {/if}
  {/snippet}
</DeferredDetails>
