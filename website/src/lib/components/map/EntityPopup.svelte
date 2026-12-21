<script lang="ts">
  import PortalDetails from "./PortalDetails.svelte";
  import TrapDetails from "./TrapDetails.svelte";
  import RetryDetails from "./RetryDetails.svelte";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import PopupCard from "#lib/components/map/PopupCard.svelte";
  import LootRow from "./LootRow.svelte";
  import GatheringDetails from "./GatheringDetails.svelte";
  import ChestDetails from "./ChestDetails.svelte";
  import MapItemLink from "#lib/components/map/MapItemLink.svelte";
  import MapEntityLink from "#lib/components/map/MapEntityLink.svelte";
  import { buildEntityUrl } from "#lib/map/url-state.ts";
  import SeasonLabel from "#lib/components/SeasonLabel.svelte";
  import { formatAltarRewardTier } from "#lib/calculation/altar.ts";
  import {
    formatDuration,
    formatPercent,
    formatSpawnTimeWindow,
    formatNumber,
  } from "#lib/utils/format.ts";
  import { statName, formatStat } from "#lib/stats.ts";
  import { scheduleDeferredTask } from "#lib/utils/defer.ts";
  import {
    type AnyMapEntity,
    type MonsterMapEntity,
    type TreasureMapEntity,
    type GatheringMapEntity,
    type CraftingMapEntity,
    type HouseMapEntity,
    type ShrineMapEntity,
  } from "#lib/types/map.ts";
  import {
    loadMonsterPopupDetails,
    loadMapItemIconPaths,
    loadAltarPopupDetails,
    loadAltarBasicInfo,
    type MonsterPopupDetails,
    type AltarPopupDetails,
  } from "#lib/queries/popup.ts";
  import { TRAP_TYPE_LABELS } from "#lib/constants/traps.ts";
  import {
    markerRegistry,
    resolveMarker,
    trapDisplayName,
  } from "#lib/map/marker-registry.ts";
  import { virtueHref } from "#lib/virtues/display.ts";
  import NpcDetails from "./NpcDetails.svelte";
  import AltarDetails from "./AltarDetails.svelte";
  import { altarItemIds } from "./altar-items.ts";
  interface Props {
    entity: AnyMapEntity;
    onClose: () => void;
    onFocusClick?: () => void;
    onSelectMonster: (monsterId: string) => void;
    onSelectNpc: (npcId: string) => void;
    onSelectAltar: (altarId: string) => void;
    onSelectItem: (itemId: string) => void;
    onSelectQuest: (questId: string) => void;
    onSelectZone: (zoneId: string) => void;
    onHoverMonster?: (monsterId: string | null) => void;
    onHoverNpc?: (npcId: string | null) => void;
    onHoverAltar?: (altarId: string | null) => void;
    onHoverZone?: (zoneId: string | null) => void;
    compact?: boolean;
    mode?: "card" | "drawer";
  }

  let {
    entity,
    onClose,
    onFocusClick,
    onSelectMonster,
    onSelectNpc,
    onSelectAltar,
    onSelectItem,
    onSelectQuest,
    onSelectZone,
    onHoverMonster,
    onHoverNpc,
    onHoverAltar,
    onHoverZone,
    compact = false,
    mode = "card",
  }: Props = $props();
  let attempt = $state(0);
  // Lazy-loaded details state
  let monsterDetails = $state<MonsterPopupDetails | null>(null);
  let monsterAltarDetails = $state<
    Array<{
      id: string;
      name: string;
      zoneId: string;
      zoneName: string;
      details: AltarPopupDetails;
    }>
  >([]);
  let itemIconPaths = $state<Record<string, string | null> | null>(null);
  let isLoading = $state(false);
  let failed = $state(false);

  // Load details after the selection shell has had a chance to paint.
  $effect(() => {
    void attempt;
    const currentEntity = entity;
    let cancelled = false;

    failed = false;
    monsterDetails = null;
    monsterAltarDetails = [];
    itemIconPaths = null;
    isLoading = false;
    if (!isMonster(currentEntity) && currentEntity.type !== "treasure") return;
    isLoading = true;

    async function loadDetails() {
      try {
        if (isMonster(currentEntity)) {
          const isBossOrElite = currentEntity.isBoss || currentEntity.isElite;
          const details = await loadMonsterPopupDetails(
            currentEntity.monsterId,
            currentEntity.level,
            currentEntity.id,
            isBossOrElite,
            currentEntity.isWorldBoss,
          );
          if (cancelled) return;
          monsterDetails = details;

          // Load altar info if monster spawns in altars
          if (currentEntity.altarIds && currentEntity.altarIds.length > 0) {
            const altarPromises = currentEntity.altarIds.map(
              async (altarId) => {
                const [info, details] = await Promise.all([
                  loadAltarBasicInfo(altarId),
                  loadAltarPopupDetails(altarId),
                ]);
                if (info) {
                  return {
                    id: info.id,
                    name: info.name,
                    zoneId: info.zoneId,
                    zoneName: info.zoneName,
                    details,
                  };
                }
                return null;
              },
            );
            const results = await Promise.all(altarPromises);
            if (cancelled) return;
            monsterAltarDetails = results.filter(
              (
                r,
              ): r is {
                id: string;
                name: string;
                zoneId: string;
                zoneName: string;
                details: AltarPopupDetails;
              } => r !== null,
            );
          }
        }
        const itemIds = [
          ...(monsterDetails?.drops.map((drop) => drop.itemId) ?? []),
          ...monsterAltarDetails.flatMap((altar) =>
            altarItemIds(altar.details),
          ),
          ...(currentEntity.type === "treasure"
            ? [
                currentEntity.requiredMapId,
                ...(currentEntity.rewardId ? [currentEntity.rewardId] : []),
              ]
            : []),
        ];
        const paths = await loadMapItemIconPaths(itemIds);
        if (cancelled) return;
        itemIconPaths = paths;
      } catch {
        if (!cancelled) failed = true;
      } finally {
        if (!cancelled) {
          isLoading = false;
        }
      }
    }

    const cancelDeferredLoad = scheduleDeferredTask(() => {
      void loadDetails();
    });

    return () => {
      cancelled = true;
      cancelDeferredLoad();
    };
  });

  // Filter monster drops to exclude items already shown as altar rewards
  let filteredMonsterDrops = $derived.by(() => {
    if (!monsterDetails || monsterAltarDetails.length === 0) {
      return monsterDetails?.drops ?? [];
    }
    const rewardItemIds = new Set(
      monsterAltarDetails.flatMap((altar) =>
        altar.details.rewards.map((r) => r.itemId),
      ),
    );
    return monsterDetails.drops.filter(
      (drop) => !rewardItemIds.has(drop.itemId),
    );
  });

  // Get display zone name and ID for altar-only monsters
  let displayZoneName = $derived.by(() => {
    if (monsterAltarDetails.length > 0 && entity.zoneName === "Unknown") {
      return monsterAltarDetails[0].zoneName;
    }
    return entity.zoneName;
  });

  let displayZoneId = $derived.by(() => {
    if (monsterAltarDetails.length > 0 && entity.zoneName === "Unknown") {
      return monsterAltarDetails[0].zoneId;
    }
    return entity.zoneId;
  });

  const monsterVisualAsset = $derived(monsterDetails?.visualAsset ?? null);
  const monsterImageLayout = $derived.by(() => {
    if (!isMonster(entity)) return null;
    return entity.visualAssetLayout ?? monsterVisualAsset;
  });

  const isCompositeMonsterImage = $derived(
    monsterImageLayout?.sourceType === "UnityEngine.SpriteRenderer[]",
  );

  const monsterImageReservedHeight = $derived.by(() => {
    if (!monsterImageLayout) return null;
    const maxHeight = isCompositeMonsterImage ? 96 : 112;
    return Math.min(monsterImageLayout.height, maxHeight);
  });

  function isMonster(e: AnyMapEntity): e is MonsterMapEntity {
    return ["monster", "fabled", "boss", "elite", "hunt"].includes(e.type);
  }

  function isGathering(e: AnyMapEntity): e is GatheringMapEntity {
    return [
      "gathering_plant",
      "gathering_mineral",
      "gathering_spark",
      "gathering_fish",
      "gathering_other",
    ].includes(e.type);
  }

  function getFishingSpotDetailId(id: string): string {
    return id.replace(/_[0-9a-f]{8}$/u, "");
  }

  function getEntityUrl(entity: AnyMapEntity): string | null {
    if (isMonster(entity)) {
      return `/monsters/${entity.monsterId}`;
    }
    if (isGathering(entity)) {
      return `/gather-items/${
        entity.type === "gathering_fish"
          ? getFishingSpotDetailId(entity.resourceId)
          : entity.resourceId
      }`;
    }
    switch (entity.type) {
      case "npc":
        return `/npcs/${entity.id}`;
      case "chest":
        return `/chests/${entity.id}`;
      case "altar":
        return `/altars/${entity.id}`;
      case "trap":
        return "/traps";
      case "treasure":
        return `/professions/treasure_hunter`;
      case "house":
        return `/mechanics/inventory#house-chests`;
      case "market_stall":
        return "/mechanics/milldenn-market";
      case "shrine":
        return virtueHref(entity.virtueId);
      default:
        return null;
    }
  }

  function getEntityTypeName(entity: AnyMapEntity): string {
    if (entity.type === "boss") {
      return entity.isWorldBoss ? "World Boss" : "Boss";
    }
    if (entity.type === "trap") {
      return TRAP_TYPE_LABELS[entity.trapType];
    }
    const markerId = resolveMarker(entity);
    return markerId ? markerRegistry[markerId].label : "Entity";
  }

  function getDisplayName(entity: AnyMapEntity): string {
    if (entity.type === "alchemy_table") {
      return "Alchemy Table";
    }
    if (entity.type === "scribing_table") {
      return "Scribing Table";
    }
    if (entity.type === "crafting_station") {
      const crafting = entity as CraftingMapEntity;
      return crafting.isCookingOven ? "Cooking Oven" : "Forge";
    }
    if (entity.type === "trap") {
      return trapDisplayName(entity);
    }
    return entity.name;
  }

  const url = $derived(getEntityUrl(entity));
