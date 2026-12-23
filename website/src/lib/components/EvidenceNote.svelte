<script lang="ts">
  import type { Snippet } from "svelte";
  import Info from "@lucide/svelte/icons/info";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";

  let { risk = false, children }: { risk?: boolean; children: Snippet } =
    $props();
</script>

<div role="note" class="flex min-w-0 items-start gap-2 text-sm leading-6">
  {#if risk}
    <TriangleAlert
      class="mt-1 size-4 shrink-0 text-amber-700 dark:text-amber-400"
      aria-hidden="true"
    />
    <span class="sr-only">Caution.</span>
  {:else}
    <Info
      class="mt-1 size-4 shrink-0 text-muted-foreground"
      aria-hidden="true"
    />
  {/if}
  <div
    class={risk ? "min-w-0 text-foreground" : "min-w-0 text-muted-foreground"}
  >
    {@render children()}
  </div>
</div>
