<script lang="ts">
  import MapPin from "@lucide/svelte/icons/map-pin";
  import { buildEntityUrl, type MapLinkType } from "#lib/map/entity-link.ts";
  interface Props {
    entityId: string;
    entityType: MapLinkType;
    compact?: boolean;
    /** What the map shows, so a list of compact links reads apart to assistive technology. */
    name?: string;
    label?: string;
  }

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
    aria-label={name ? `Show ${name} on the map` : undefined}
    title="View on map"
  >
    <MapPin class="h-3.5 w-3.5" />
    {label}
  </a>
{:else}
  <a
    href={mapUrl}
    class="inline-flex items-center gap-1.5 rounded-md border bg-muted/50 px-3 py-1.5 text-sm transition-colors hover:bg-muted"
  >
    <MapPin class="h-3.5 w-3.5" />
    View on Map
  </a>
{/if}
