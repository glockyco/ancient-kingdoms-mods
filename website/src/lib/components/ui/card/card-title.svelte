<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import type { Topic } from "#lib/icons/topics.ts";
  import { cn, type WithElementRef } from "#lib/utils.js";

  let {
    ref = $bindable(null),
    class: className,
    level,
    topic,
    children,
    ...restProps
  }: WithElementRef<HTMLAttributes<HTMLElement>> & {
    /** The heading level, one below the heading the card sits under. */
    level: 2 | 3 | 4 | 5 | 6;
    /** Set when the card is a section of its page. */
    topic?: Topic;
  } = $props();
</script>

<svelte:element
  this={`h${level}`}
  bind:this={ref}
  data-slot="card-title"
  class={cn(
    "font-semibold leading-none",
    topic && "flex items-center gap-2.5 text-xl leading-tight",
    className,
  )}
  {...restProps}
>
  {#if topic}
    <TopicIcon {topic} class="size-5.5" />
    <span class="min-w-0">{@render children?.()}</span>
  {:else}
    {@render children?.()}
  {/if}
</svelte:element>
