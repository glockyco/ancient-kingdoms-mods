<script lang="ts">
  import ImageIcon from "@lucide/svelte/icons/image";
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import type { Topic } from "#lib/icons/topics.ts";

  interface Props {
    src: string | null;
    alt: string;
    /** The topic whose symbol stands in for a missing picture. */
    fallback?: Topic;
    size?: number;
    width?: number;
    height?: number;
    class?: string;
    bordered?: boolean;
    /** Replaces the neutral frame color, for example with an item quality. */
    borderClass?: string;
  }

  let {
    src,
    alt,
    fallback,
    size = 28,
    width = size,
    height = size,
    class: className = "",
    bordered = true,
    borderClass = "border-border/60",
  }: Props = $props();

  let imageFailed = $state(false);
  const showImage = $derived(Boolean(src) && !imageFailed);
  const iconClass = $derived(`h-full w-full ${className}`);

  function handleImageError() {
    imageFailed = true;
  }

  $effect(() => {
    if (src) imageFailed = false;
  });
</script>

<span
  class="inline-flex shrink-0 items-center justify-center overflow-hidden {bordered
    ? `rounded-md border ${borderClass} bg-muted/30`
    : ''} {className}"
  style:width={`${width}px`}
  style:height={`${height}px`}
  aria-hidden={alt.length === 0 ? "true" : undefined}
>
  {#if showImage && src}
    <img
      {src}
      {alt}
      {width}
      {height}
      loading="lazy"
      decoding="async"
      class="h-full w-full object-contain [image-rendering:pixelated]"
      onerror={handleImageError}
    />
  {:else}
    {#if fallback}
      <TopicIcon topic={fallback} class={iconClass} />
    {:else}
      <ImageIcon class={iconClass} />
    {/if}
    {#if alt.length > 0}<span class="sr-only">{alt}</span>{/if}
  {/if}
</span>
