<script lang="ts" module>
  // Shared state to ensure only one tooltip is open at a time
  let currentOpenId = $state<string | null>(null);
</script>

<script lang="ts">
  import { QUALITY_NAMES } from "#lib/constants/quality.ts";
  import { getQualityTextColorClass } from "#lib/utils/format.ts";
  import { browser } from "$app/env";
  import { MediaQuery } from "svelte/reactivity";
  import * as HoverCard from "#lib/components/ui/hover-card/index.ts";
  import { buildEntityUrl } from "#lib/map/entity-link.ts";
  import ItemTooltip from "#lib/components/ItemTooltip.svelte";
  import { entityImageUrl } from "#lib/utils/entityImage.ts";

  interface Props {
    itemId: string;
    itemName: string;
    tooltipHtml?: string | null;
    imageAvailable?: string | boolean | null;
    class?: string;
    quality?: number | null;
    standalone?: boolean;
    onSelect: (itemId: string) => void;
  }

  let {
    itemId,
    itemName,
    tooltipHtml = null,
    imageAvailable,
    class: className,
    quality,
    standalone = false,
    onSelect,
  }: Props = $props();

  const instanceId = crypto.randomUUID();

  const isSmallScreen = new MediaQuery("(max-width: 640px)");
  const showTooltip = $derived(
    tooltipHtml && browser && !isSmallScreen.current,
  );
  const tooltipVisualAsset = $derived.by(() => {
    if (tooltipHtml && imageAvailable === undefined) {
      throw new Error(`Missing icon availability for item ${itemId}`);
    }
    return imageAvailable
      ? { public_path: entityImageUrl("item", itemId, "icon").slice(1) }
      : null;
  });

  const tier = $derived(quality == null ? undefined : QUALITY_NAMES[quality]);

  // In loot lists the item name itself carries the game rarity. Keep
  // navigation identifiable even when there is no rarity or hover preview.
  const linkColor = $derived(
    tier && quality != null ? getQualityTextColorClass(quality) : "",
  );
  const isOpen = $derived(currentOpenId === instanceId);

  function handleOpenChange(open: boolean) {
    if (open) {
      currentOpenId = instanceId;
    } else if (currentOpenId === instanceId) {
      currentOpenId = null;
    }
  }

  function handleClick(e: MouseEvent) {
    // Allow modifier-clicks to work naturally (open in new tab)
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) {
      return;
    }
    // Normal click: prevent navigation and use callback
    e.preventDefault();
    onSelect(itemId);
  }

  // Standalone loot rows own their full hit area. Inline mentions keep their baseline.
  const linkLayout = $derived(
    standalone
      ? "block min-w-6 truncate py-1.5 pointer-fine:py-0.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      : "",
  );
  const href = $derived(buildEntityUrl(itemId, "item"));
</script>

<span class="min-w-0 {className}">
  {#if showTooltip}
    <HoverCard.Root
      openDelay={200}
      closeDelay={0}
      open={isOpen}
      onOpenChange={handleOpenChange}
    >
      <HoverCard.Trigger>
        {#snippet child({ props })}
          <!-- LinkPreview supplies a button role. Keep native link semantics and modifier-click. -->
          <a
            {...props}
            role={undefined}
            {href}
            onclick={handleClick}
            aria-describedby={tier ? instanceId : undefined}
            class="{linkLayout} cursor-pointer item-link {linkColor}"
          >
            {itemName}
          </a>
        {/snippet}
      </HoverCard.Trigger>
      <HoverCard.Content
        class="w-80 border-0 p-0 overflow-hidden shadow-lg"
        side="right"
        collisionPadding={16}
      >
        <ItemTooltip {tooltipHtml} visualAsset={tooltipVisualAsset} />
      </HoverCard.Content>
    </HoverCard.Root>
  {:else}
    <a
      {href}
      onclick={handleClick}
      aria-describedby={tier ? instanceId : undefined}
      class="{linkLayout} cursor-pointer item-link {linkColor}"
    >
      {itemName}
    </a>
  {/if}
  {#if tier}
    <span id={instanceId} class="hidden text-sm forced-colors:inline">
      {tier}
    </span>
  {/if}
</span>
