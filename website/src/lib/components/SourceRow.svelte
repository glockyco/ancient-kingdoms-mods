<script lang="ts">
  import type { ComponentProps, Snippet } from "svelte";
  import MapLink from "./MapLink.svelte";

  let {
    label,
    target,
    source,
    children,
  }: {
    label: string;
    target: Pick<
      ComponentProps<typeof MapLink>,
      "entityId" | "entityType" | "name"
    > | null;
    source: Snippet;
    children: Snippet;
  } = $props();
</script>

<div
  class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0 @xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]"
>
  <div class="space-y-1">
    <h3 class="font-medium text-muted-foreground">{label}</h3>
    {@render source()}
  </div>
  <div
    class="col-span-full row-start-2 space-y-1 tabular-nums @xl:col-span-1 @xl:col-start-2 @xl:row-start-1"
  >
    {@render children()}
  </div>
  {#if target}
    <div class="col-start-2 row-start-1 @xl:col-start-3 [&>a]:min-h-10">
      <MapLink {...target} compact />
    </div>
  {/if}
</div>
