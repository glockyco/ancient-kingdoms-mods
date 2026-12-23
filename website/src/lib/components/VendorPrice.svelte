<script lang="ts">
  import type { ItemLinkData } from "#lib/server/entity-image-paths.ts";
  import ItemLink from "./ItemLink.svelte";
  import { resolve } from "$app/paths";
  import { formatNumber } from "#lib/utils/format.ts";
  import type { VendorSource } from "#lib/types/item-sources.ts";
  import RedactedEntry from "./RedactedEntry.svelte";

  type Offer = Pick<
    VendorSource,
    "price" | "currency_item_id" | "currency_item_name" | "amount"
  >;
  let { offer, currency }: { offer: Offer; currency?: ItemLinkData } = $props();
</script>

<span class="ml-auto whitespace-nowrap text-right tabular-nums text-currency">
  {#if offer.price === 0}
    Free
  {:else if offer.currency_item_id && offer.currency_item_name && currency}
    <span
      class="inline-flex max-w-full items-center gap-1.5 align-middle text-foreground"
    >
      <span class="shrink-0">{formatNumber(offer.price)} ×</span>
      <ItemLink
        itemId={offer.currency_item_id}
        itemName={offer.currency_item_name}
        quality={currency.quality}
        tooltipHtml={currency.tooltipHtml}
        imageAvailable={currency.imagePath}
        variant="reference"
        size={22}
      />
    </span>
  {:else if offer.currency_item_id}
    {formatNumber(offer.price)}
    <a
      href={resolve("/items/[id]", { id: offer.currency_item_id })}
      class="reference-link"
    >
      {offer.currency_item_name}
    </a>
  {:else if offer.currency_item_name}
    {formatNumber(offer.price)}
    <RedactedEntry kind="item" />
  {:else}
    {formatNumber(offer.price)}g
  {/if}
  {#if offer.amount && offer.amount > 1}
    <span class="text-muted-foreground">for {formatNumber(offer.amount)}</span>
  {/if}
</span>
