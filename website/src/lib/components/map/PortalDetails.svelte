<script lang="ts">
  import type { PortalMapEntity } from "#lib/types/map.ts";
  import MapEntityLink from "#lib/components/map/MapEntityLink.svelte";
  import { buildEntityUrl } from "#lib/map/url-state.ts";
  import MapItemLink from "#lib/components/map/MapItemLink.svelte";
  import RedactedEntry from "#lib/components/RedactedEntry.svelte";
  let {
    portal,
    onSelectZone,
    onHoverZone,
    onSelectMonster,
    onHoverMonster,
    onSelectItem,
  }: {
    portal: PortalMapEntity;
    onSelectZone: (zoneId: string) => void;
    onHoverZone?: (zoneId: string | null) => void;
    onSelectMonster: (monsterId: string) => void;
    onHoverMonster?: (monsterId: string | null) => void;
    onSelectItem: (itemId: string) => void;
  } = $props();
</script>

{#if portal.isClosed}
  <span class="rounded bg-red-500/20 px-1.5 py-0.5 text-red-400"> Closed </span>
{:else}
  {#if portal.destinationZoneName}
    <div class="flex justify-between">
      <span class="text-muted-foreground">Destination</span>
      {#if portal.destinationZoneId}
        <MapEntityLink
          href={buildEntityUrl(portal.destinationZoneId, "zone")}
          onSelect={() => onSelectZone(portal.destinationZoneId!)}
          onHoverStart={() => onHoverZone?.(portal.destinationZoneId!)}
          onHoverEnd={() => onHoverZone?.(null)}
          class="text-blue-400"
        >
          {portal.destinationZoneName}
        </MapEntityLink>
      {:else}
        <span>{portal.destinationZoneName}</span>
      {/if}
    </div>
  {/if}

  <!-- Requirements section -->
  {@const hasRequirements =
    portal.requiredLevel > 0 ||
    portal.requiredItemLevel > 0 ||
    portal.requiredItemName ||
    portal.requiredItemRedacted ||
    portal.needMonsterDeadName}
  {#if hasRequirements}
    <div class="border-t pt-2">
      <div class="mb-1 text-sm font-medium text-muted-foreground">
        Requirements
      </div>
      <div class="space-y-1">
        {#if portal.requiredLevel > 0}
          <div class="flex justify-between">
            <span class="text-muted-foreground">Level</span>
            <span>{portal.requiredLevel}+</span>
          </div>
        {/if}
        {#if portal.requiredItemLevel > 0}
          <div class="flex justify-between">
            <span class="text-muted-foreground">Item Level</span>
            <span>{portal.requiredItemLevel}+</span>
          </div>
        {/if}
        {#if portal.requiredItemName || portal.requiredItemRedacted}
          <div class="flex justify-between gap-4">
            <span class="text-muted-foreground">Key</span>
            <div class="text-right">
              {#if portal.requiredItemRedacted}
                <RedactedEntry kind="item" slot={false} />
              {:else if portal.requiredItemId}
                <MapItemLink
                  itemId={portal.requiredItemId}
                  itemName={portal.requiredItemName!}
                  tooltipHtml={null}
                  onSelect={onSelectItem}
                />
              {:else}
                <span>{portal.requiredItemName}</span>
              {/if}
              <!-- Source: server-scripts/Portal.cs:68 — each player needs their own key only when requiresEveryoneKey is set; otherwise any online party member's key admits the player. -->
              <a
                href="/mechanics/world#portals"
                class="block text-muted-foreground hover:underline"
              >
                {portal.requiresEveryoneKey
                  ? "Each player needs their own"
                  : "Any online party member's works"}
              </a>
            </div>
          </div>
        {/if}
        {#if portal.needMonsterDeadName}
          <div class="rounded bg-red-500/20 px-2 py-1 text-red-300">
            <span class="text-red-400">Kill</span>
            {#if portal.needMonsterDeadId}
              <button
                type="button"
                class="cursor-pointer text-red-200 underline hover:opacity-80"
                onclick={() => onSelectMonster(portal.needMonsterDeadId!)}
                onmouseenter={() => onHoverMonster?.(portal.needMonsterDeadId!)}
                onmouseleave={() => onHoverMonster?.(null)}
              >
                {portal.needMonsterDeadName}
              </button>
            {:else}
              <span class="text-red-200">{portal.needMonsterDeadName}</span>
            {/if}
            <span class="text-red-400">to unlock</span>
          </div>
        {/if}
      </div>
    </div>
  {/if}
{/if}
