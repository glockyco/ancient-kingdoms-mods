<script lang="ts">
  import NpcRoleLabels from "./NpcRoleLabels.svelte";
  import { formatRecommendedLevel } from "#lib/utils/quests.ts";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import MapItemLink from "#lib/components/map/MapItemLink.svelte";
  import MapEntityLink from "#lib/components/map/MapEntityLink.svelte";
  import { buildEntityUrl } from "#lib/map/entity-link.ts";
  import SeasonLabel from "#lib/components/SeasonLabel.svelte";
  import { SEASON_ORDER, type Season } from "#lib/data/seasonal-events.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import { hasNpcRole } from "#lib/utils/tooltip.ts";
  import { type NpcMapEntity } from "#lib/types/map.ts";
  import { loadNpcPopupDetails } from "#lib/queries/popup.ts";
  import DeferredDetails from "./DeferredDetails.svelte";
  import type { Snippet } from "svelte";
  let {
    npc,
    zone,
    onSelectMonster,
    onSelectItem,
    onSelectQuest,
    onSelectZone,
    onHoverMonster,
    onHoverZone,
    compact,
  }: {
    npc: NpcMapEntity;
    zone: Snippet;
    onSelectMonster: (monsterId: string) => void;
    onSelectItem: (itemId: string) => void;
    onSelectQuest: (questId: string) => void;
    onSelectZone: (zoneId: string) => void;
    onHoverMonster?: (monsterId: string | null) => void;
    onHoverZone?: (zoneId: string | null) => void;
    compact?: boolean;
  } = $props();
  const seasons = (Object.keys(SEASON_ORDER) as Season[]).sort(
    (a, b) => SEASON_ORDER[a] - SEASON_ORDER[b],
  );
</script>

<DeferredDetails
  id={npc.id}
  name={npc.name}
  load={(id) => loadNpcPopupDetails(id, npc.isWorldBossReset)}
  itemIds={(details) => details.itemsSold.map((item) => item.itemId)}
