<script lang="ts">
  import type { Snippet } from "svelte";
  let { ordered = false, children }: { ordered?: boolean; children: Snippet } =
    $props();
</script>

<svelte:element
  this={ordered ? "ol" : "div"}
  class="grid gap-4 text-sm leading-relaxed text-muted-foreground lg:grid-flow-col lg:auto-cols-fr lg:gap-0 lg:divide-x lg:*:px-6 lg:*:first:pl-0 lg:*:last:pr-0"
>
  {@render children()}
</svelte:element>
