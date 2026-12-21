<script lang="ts">
  import { resolve } from "$app/paths";
  import { formatNumber } from "#lib/utils/format.ts";
  import type { VendorSource } from "#lib/types/item-sources.ts";
  import RedactedEntry from "./RedactedEntry.svelte";

  type Offer = Pick<
    VendorSource,
    "price" | "currency_item_id" | "currency_item_name" | "amount"
  >;
  let { offer }: { offer: Offer } = $props();
</script>

<span class="ml-auto whitespace-nowrap text-right tabular-nums text-currency">
  {#if offer.price === 0}
    Free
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
