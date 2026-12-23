<script lang="ts">
  import type { Snippet } from "svelte";
  let { title, children }: { title: string; children: Snippet } = $props();
</script>

<li class="min-w-0">
  <div
    class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 before:grid before:size-7 before:shrink-0 before:place-items-center before:rounded-full before:bg-muted before:text-foreground before:text-sm before:font-semibold before:tabular-nums before:content-[counter(list-item)]"
  >
    <h3 class="text-base font-semibold leading-7 text-foreground">{title}</h3>
    <div class="col-start-2 min-w-0 space-y-3 text-pretty lg:col-span-full">
      {@render children()}
    </div>
  </div>
</li>
