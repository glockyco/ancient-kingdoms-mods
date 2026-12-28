<script lang="ts">
  import DropChance from "#lib/components/DropChance.svelte";
  import MapItemLink from "./MapItemLink.svelte";
  import type { PopupDropItem } from "#lib/queries/popup.ts";
  let {
    drop,
    itemIconPaths,
    onSelectItem,
  }: {
    drop: PopupDropItem;
    itemIconPaths: Record<string, string | null> | null;
    onSelectItem: (id: string) => void;
  } = $props();
</script>

<div class="flex items-center justify-between gap-2">
  <div class="min-w-0">
    <MapItemLink
      itemId={drop.itemId}
      itemName={drop.itemName}
      tooltipHtml={itemIconPaths ? drop.tooltipHtml : null}
      imageAvailable={itemIconPaths?.[drop.itemId]}
      quality={drop.quality}
      standalone
      onSelect={onSelectItem}
    />
    {#if drop.requiresQuest}
      <p class="text-sm text-muted-foreground">Only during its quest</p>
    {/if}
  </div>
  <span class="shrink-0 text-muted-foreground">
    <DropChance
      chance={drop.dropRate}
      fatecharmChance={drop.fatecharmDropRate}
      fatecharm={drop.fatecharm}
      {onSelectItem}
    />
  </span>
</div>
