<script lang="ts">
  import type { Component } from "svelte";
  import { cn } from "#lib/utils.js";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import ItemHover from "#lib/components/ItemHover.svelte";

  interface Props {
    itemId: string;
    itemName: string;
    tooltipHtml?: string | null;
    /** Fetch the tooltip when the link is first hovered, for lists that ship without it. */
    lazyTooltip?: boolean;
    class?: string;
    colorClass?: string;
    maxWidth?: string;
    imageAvailable?: string | boolean | null;
    imageWidth?: number | null;
    imageHeight?: number | null;
    /** Text is baseline-safe; reference renders an atomic icon-and-label unit. */
    variant?: "text" | "reference";
    imageKind?: string;
    fallback?: Component<{ class?: string }>;
    /** Item quality; frames the icon in that quality's color. */
    quality?: number | null;
    /** Icon edge in pixels for the reference variant. */
    size?: number;
    /** Reference variant only: show the icon and keep the name for screen readers. */
    iconOnly?: boolean;
  }

  let {
    itemId,
    itemName,
    tooltipHtml = null,
    lazyTooltip = false,
    class: className,
    colorClass,
    maxWidth,
    imageAvailable,
    imageWidth,
    imageHeight,
    variant = "text",
    imageKind = "icon",
    fallback,
    quality = null,
    size = 28,
    iconOnly = false,
  }: Props = $props();

  const displayMode = $derived(maxWidth ? "block" : "inline-block");
</script>

<span
  class={cn(
    "min-w-0",
    maxWidth && "inline-block overflow-hidden whitespace-nowrap",
  )}
  style={maxWidth ? `max-width: ${maxWidth}` : undefined}
>
  <ItemHover
    {itemId}
    {tooltipHtml}
    {lazyTooltip}
    {imageAvailable}
    {imageWidth}
    {imageHeight}
  >
    {#snippet children(props)}
      <EntityLink
        {...props}
        href="/items/{itemId}"
        name={itemName}
        domain="item"
        entityId={itemId}
        {imageKind}
        {imageAvailable}
        {imageWidth}
        {imageHeight}
        {fallback}
        {quality}
        {variant}
        {size}
        colorClass={colorClass ?? ""}
        class={cn(
          variant === "reference" ? "inline-flex" : displayMode,
          "max-w-full item-link",
          className,
        )}
        nameClass={cn(maxWidth && "block truncate", iconOnly && "sr-only")}
      />
    {/snippet}
  </ItemHover>
</span>
