<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import type { Snippet } from "svelte";
  import CircleAlert from "@lucide/svelte/icons/circle-alert";

  let { risk = false, children }: { risk?: boolean; children: Snippet } =
    $props();
</script>

<div role="note" class="flex min-w-0 items-start gap-2 text-sm leading-6">
  {#if risk}
    <CircleAlert
      class="mt-1 size-4 shrink-0 text-amber-700 dark:text-amber-400"
      aria-hidden="true"
    />
    <span class="sr-only">Caution.</span>
  {:else}
    <TopicIcon
      plain
      topic="details"
      class="mt-1 size-4 text-muted-foreground"
    />
  {/if}
  <div
    class={risk ? "min-w-0 text-foreground" : "min-w-0 text-muted-foreground"}
  >
    {@render children()}
  </div>
</div>