</script>

{#snippet zone()}
  <div class="flex justify-between">
    <span class="text-muted-foreground">Zone</span>
    {#if displayZoneId}
      <MapEntityLink
        href={buildEntityUrl(displayZoneId, "zone")}
        onSelect={() => onSelectZone(displayZoneId!)}
        onHoverStart={() => onHoverZone?.(displayZoneId!)}
        onHoverEnd={() => onHoverZone?.(null)}
      >
        {displayZoneName}
      </MapEntityLink>
    {:else}
      <span>{displayZoneName}</span>
    {/if}
  </div>
{/snippet}

<PopupCard
  title={getDisplayName(entity)}
  subtitle={getEntityTypeName(entity)}
  detailsUrl={url}
  {onClose}
  {onFocusClick}
  {mode}
>
  {#if entity.type === "chest"}
    <ChestDetails
      chest={entity}
      name={getDisplayName(entity)}
      {zone}
      {onSelectItem}
    />
  {:else if isGathering(entity)}
    <GatheringDetails
      gathering={entity}
      name={getDisplayName(entity)}
      {zone}
      {onSelectItem}
    />
  {:else if entity.type === "npc"}
    <NpcDetails
      npc={entity}
      {zone}
      {onSelectMonster}
      {onSelectItem}
      {onSelectQuest}
      {onSelectZone}
      {onHoverMonster}
      {onHoverZone}
      {compact}
    />
  {:else if entity.type === "altar"}
    <AltarDetails
      altar={entity}
      {zone}
      {onSelectMonster}
      {onSelectItem}
      {onHoverMonster}
    />
  {:else}
    <span role="status" class="sr-only">
      {#if isLoading}Loading details for {getDisplayName(
          entity,
        )}…{:else if !failed}Details ready for {getDisplayName(entity)}.{/if}
    </span>
    {#if failed}
      <RetryDetails
        message={isMonster(entity)
          ? "Monster details couldn’t load. Stats and drops may be missing."
          : "Some details couldn’t load. Check your connection and try again."}
        retry={() => attempt++}
      />
    {/if}
    {#if !compact && isMonster(entity) && (!failed || monsterVisualAsset) && monsterImageLayout && monsterImageReservedHeight}
      <div class="flex justify-center pb-2">
        <div
          class="flex w-full items-center justify-center"
          style={`height: ${monsterImageReservedHeight}px`}
        >
          {#if monsterVisualAsset}
            <img
              src={generatedImageAsset(monsterVisualAsset.publicPath)}
              alt={`${getDisplayName(entity)} monster image`}
              width={monsterVisualAsset.width}
              height={monsterVisualAsset.height}
              class="h-auto w-auto max-w-full object-contain [image-rendering:pixelated] {isCompositeMonsterImage
                ? 'max-h-24'
                : 'max-h-28'}"
            />
          {/if}
        </div>
      </div>
    {/if}

    {@render zone()}
  {/if}
  <!-- House Section -->
  {#if entity.type === "house"}
    {@const house = entity as HouseMapEntity}
    <div class="flex justify-between border-t pt-2">
      <span class="text-muted-foreground">Base Price</span>
      <span>{formatNumber(house.basePrice)} gold</span>
    </div>
    {#if house.subZoneName}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Area</span>
        <span>{house.subZoneName}</span>
      </div>
    {/if}
    {#if house.factionId}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Faction</span>
        <span>{house.factionId}</span>
      </div>
    {/if}
    {#if house.factionRequired > 0}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Faction Required</span>
        <span>{formatNumber(house.factionRequired)}</span>
      </div>
    {/if}
  {/if}

  {#if entity.type === "market_stall"}
    <div class="flex justify-between border-t pt-2">
      <span class="text-muted-foreground">Chance of being staffed</span>
      <span>{formatPercent(entity.staffedProbability, { decimals: 0 })}</span>
    </div>
  {/if}

  {#if entity.type === "shrine"}
    {@const shrine = entity as ShrineMapEntity}
    <div class="flex justify-between gap-4">
      <span class="text-muted-foreground">Blessing</span>
      <span class="text-right text-pretty">{shrine.blessingSummary}</span>
    </div>
  {/if}

  <!-- Monster Section -->
  {#if isMonster(entity)}
    {@const monster = entity as MonsterMapEntity}

    {#if monster.spawnType !== "placeholder" && monster.spawnType !== "altar" && !(monster.altarIds && monster.altarIds.length > 0)}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Respawn</span>
        <span>{formatDuration(monster.respawnTime)}</span>
      </div>
    {/if}

    {#if monster.season}
      <!-- Source: server-scripts/Monster.cs:UpdateServer_DEAD — Halloween monsters cannot respawn outside Halloween. -->
      <div
        class="flex items-center gap-1 rounded bg-muted px-2 py-1 text-sm text-muted-foreground"
      >
        <SeasonLabel season={monster.season} /> only
      </div>
    {/if}

    <!-- Spawn time window (only if limited) - shown prominently -->
    {@const spawnWindow = formatSpawnTimeWindow(
      monster.spawnTimeStart,
      monster.spawnTimeEnd,
    )}
    {#if spawnWindow}
      <div
        class="rounded bg-sky-500/20 px-2 py-1 text-sky-800 dark:text-sky-300"
      >
        Active {spawnWindow} only
      </div>
    {/if}

    <!-- Rare spawn probability -->
    {#if monster.respawnProbability < 1}
      <div class="rounded bg-amber-500/20 px-2 py-1 text-amber-400">
        Rare spawn ({formatPercent(monster.respawnProbability, {
          decimals: 1,
          trailingZeros: true,
        })} chance)
      </div>
    {/if}

    <!-- Combat stats section -->
    <div class="flex justify-between border-t pt-2">
      <span class="text-muted-foreground">Level</span>
      <span>{monster.level}</span>
    </div>

    {#if monsterDetails}
      <div class="flex justify-between">
        <span class="text-muted-foreground">{statName("health")}</span>
        <span>{formatStat("health", monsterDetails.health)}</span>
      </div>
      <div class="flex justify-between">
        <span class="text-muted-foreground">{statName("attack_power")}</span>
        <span>{formatStat("attack_power", monsterDetails.damage)}</span>
      </div>
      <div class="flex justify-between">
        <span class="text-muted-foreground">{statName("spell_power")}</span>
        <span>{formatStat("spell_power", monsterDetails.magicDamage)}</span>
      </div>
    {/if}

    <!-- Special spawn info -->
    {#if monster.spawnType === "summon" && monster.summonKillMonsterName}
      {@const count = monster.summonKillCount ?? 1}
      <div class="rounded bg-purple-500/20 px-2 py-1 text-purple-300">
        <span class="text-purple-400">This monster cannot spawn while</span>
        {#if count > 1}{formatNumber(count)}
        {/if}
        {#if monster.summonKillMonsterId}
          <button
            type="button"
            class="cursor-pointer text-purple-200 underline hover:opacity-80"
            onclick={() => onSelectMonster(monster.summonKillMonsterId!)}
            onmouseenter={() => onHoverMonster?.(monster.summonKillMonsterId!)}
            onmouseleave={() => onHoverMonster?.(null)}
          >
            {monster.summonKillMonsterName}
          </button>
        {:else}
          <span class="text-purple-200">{monster.summonKillMonsterName}</span>
        {/if}
        <span class="text-purple-400">{count > 1 ? "are" : "is"} alive</span>
      </div>
    {/if}

    {#if monster.spawnType === "placeholder" && monster.sourceMonsterName}
      <div class="rounded bg-cyan-500/20 px-2 py-1 text-cyan-300">
        <span class="text-cyan-400">Spawns after killing</span>
        {#if monster.sourceMonsterId}
          <button
            type="button"
            class="cursor-pointer text-cyan-200 underline hover:opacity-80"
            onclick={() => onSelectMonster(monster.sourceMonsterId!)}
            onmouseenter={() => onHoverMonster?.(monster.sourceMonsterId!)}
            onmouseleave={() => onHoverMonster?.(null)}
          >
            {monster.sourceMonsterName}
          </button>
        {:else}
          <span class="text-cyan-200">{monster.sourceMonsterName}</span>
        {/if}
        {#if monster.sourceSpawnProbability && monster.sourceSpawnProbability < 1}
          <span class="text-cyan-400">
            ({formatPercent(monster.sourceSpawnProbability, {
              decimals: 1,
              trailingZeros: true,
            })})
          </span>
        {/if}
      </div>
    {/if}

    <!-- Movement info -->
    {#if monster.isPatrolling && monster.patrolWaypoints?.length}
      <div class="flex items-center gap-2 border-t pt-2">
        <span class="inline-block h-2 w-2 rounded-full bg-yellow-400"></span>
        <span class="text-muted-foreground">
          Patrol route has {formatNumber(monster.patrolWaypoints.length)} point{monster
            .patrolWaypoints.length === 1
            ? ""
            : "s"}
        </span>
      </div>
    {:else if monster.moveDistance > 0}
      <div class="flex items-center gap-2 border-t pt-2">
        <span class="inline-block h-2 w-2 rounded-full bg-blue-400"></span>
        <span class="text-muted-foreground">
          Wanders {formatNumber(monster.moveDistance, { decimals: 0 })} yd
        </span>
      </div>
    {/if}

    <!-- Altar spawn info (for altar-only bosses) -->
    {#if monsterAltarDetails.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">
          Spawns At
        </div>
        <div class="space-y-0.5">
          {#each monsterAltarDetails as altar (altar.id)}
            <div class="flex items-center justify-between gap-2">
              <MapEntityLink
                href={buildEntityUrl(altar.id, "altar")}
                onSelect={() => onSelectAltar(altar.id)}
                onHoverStart={() => onHoverAltar?.(altar.id)}
                onHoverEnd={() => onHoverAltar?.(null)}
                class="text-amber-800 dark:text-amber-400"
              >
                <span class="truncate">{altar.name}</span>
              </MapEntityLink>
              <MapEntityLink
                href={buildEntityUrl(altar.zoneId, "zone")}
                onSelect={() => onSelectZone(altar.zoneId)}
                onHoverStart={() => onHoverZone?.(altar.zoneId)}
                onHoverEnd={() => onHoverZone?.(null)}
                class="shrink-0 text-sm"
              >
                {altar.zoneName}
              </MapEntityLink>
            </div>
          {/each}
        </div>
      </div>

      <!-- Altar tier rewards -->
      {#each monsterAltarDetails as altar (altar.id)}
        {#if altar.details.rewards.length > 0 && altar.details.finalMonsterIds.includes(monster.monsterId)}
          <div class="border-t pt-2">
            <div class="mb-1 text-sm font-medium text-muted-foreground">
              {altar.name} Rewards
            </div>
            <div class="space-y-1.5">
              {#each altar.details.rewards as reward (reward.tier)}
                <div>
                  <MapItemLink
                    itemId={reward.itemId}
                    itemName={reward.itemName}
                    tooltipHtml={itemIconPaths ? reward.tooltipHtml : null}
                    imageAvailable={itemIconPaths?.[reward.itemId]}
                    quality={reward.quality}
                    class="truncate"
                    onSelect={onSelectItem}
                  />
                  <div class="text-sm text-muted-foreground">
                    {formatAltarRewardTier(
                      reward.tier,
                      reward,
                      reward.maxLevel,
                    )}
                    {#if reward.dropRate !== null}
                      · {formatPercent(reward.dropRate, {
                        decimals: 1,
                        trailingZeros: true,
                      })}
                    {/if}
                  </div>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      {/each}
    {/if}

    <!-- Drops (lazy-loaded, excluding altar rewards) -->
    {#if isLoading}
      <div
        aria-hidden="true"
        class="py-2 text-center text-sm text-muted-foreground"
      >
        Loading...
      </div>
    {:else if filteredMonsterDrops.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">Drops</div>
        <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
          {#each filteredMonsterDrops as drop, i (i)}
            <LootRow {drop} {itemIconPaths} {onSelectItem} />
          {/each}
        </div>
      </div>
    {/if}

    <!-- Renewal Sage for world bosses -->
    {#if monsterDetails && monsterDetails.renewalSages.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">
          Reset By
        </div>
        <div class="space-y-0.5">
          {#each monsterDetails.renewalSages as sage (sage.npcId)}
            <div class="flex justify-between gap-2">
              <MapEntityLink
                href={buildEntityUrl(sage.npcId, "npc")}
                onSelect={() => onSelectNpc(sage.npcId)}
                onHoverStart={() => onHoverNpc?.(sage.npcId)}
                onHoverEnd={() => onHoverNpc?.(null)}
                class="truncate"
              >
                {sage.npcName}
              </MapEntityLink>
              <span class="shrink-0 text-sm">
                {#if sage.cost > 0}
                  <span class="text-muted-foreground">
                    {formatNumber(sage.cost)} gold
                  </span>
                {:else}
                  <span class="text-muted-foreground">Free</span>
                {/if}
              </span>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  {/if}

  {#if entity.type === "portal"}
    <PortalDetails
      portal={entity}
      {onSelectZone}
      {onHoverZone}
      {onSelectMonster}
      {onHoverMonster}
      {onSelectItem}
    />
  {/if}

  <!-- Treasure Section -->
  {#if entity.type === "treasure"}
    {@const treasure = entity as TreasureMapEntity}
    <div class="flex justify-between">
      <span class="text-muted-foreground">Map</span>
      <MapItemLink
        itemId={treasure.requiredMapId}
        itemName={treasure.requiredMapName}
        tooltipHtml={itemIconPaths ? treasure.requiredMapTooltipHtml : null}
        imageAvailable={itemIconPaths?.[treasure.requiredMapId]}
        onSelect={onSelectItem}
      />
    </div>
    <div class="flex justify-between">
      <span class="text-muted-foreground">Tool</span>
      <MapItemLink
        itemId="shovel"
        itemName="Shovel"
        tooltipHtml={null}
        onSelect={onSelectItem}
      />
    </div>
    {#if treasure.rewardId && treasure.rewardName}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Reward</span>
        <MapItemLink
          itemId={treasure.rewardId}
          itemName={treasure.rewardName}
          tooltipHtml={itemIconPaths ? treasure.rewardTooltipHtml : null}
          imageAvailable={itemIconPaths?.[treasure.rewardId]}
          onSelect={onSelectItem}
        />
      </div>
    {/if}
  {/if}

  {#if entity.type === "trap"}
    <TrapDetails trap={entity} />
  {/if}
</PopupCard>
