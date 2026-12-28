<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { cn, type WithElementRef } from "#lib/utils.js";

  let {
    ref = $bindable(null),
    class: className,
    level,
    children,
    ...restProps
  }: WithElementRef<HTMLAttributes<HTMLElement>> & {
    /** The heading level, one below the heading the card sits under. */
    level: 2 | 3 | 4 | 5 | 6;
  } = $props();
</script>

<svelte:element
  this={`h${level}`}
  bind:this={ref}
  data-slot="card-title"
  class={cn("font-semibold leading-none", className)}
  {...restProps}
>
  {@render children?.()}
</svelte:element>
