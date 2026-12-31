<script module lang="ts">
  // Pages link to the map instead of embedding it, because an embedded map would
  // load the database, sql.js and deck.gl on every page. Use a picture cut from
  // the tiles at build time where a page needs to show a place.
  import type { MapLinkType } from "#lib/map/entity-link.ts";

  /** Where a compact link goes, and the name that tells it apart from its siblings. */
  export interface MapTarget {
    entityId: string;
    entityType: MapLinkType;
    /** What the map shows, which assistive technology reads in place of "Map". */
    name: string;
  }
</script>

<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import { buildEntityUrl } from "#lib/map/entity-link.ts";
  type Props =
    | (MapTarget & { compact: true; label?: string })
    | (Omit<MapTarget, "name"> & {
        compact?: false;
        name?: never;
        label?: never;
      });

  let {
    entityId,
    entityType,
    compact = false,
    name,
    label = "Map",
  }: Props = $props();

  const mapUrl = $derived(buildEntityUrl(entityId, entityType));
</script>

{#if compact}
  <a
    href={mapUrl}
    class="inline-flex items-center gap-1 rounded-md border bg-muted/50 px-2 py-0.5 text-sm transition-colors hover:bg-muted"
    aria-label={`Show ${name} on the map`}
    title="View on map"
  >
    <TopicIcon topic="place" class="h-3.5 w-3.5" />
    {label}
  </a>
{:else}
  <a
    href={mapUrl}
    class="inline-flex items-center gap-1.5 rounded-md border bg-muted/50 px-3 py-1.5 text-sm transition-colors hover:bg-muted"
  >
    <TopicIcon topic="place" class="h-3.5 w-3.5" />
    View on Map
  </a>
{/if}
