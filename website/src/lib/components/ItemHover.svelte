<!-- @component
  Opens an item's tooltip while the pointer or the focus is on the link inside.
  Spread the given props on that link.
-->
<script lang="ts" module>
  // Shared state to ensure only one tooltip is open at a time
  let currentOpenId = $state<string | null>(null);
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import { browser } from "$app/env";
  import { MediaQuery } from "svelte/reactivity";
  import * as HoverCard from "#lib/components/ui/hover-card/index.ts";
  import ItemTooltip from "#lib/components/ItemTooltip.svelte";
  import { entityImageUrl } from "#lib/utils/entityImage.ts";
  import { loadItemTooltip } from "#lib/utils/item-tooltip-client.ts";

  interface Props {
    itemId: string;
    tooltipHtml?: string | null;
    /** Fetch the tooltip when the link is first hovered, for lists that ship without it. */
    lazyTooltip?: boolean;
    imageAvailable?: string | boolean | null;
    imageWidth?: number | null;
    imageHeight?: number | null;
    children: Snippet<[Record<string, unknown>]>;
  }

  let {
    itemId,
    tooltipHtml = null,
    lazyTooltip = false,
    imageAvailable,
    imageWidth,
    imageHeight,
    children,
  }: Props = $props();

  const instanceId = crypto.randomUUID();
  const isSmallScreen = new MediaQuery("(max-width: 640px)");
  let loadedHtml = $state<{ id: string; html: string | null } | null>(null);
  const html = $derived(
    tooltipHtml ?? (loadedHtml?.id === itemId ? loadedHtml.html : null),
  );
  const showTooltip = $derived(
    (tooltipHtml || lazyTooltip) && browser && !isSmallScreen.current,
  );
  const tooltipVisualAsset = $derived.by(() => {
    if (html && imageAvailable === undefined) {
      throw new Error(`Missing icon availability for item ${itemId}`);
    }
    return imageAvailable
      ? {
          public_path: entityImageUrl("item", itemId, "icon").slice(1),
          width: imageWidth ?? undefined,
          height: imageHeight ?? undefined,
        }
      : null;
  });
  const isOpen = $derived(currentOpenId === instanceId);

  async function fetchTooltip(id: string) {
    try {
      loadedHtml = { id, html: await loadItemTooltip(id) };
    } catch {
      // The link still works without its tooltip, and the next hover retries.
    }
  }

  function handleOpenChange(open: boolean) {
    if (open) {
      currentOpenId = instanceId;
      if (lazyTooltip && !html) void fetchTooltip(itemId);
    } else if (currentOpenId === instanceId) {
      currentOpenId = null;
    }
  }
</script>

{#if showTooltip}
  <HoverCard.Root
    openDelay={200}
    closeDelay={0}
    open={isOpen}
    onOpenChange={handleOpenChange}
  >
    <HoverCard.Trigger>
      {#snippet child({ props })}
        {@render children({ ...props, role: undefined })}
      {/snippet}
    </HoverCard.Trigger>{#if html}<HoverCard.Content
        class="w-80 border-0 p-0 overflow-hidden shadow-lg"
        side="right"
        collisionPadding={16}
      >
        <ItemTooltip tooltipHtml={html} visualAsset={tooltipVisualAsset} />
      </HoverCard.Content>{/if}
  </HoverCard.Root>
{:else}
  {@render children({})}
{/if}
