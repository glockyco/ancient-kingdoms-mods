<script module lang="ts">
  export const mapColumn = {
    id: "map",
    header: "Map",
    size: 96,
    enableSorting: false,
    enableHiding: false,
  } as const;
</script>

<script lang="ts">
  import MapLink from "#lib/components/MapLink.svelte";
  type Destination = { id: string; name?: string } & (
    | { hasMap: boolean }
    | { position_x: number | null; position_y: number | null }
  );
  let {
    entityType,
    row,
    name,
  }: {
    entityType:
      "monster" | "npc" | "quest" | "altar" | "resource" | "chest" | "trap";
    row: Destination;
    name?: string;
  } = $props();
  const available = $derived(
    "hasMap" in row
      ? row.hasMap
      : row.position_x != null && row.position_y != null,
  );
</script>

{#if available}
  <MapLink compact entityId={row.id} {entityType} name={name ?? row.name} />
{:else}
  <span class="text-muted-foreground">
    <span aria-hidden="true">—</span><span class="sr-only">
      No mapped location
    </span>
  </span>
{/if}
