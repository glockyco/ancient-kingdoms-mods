<script lang="ts" module>
  import { SOURCE_TYPE_CONFIG } from "#lib/constants/source-types.ts";
  import type { Season } from "#lib/data/seasonal-events.ts";

  export interface SourceLinkGroup {
    type: keyof typeof SOURCE_TYPE_CONFIG;
    sources: { id: string; name: string; seasons?: readonly Season[] }[];
  }
</script>

<script lang="ts">
  import CharacterLink from "./CharacterLink.svelte";
  import SeasonLabel from "./SeasonLabel.svelte";
  import { formatNumber } from "#lib/utils/format.ts";
  interface Props {
    groups: SourceLinkGroup[];
    portraits?: Record<"npc" | "monster", Record<string, string | null>>;
    /**
     * Sources shown per type before the rest collapse into "+N more". Tune it
     * per surface: a wide table carries more names than a narrow one.
     */
    limit?: number;
    /** Item page that the "+N more" link opens. */
    itemId: string;
    /** Rendered when the item has no known source. */
    emptyLabel?: string;
  }

  let {
    groups,
    portraits,
    limit = 3,
    itemId,
    emptyLabel = "Unknown",
  }: Props = $props();
</script>

{#if groups.length > 0}
  <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
    {#each groups as group (group.type)}
      {@const config = SOURCE_TYPE_CONFIG[group.type]}
      {@const shown = group.sources.slice(0, limit)}
      {@const hidden = group.sources.length - shown.length}
      {@const domain =
        group.type === "vendor"
          ? "npc"
          : group.type === "drop"
            ? "monster"
            : null}
      <span class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {#if !portraits || !domain}
          <config.icon
            class="h-4 w-4 shrink-0 {config.color}"
            aria-hidden="true"
          />
        {/if}
        {#each shown as source (`${source.id}:${source.seasons?.join(",") ?? ""}`)}
          {#if group.type === "seasonal" && source.seasons?.length}
            {#each source.seasons as season (season)}
              <SeasonLabel {season} variant="inline" />
            {/each}
          {:else}
            {#if portraits && domain}<CharacterLink
                {domain}
                id={source.id}
                name={source.name}
                portraits={portraits[domain]}
              />{:else}
              <a href="{config.linkPrefix}{source.id}" class="reference-link">
                {source.name}
              </a>{/if}
            {#each source.seasons ?? [] as season (season)}
              <SeasonLabel {season} variant="inline" />
            {/each}
          {/if}
        {/each}
        {#if hidden > 0}
          <a
            href="/items/{itemId}"
            class="whitespace-nowrap text-sm text-muted-foreground hover:underline"
          >
            +{formatNumber(hidden)} more
          </a>
        {/if}
      </span>
    {/each}
  </div>
{:else}
  <span class="text-muted-foreground">{emptyLabel}</span>
{/if}
