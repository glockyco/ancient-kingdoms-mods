<!-- @component
  The title of a page about one thing. The map link and the badges follow the title, and
  facts that fit on one line stand below it.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import type { MapLinkType } from "#lib/map/entity-link.ts";

  interface Props {
    title: string;
    /** Tells the thing apart from others of the same name, shown in parentheses. */
    context?: string | null;
    /** Shown before the title. */
    picture?: Snippet;
    map?: { type: MapLinkType; id: string } | null;
    badges?: Snippet;
    facts?: Snippet;
  }

  let { title, context, picture, map, badges, facts }: Props = $props();
</script>

<header class="space-y-2">
  <div class="flex flex-wrap items-center gap-3">
    {@render picture?.()}
    <h1 class="min-w-0 text-3xl font-bold text-balance">
      {title}{#if context}
        <span class="text-xl font-medium text-muted-foreground">
          {` (${context})`}
        </span>{/if}
    </h1>
    {#if map}<MapLink entityId={map.id} entityType={map.type} />{/if}
    {@render badges?.()}
  </div>
  {#if facts}
    <div
      class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground empty:hidden"
    >
      {@render facts()}
    </div>
  {/if}
</header>
