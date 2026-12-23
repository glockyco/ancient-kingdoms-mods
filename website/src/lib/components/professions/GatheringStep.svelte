<script lang="ts">
  import type { Snippet } from "svelte";
  let { title, children }: { title: string; children: Snippet } = $props();
</script>

<li class="py-4 first:pt-0 last:pb-0">
  <div
    class="flex gap-3 before:grid before:size-7 before:shrink-0 before:place-items-center before:rounded-full before:bg-muted before:text-sm before:font-semibold before:tabular-nums before:content-[counter(list-item)]"
  >
    <div class="min-w-0 flex-1 space-y-1">
      <h3 class="font-semibold leading-7">{title}</h3>
      <div
        class="max-w-prose space-y-2 text-pretty text-sm leading-relaxed text-muted-foreground"
      >
        {@render children()}
      </div>
    </div>
  </div>
</li>
