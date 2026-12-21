<script lang="ts">
  import type { Snippet } from "svelte";
  import { cn } from "#lib/utils.js";

  let {
    label,
    class: className,
    children,
  }: {
    label: string;
    class?: string;
    children: Snippet;
  } = $props();

  // Prerender a keyboard entry point. Once measured, skip regions that fit.
  let overflowing = $state(true);
  function measure(node: HTMLElement) {
    const observer = new ResizeObserver(() => {
      overflowing =
        node.scrollWidth > node.clientWidth ||
        node.scrollHeight > node.clientHeight;
    });
    observer.observe(node);
    // Intrinsic table and chart widths can change without resizing the page.
    for (const child of node.children) observer.observe(child);
    return { destroy: () => observer.disconnect() };
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  use:measure
  role="group"
  aria-label={label}
  tabindex={overflowing ? 0 : undefined}
  class={cn(
    "min-w-0 max-w-full overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-visible",
    className,
  )}
>
  {@render children()}
</div>