>
  {#snippet children(npcDetails, isLoading, itemIconPaths)}
    {#if !compact && npcDetails?.visualAsset}
      {@const npcVisualAsset = npcDetails.visualAsset}
      <div class="flex justify-center pb-2">
        <img
          src={generatedImageAsset(npcVisualAsset.publicPath)}
          alt={`${npc.name} NPC portrait`}
          width={npcVisualAsset.width}
          height={npcVisualAsset.height}
          class="h-auto max-h-28 w-auto max-w-full object-contain [image-rendering:pixelated]"
        />
      </div>
    {/if}
    <NpcRoleLabels bitmask={npc.roleBitmask} class="border-b pb-2" />
    {@render zone()}
    {#if npcDetails?.subZones.length}
      <div class="flex justify-between gap-2">
        <span class="text-muted-foreground">Area</span>
        <span class="text-right">{npcDetails.subZones.join(", ")}</span>
      </div>
    {/if}

    {#if npc.season}
      <!-- Source: server-scripts/Npc.cs:UpdateServer_DEAD — Christmas NPCs remain hidden outside the Winter Festival. -->
      <div
        class="flex items-center gap-1 rounded bg-muted px-2 py-1 text-sm text-muted-foreground"
      >
        <SeasonLabel season={npc.season} /> only
      </div>
    {/if}

    <!-- Teleport destination -->
    {#if npc.hasTeleport && npc.teleportDestName}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Teleports To</span>
        {#if npc.teleportZoneId}
          <MapEntityLink
            href={buildEntityUrl(npc.teleportZoneId, "zone")}
            onSelect={() => onSelectZone(npc.teleportZoneId!)}
            onHoverStart={() => onHoverZone?.(npc.teleportZoneId!)}
            onHoverEnd={() => onHoverZone?.(null)}
          >
            {npc.teleportDestName}
          </MapEntityLink>
        {:else}
          <span>{npc.teleportDestName}</span>
        {/if}
      </div>
      {#if npc.teleportPrice > 0}
        <div class="flex justify-between">
          <span class="text-muted-foreground">Cost</span>
          <span class="text-yellow-500">
            {formatNumber(npc.teleportPrice)} gold
          </span>
        </div>
      {/if}
    {/if}

    <!-- Renewal Sage dungeon -->
    {#if hasNpcRole(npc.roleBitmask, "isRenewalSage") && npc.renewalDungeonName}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Resets</span>
        {#if npc.renewalDungeonZoneId}
          <MapEntityLink
            href={buildEntityUrl(npc.renewalDungeonZoneId, "zone")}
            onSelect={() => onSelectZone(npc.renewalDungeonZoneId!)}
            onHoverStart={() => onHoverZone?.(npc.renewalDungeonZoneId!)}
            onHoverEnd={() => onHoverZone?.(null)}
          >
            {npc.renewalDungeonName}
          </MapEntityLink>
        {:else}
          <span class="text-purple-400">{npc.renewalDungeonName}</span>
        {/if}
      </div>
    {/if}

    <!-- World Bosses (for Renewal Sages with world boss reset) -->
    {#if npcDetails && npcDetails.worldBosses.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">
          World Bosses
        </div>
        <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
          {#each npcDetails.worldBosses as boss (boss.id)}
            <div class="flex justify-between gap-2">
              <MapEntityLink
                href={buildEntityUrl(boss.id, "monster")}
                onSelect={() => onSelectMonster(boss.id)}
                onHoverStart={() => onHoverMonster?.(boss.id)}
                onHoverEnd={() => onHoverMonster?.(null)}
                class="truncate text-cyan-800 dark:text-cyan-400"
              >
                {boss.name}
              </MapEntityLink>
              <span class="shrink-0 text-sm text-muted-foreground">
                Lv {boss.level}
              </span>
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Movement info -->
    {#if npc.isPatrolling && npc.patrolWaypoints?.length}
      <div class="flex items-center gap-2 border-t pt-2">
        <span class="inline-block h-2 w-2 rounded-full bg-yellow-400"></span>
        <span class="text-muted-foreground">
          Patrol route has {npc.patrolWaypoints.length} point{npc
            .patrolWaypoints.length === 1
            ? ""
            : "s"}
        </span>
      </div>
    {:else if npc.moveDistance > 0}
      <div class="flex items-center gap-2 border-t pt-2">
        <span class="inline-block h-2 w-2 rounded-full bg-blue-400"></span>
        <span class="text-muted-foreground">
          Wanders {formatNumber(npc.moveDistance, { decimals: 0 })} yd
        </span>
      </div>
    {/if}

    <!-- Quests (lazy-loaded) -->
    {#if isLoading && npc.questCount > 0}
      <div
        aria-hidden="true"
        class="py-2 text-center text-sm text-muted-foreground"
      >
        Loading...
      </div>
    {:else if npcDetails && npcDetails.quests.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">Quests</div>
        <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
          {#each npcDetails.quests as quest, i (i)}
            <div class="flex justify-between gap-2">
              <MapEntityLink
                href={buildEntityUrl(quest.id, "quest")}
                onSelect={() => onSelectQuest(quest.id)}
                class="truncate"
              >
                {quest.name}
              </MapEntityLink>
              <span class="shrink-0 text-sm text-muted-foreground">
                Lv {formatRecommendedLevel(
                  quest.levelRecommended,
                  quest.veteranLevelRecommended,
                )}
              </span>
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Items sold (lazy-loaded) -->
    {#if isLoading && npc.itemsSoldCount > 0}
      <div
        aria-hidden="true"
        class="py-2 text-center text-sm text-muted-foreground"
      >
        Loading...
      </div>
    {:else if npcDetails && npcDetails.itemsSold.some((item) => item.seasons.length === 0)}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">
          Items for Sale
        </div>
        <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
          {#each npcDetails.itemsSold.filter((item) => item.seasons.length === 0) as item, i (i)}
            <div
              class="flex flex-col gap-0.5 rounded bg-muted/40 px-2 py-1 text-sm"
            >
              <MapItemLink
                itemId={item.itemId}
                itemName={item.itemName}
                tooltipHtml={itemIconPaths ? item.tooltipHtml : null}
                imageAvailable={itemIconPaths?.[item.itemId]}
                quality={item.quality}
                onSelect={onSelectItem}
              />
              <span class="shrink-0 text-muted-foreground">
                {formatNumber(item.price)}
                {#if item.currencyItemId && item.currencyItemName}
                  <MapItemLink
                    itemId={item.currencyItemId}
                    itemName={item.currencyItemName}
                    onSelect={onSelectItem}
                  />
                {:else}g{/if}
              </span>{#if item.access}<span class="text-muted-foreground">
                  {item.access}
                </span>{/if}
            </div>
          {/each}
        </div>
      </div>
    {/if}
    {#if npcDetails && npcDetails.itemsSold.some((item) => item.seasons.length > 0)}
      <!-- Source: server-scripts/NpcTrading.cs:VisibleSaleItemsFor — Repair merchants add the active season's items to their stock. -->
      <div class="border-t pt-2 text-sm">
        <div class="mb-1 font-medium text-muted-foreground">Seasonal Stock</div>
        {#each seasons as season (season)}
          {@const stock = npcDetails.itemsSold.filter((item) =>
            item.seasons.includes(season),
          )}
          {#if stock.length > 0}
            <div class="mt-2">
              <SeasonLabel {season} />
              <div class="mt-1 space-y-1">
                {#each stock as item, i (i)}
                  <div
                    class="flex flex-col gap-0.5 rounded bg-muted/40 px-2 py-1"
                  >
                    <MapItemLink
                      itemId={item.itemId}
                      itemName={item.itemName}
                      tooltipHtml={itemIconPaths ? item.tooltipHtml : null}
                      imageAvailable={itemIconPaths?.[item.itemId]}
                      quality={item.quality}
                      onSelect={onSelectItem}
                    />
                    <span class="shrink-0 text-muted-foreground">
                      {formatNumber(item.price)}
                      {#if item.currencyItemId && item.currencyItemName}
                        <MapItemLink
                          itemId={item.currencyItemId}
                          itemName={item.currencyItemName}
                          onSelect={onSelectItem}
                        />
                      {:else}g{/if}
                    </span>{#if item.access}<span class="text-muted-foreground">
                        {item.access}
                      </span>{/if}
                  </div>
                {/each}
              </div>
            </div>
          {/if}
        {/each}
      </div>
    {/if}
  {/snippet}
</DeferredDetails>
