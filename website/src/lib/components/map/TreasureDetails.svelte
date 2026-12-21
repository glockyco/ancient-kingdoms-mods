<script lang="ts">
  import MapItemLink from "#lib/components/map/MapItemLink.svelte";
  import { scheduleDeferredTask } from "#lib/utils/defer.ts";
  import { type TreasureMapEntity } from "#lib/types/map.ts";
  import { loadMapItemIconPaths } from "#lib/queries/popup.ts";
  import type { Snippet } from "svelte";
  let {
    treasure,
    zone,
    onSelectItem,
  }: {
    treasure: TreasureMapEntity;
    zone: Snippet;
    onSelectItem: (itemId: string) => void;
  } = $props();
  let itemIconPaths = $state<Record<string, string | null> | null>(null);

  let loading = $state(true);
  $effect(() => {
    const current = treasure;
    let cancelled = false;
    itemIconPaths = null;
    loading = true;
    const cancel = scheduleDeferredTask(() => {
      void loadMapItemIconPaths([
        current.requiredMapId,
        ...(current.rewardId ? [current.rewardId] : []),
      ]).then((paths) => {
        if (cancelled) return;
        itemIconPaths = paths;
        loading = false;
      });
    });
    return () => {
      cancelled = true;
      cancel();
    };
  });
</script>

<span role="status" class="sr-only">
  {#if loading}Loading details for {treasure.name}…{:else}Details ready for {treasure.name}.{/if}
</span>
{@render zone()}
<div class="flex justify-between">
  <span class="text-muted-foreground">Map</span>
  <MapItemLink
    itemId={treasure.requiredMapId}
    itemName={treasure.requiredMapName}
    tooltipHtml={itemIconPaths ? treasure.requiredMapTooltipHtml : null}
    imageAvailable={itemIconPaths?.[treasure.requiredMapId]}
    onSelect={onSelectItem}
  />
</div>
<div class="flex justify-between">
  <span class="text-muted-foreground">Tool</span>
  <MapItemLink
    itemId="shovel"
    itemName="Shovel"
    tooltipHtml={null}
    onSelect={onSelectItem}
  />
</div>
{#if treasure.rewardId && treasure.rewardName}
  <div class="flex justify-between">
    <span class="text-muted-foreground">Reward</span>
    <MapItemLink
      itemId={treasure.rewardId}
      itemName={treasure.rewardName}
      tooltipHtml={itemIconPaths ? treasure.rewardTooltipHtml : null}
      imageAvailable={itemIconPaths?.[treasure.rewardId]}
      onSelect={onSelectItem}
    />
  </div>
{/if}
