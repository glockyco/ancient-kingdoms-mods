<script lang="ts">
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import RetryDetails from "./RetryDetails.svelte";
  import PopupCard, { type PopupMode } from "./PopupCard.svelte";
  import MapEntityLink from "./MapEntityLink.svelte";
  import { buildEntityUrl } from "#lib/map/entity-link.ts";
  import type { ParentZoneBoundary } from "#lib/types/map.ts";
  import {
    loadZonePopupDetails,
    type ZonePopupDetails,
  } from "#lib/queries/popup.ts";
  import { boundsFromPolygon, type Bounds } from "#lib/map/flyto.ts";

  interface Props {
    zone: ParentZoneBoundary;
    onClose: () => void;
    onFocusClick?: (bounds: Bounds) => void;
    onSelectMonster: (monsterId: string) => void;
    onSelectAltar: (altarId: string) => void;
    onSelectNpc: (npcId: string) => void;
    onHoverMonster?: (monsterId: string | null) => void;
    onHoverAltar?: (altarId: string | null) => void;
    onHoverNpc?: (npcId: string | null) => void;
    mode?: PopupMode;
  }

  let {
    zone,
    onClose,
    onFocusClick,
    onSelectMonster,
    onSelectAltar,
    onSelectNpc,
    onHoverMonster,
    onHoverAltar,
    onHoverNpc,
    mode = "card",
  }: Props = $props();

  function handleFocus() {
    if (!onFocusClick || !zone.polygon) return;
    const bounds = boundsFromPolygon(zone.polygon);
    onFocusClick(bounds);
  }

  // Lazy-loaded details state
  let details = $state<ZonePopupDetails | null>(null);
  let attempt = $state(0);
  let failed = $state(false);

  $effect(() => {
    void attempt;
    let cancelled = false;
    details = null;
    failed = false;

    loadZonePopupDetails(zone.zoneId).then(
      (result) => {
        if (!cancelled) details = result;
      },
      () => {
        if (!cancelled) failed = true;
      },
    );
    return () => {
      cancelled = true;
    };
  });

  // Format level range
  function formatLevelRange(
    min: number | null,
    max: number | null,
  ): string | null {
    if (min === null && max === null) return null;
    if (min === max) return `${min}`;
    return formatRange(min ?? "?", max ?? "?");
  }

  let levelRange = $derived(formatLevelRange(zone.levelMin, zone.levelMax));
</script>

<PopupCard
  title={zone.name}
  subtitle={zone.isDungeon ? "Dungeon" : undefined}
  detailsUrl="/zones/{zone.zoneId}"
  {onClose}
  onFocusClick={zone.polygon ? handleFocus : undefined}
  {mode}
>
  <!-- Level Range -->
  {#if levelRange}
    <div class="flex justify-between">
      <span class="text-muted-foreground">Level</span>
      <span>{levelRange}</span>
    </div>
  {/if}

  {#if failed}
    <RetryDetails
      message="The zone details couldn't load."
      retry={() => attempt++}
    />
  {:else if !details}
    <div role="status" class="text-muted-foreground py-2 text-center text-sm">
      Loading zone details…
    </div>
  {:else}
    <!-- Bosses -->
    {#if details.bosses.length > 0}
      <div class="border-t pt-2">
        <div class="text-muted-foreground mb-1 text-sm font-medium">Bosses</div>
        <ul class="space-y-0.5">
          {#each details.bosses as boss (boss.id)}
            <li class="flex items-center justify-between gap-2">
              <MapEntityLink
                href={buildEntityUrl(boss.id, "monster")}
                onSelect={() => onSelectMonster(boss.id)}
                onHoverStart={() => onHoverMonster?.(boss.id)}
                onHoverEnd={() => onHoverMonster?.(null)}
                class="truncate text-cyan-800 dark:text-cyan-400"
              >
                {boss.name}
              </MapEntityLink>
              <span class="text-muted-foreground shrink-0 text-sm">
                Lv {boss.level}
              </span>
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    <!-- Elites -->
    {#if details.elites.length > 0}
      <div class="border-t pt-2">
        <div class="text-muted-foreground mb-1 text-sm font-medium">Elites</div>
        <ul class="space-y-0.5">
          {#each details.elites as elite (elite.id)}
            <li class="flex items-center justify-between gap-2">
              <MapEntityLink
                href={buildEntityUrl(elite.id, "monster")}
                onSelect={() => onSelectMonster(elite.id)}
                onHoverStart={() => onHoverMonster?.(elite.id)}
                onHoverEnd={() => onHoverMonster?.(null)}
                class="truncate text-purple-800 dark:text-purple-400"
              >
                {elite.name}
              </MapEntityLink>
              <span class="text-muted-foreground shrink-0 text-sm">
                Lv {elite.level}
              </span>
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    <!-- Altars -->
    {#if details.altars.length > 0}
      <div class="border-t pt-2">
        <div class="text-muted-foreground mb-1 text-sm font-medium">Altars</div>
        <ul class="space-y-0.5">
          {#each details.altars as altar (altar.id)}
            <li>
              <MapEntityLink
                href={buildEntityUrl(altar.id, "altar")}
                onSelect={() => onSelectAltar(altar.id)}
                onHoverStart={() => onHoverAltar?.(altar.id)}
                onHoverEnd={() => onHoverAltar?.(null)}
                class="text-orange-800 dark:text-orange-400"
              >
                {altar.name}
              </MapEntityLink>
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    <!-- Renewal Sage -->
    {#if details.renewalSage}
      {@const sage = details.renewalSage}
      <div class="border-t pt-2">
        <div class="text-muted-foreground mb-1 text-sm font-medium">
          Renewal Sage
        </div>
        <div class="flex items-center justify-between gap-2">
          <MapEntityLink
            href={buildEntityUrl(sage.id, "npc")}
            onSelect={() => onSelectNpc(sage.id)}
            onHoverStart={() => onHoverNpc?.(sage.id)}
            onHoverEnd={() => onHoverNpc?.(null)}
            class="truncate"
          >
            {sage.name}
          </MapEntityLink>
          <span class="text-muted-foreground shrink-0 text-sm">
            in {sage.zoneName}
          </span>
        </div>
        {#if sage.goldCost > 0}
          <div class="text-muted-foreground text-sm">
            Base fee: {formatNumber(sage.goldCost)} gold before your Charisma discount
            (up to 25%)
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</PopupCard>
