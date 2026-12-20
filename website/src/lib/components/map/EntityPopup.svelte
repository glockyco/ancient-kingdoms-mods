<script lang="ts">
  import RetryDetails from "./RetryDetails.svelte";
  let attempt = $state(0);
  import { formatRecommendedLevel } from "#lib/utils/quests.ts";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import PopupCard from "#lib/components/map/PopupCard.svelte";
  import DropChance from "#lib/components/DropChance.svelte";
  import MapItemLink from "#lib/components/map/MapItemLink.svelte";
  import RedactedEntry from "#lib/components/RedactedEntry.svelte";
  import MapEntityLink from "#lib/components/map/MapEntityLink.svelte";
  import { buildEntityUrl } from "#lib/map/url-state.ts";
  import SeasonLabel from "#lib/components/SeasonLabel.svelte";
  import { SEASON_ORDER, type Season } from "#lib/data/seasonal-events.ts";
  import { formatAltarRewardTier } from "#lib/calculation/altar.ts";
  import {
    toRomanNumeral,
    formatDuration,
    formatPercent,
    formatSpawnTimeWindow,
    getQualityTextColorClass,
    formatGatheringRespawn,
    formatNumber,
    formatRange,
  } from "#lib/utils/format.ts";
  import { statName, formatStat } from "#lib/stats.ts";
  import { hasNpcRole, getNpcRoles } from "#lib/utils/tooltip.ts";
  import { formatTrapArea } from "#lib/utils/trapArea.ts";
  import { scheduleDeferredTask } from "#lib/utils/defer.ts";
  import {
    type AnyMapEntity,
    type MonsterMapEntity,
    type NpcMapEntity,
    type PortalMapEntity,
    type ChestMapEntity,
    type TreasureMapEntity,
    type AltarMapEntity,
    type TrapMapEntity,
    type GatheringMapEntity,
    type CraftingMapEntity,
    type HouseMapEntity,
    type ShrineMapEntity,
  } from "#lib/types/map.ts";
  import {
    loadMonsterPopupDetails,
    loadMapItemIconPaths,
    loadNpcPopupDetails,
    loadChestPopupDetails,
    loadGatheringPopupDetails,
    loadAltarPopupDetails,
    loadAltarBasicInfo,
    type MonsterPopupDetails,
    type NpcPopupDetails,
    type ChestPopupDetails,
    type GatheringPopupDetails,
    type AltarPopupDetails,
  } from "#lib/queries/popup.ts";
  import type { PopupDropItem } from "#lib/queries/popup.ts";
  import { TRAP_TYPE_LABELS } from "#lib/constants/traps.ts";
  import { markerRegistry, resolveMarker } from "#lib/map/marker-registry.ts";
  import { FISHING_RANGE_ASSUMPTIONS } from "#lib/utils/fishing.ts";
  import { virtueHref } from "#lib/virtues/display.ts";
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

  const seasons = (Object.keys(SEASON_ORDER) as Season[]).sort(
    (a, b) => SEASON_ORDER[a] - SEASON_ORDER[b],
  );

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
  let npcDetails = $state<NpcPopupDetails | null>(null);
  let chestDetails = $state<ChestPopupDetails | null>(null);
  let gatheringDetails = $state<GatheringPopupDetails | null>(null);
  let altarDetails = $state<AltarPopupDetails | null>(null);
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
    npcDetails = null;
    chestDetails = null;
    gatheringDetails = null;
    altarDetails = null;
    itemIconPaths = null;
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
        } else if (currentEntity.type === "npc") {
          const npc = currentEntity as NpcMapEntity;
          const details = await loadNpcPopupDetails(
            npc.id,
            npc.isWorldBossReset,
          );
          if (cancelled) return;
          npcDetails = details;
        } else if (currentEntity.type === "chest") {
          const details = await loadChestPopupDetails(currentEntity.id);
          if (cancelled) return;
          chestDetails = details;
        } else if (isGathering(currentEntity)) {
          const details = await loadGatheringPopupDetails(currentEntity.id);
          if (cancelled) return;
          gatheringDetails = details;
        } else if (currentEntity.type === "altar") {
          const details = await loadAltarPopupDetails(currentEntity.id);
          if (cancelled) return;
          altarDetails = details;
        }
        const altarSources = [
          ...(altarDetails ? [altarDetails] : []),
          ...monsterAltarDetails.map((altar) => altar.details),
        ];
        const itemIds = [
          ...(monsterDetails?.drops.map((drop) => drop.itemId) ?? []),
          ...(npcDetails?.itemsSold.map((item) => item.itemId) ?? []),
          ...(chestDetails?.drops.map((drop) => drop.itemId) ?? []),
          ...(gatheringDetails?.drops.map((drop) => drop.itemId) ?? []),
          ...(gatheringDetails?.fishingOutcomes?.flatMap((outcome) =>
            outcome.itemId ? [outcome.itemId] : [],
          ) ?? []),
          ...altarSources.flatMap((altar) => [
            ...altar.rewards.map((reward) => reward.itemId),
            ...altar.bossDrops.flatMap((boss) =>
              boss.drops.map((drop) => drop.itemId),
            ),
          ]),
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

  function getFishingOutcomeTotal(kind: "fallback_fish" | "trash" | "escape"): {
    min: number;
    max: number;
  } {
    const outcomes =
      gatheringDetails?.fishingOutcomes?.filter(
        (outcome) => outcome.kind === kind,
      ) ?? [];
    return {
      min: outcomes.reduce((sum, outcome) => sum + outcome.dropRateMin, 0),
      max: outcomes.reduce((sum, outcome) => sum + outcome.dropRateMax, 0),
    };
  }

  function formatChanceRange(min: number, max: number): string {
    if (Math.abs(min - max) < 0.000001)
      return formatPercent(min, { decimals: 1, trailingZeros: true });
    return formatRange(
      formatPercent(min, { decimals: 1, trailingZeros: true }),
      formatPercent(max, { decimals: 1, trailingZeros: true }),
    );
  }

  function getFallbackFishLabel(level: number): string {
    if (level <= 1) return "Tier I fallback fish";
    return `Tier ${formatRange("I", toRomanNumeral(level - 1))} fallback fish`;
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
      const trap = entity as TrapMapEntity;

      return (
        trap.effectSkillName ??
        (trap.teleportZoneName
          ? `Teleport to ${trap.teleportZoneName}`
          : "Trap")
      );
    }
    return entity.name;
  }

  const url = $derived(getEntityUrl(entity));
</script>

{#snippet lootChance(drop: PopupDropItem)}
  <span class="shrink-0 text-muted-foreground">
    <DropChance
      chance={drop.dropRate}
      fatecharmChance={drop.fatecharmDropRate}
      fatecharm={drop.fatecharm}
      {onSelectItem}
    />
  </span>
{/snippet}

<PopupCard
  title={getDisplayName(entity)}
  subtitle={getEntityTypeName(entity)}
  detailsUrl={url}
  {onClose}
  {onFocusClick}
  {mode}
>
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

  {#if !compact && entity.type === "npc" && npcDetails?.visualAsset}
    {@const npcVisualAsset = npcDetails.visualAsset}
    <div class="flex justify-center pb-2">
      <img
        src={generatedImageAsset(npcVisualAsset.publicPath)}
        alt={`${getDisplayName(entity)} NPC portrait`}
        width={npcVisualAsset.width}
        height={npcVisualAsset.height}
        class="h-auto max-h-28 w-auto max-w-full object-contain [image-rendering:pixelated]"
      />
    </div>
  {/if}

  <!-- NPC Roles (shown first, before Zone) -->
  {#if entity.type === "npc"}
    {@const npc = entity as NpcMapEntity}
    {@const roles = getNpcRoles(npc.roleBitmask)}
    {#if roles.length > 0}
      <div class="flex flex-wrap gap-1 border-b pb-2">
        {#each roles as role (role)}
          <span
            class="rounded bg-blue-500/20 px-1.5 py-0.5 text-xs text-blue-400"
          >
            {role}
          </span>
        {/each}
      </div>
    {/if}
  {/if}

  <div class="flex justify-between">
    <span class="text-muted-foreground">Zone</span>
    {#if displayZoneId}
      <MapEntityLink
        href={buildEntityUrl(displayZoneId, "zone")}
        onSelect={() => onSelectZone(displayZoneId!)}
        onHoverStart={() => onHoverZone?.(displayZoneId!)}
        onHoverEnd={() => onHoverZone?.(null)}
        class="text-blue-400"
      >
        {displayZoneName}
      </MapEntityLink>
    {:else}
      <span>{displayZoneName}</span>
    {/if}
  </div>
  {#if entity.type === "npc" && npcDetails?.subZones.length}
    <div class="flex justify-between gap-2">
      <span class="text-muted-foreground">Area</span>
      <span class="text-right">{npcDetails.subZones.join(", ")}</span>
    </div>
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
                class="text-amber-400 dark:text-amber-400"
              >
                <span class="truncate">{altar.name}</span>
              </MapEntityLink>
              <MapEntityLink
                href={buildEntityUrl(altar.zoneId, "zone")}
                onSelect={() => onSelectZone(altar.zoneId)}
                onHoverStart={() => onHoverZone?.(altar.zoneId)}
                onHoverEnd={() => onHoverZone?.(null)}
                class="shrink-0 text-xs text-blue-400"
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
            <div class="mb-1 text-xs font-medium text-muted-foreground">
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
                    colorClass={getQualityTextColorClass(reward.quality)}
                    class="truncate"
                    onSelect={onSelectItem}
                  />
                  <div class="text-xs text-muted-foreground">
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
        <div class="mb-1 text-xs font-medium text-muted-foreground">Drops</div>
        <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
          {#each filteredMonsterDrops as drop, i (i)}
            <div class="flex justify-between gap-2">
              <MapItemLink
                itemId={drop.itemId}
                itemName={drop.itemName}
                tooltipHtml={itemIconPaths ? drop.tooltipHtml : null}
                imageAvailable={itemIconPaths?.[drop.itemId]}
                colorClass={getQualityTextColorClass(drop.quality)}
                class="truncate"
                onSelect={onSelectItem}
              />
              {@render lootChance(drop)}
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Renewal Sage for world bosses -->
    {#if monsterDetails && monsterDetails.renewalSages.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-xs font-medium text-muted-foreground">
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
                class="truncate text-blue-400"
              >
                {sage.npcName}
              </MapEntityLink>
              <span class="shrink-0 text-xs">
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

  <!-- NPC Section -->
  {#if entity.type === "npc"}
    {@const npc = entity as NpcMapEntity}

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
            class="text-blue-400"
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
            class="text-blue-400"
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
        <div class="mb-1 text-xs font-medium text-muted-foreground">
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
                class="truncate text-cyan-400"
              >
                {boss.name}
              </MapEntityLink>
              <span class="shrink-0 text-xs text-muted-foreground">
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
        <div class="mb-1 text-xs font-medium text-muted-foreground">Quests</div>
        <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
          {#each npcDetails.quests as quest, i (i)}
            <div class="flex justify-between gap-2">
              <MapEntityLink
                href={buildEntityUrl(quest.id, "quest")}
                onSelect={() => onSelectQuest(quest.id)}
                class="truncate text-blue-400"
              >
                {quest.name}
              </MapEntityLink>
              <span class="shrink-0 text-xs text-muted-foreground">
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
        <div class="mb-1 text-xs font-medium text-muted-foreground">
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
                colorClass={getQualityTextColorClass(item.quality)}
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
              </span>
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
                      colorClass={getQualityTextColorClass(item.quality)}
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
                    </span>
                  </div>
                {/each}
              </div>
            </div>
          {/if}
        {/each}
      </div>
    {/if}
  {/if}

  <!-- Portal Section -->
  {#if entity.type === "portal"}
    {@const portal = entity as PortalMapEntity}
    {#if portal.isClosed}
      <span class="rounded bg-red-500/20 px-1.5 py-0.5 text-red-400">
        Closed
      </span>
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
          <div class="mb-1 text-xs font-medium text-muted-foreground">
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
                    onmouseenter={() =>
                      onHoverMonster?.(portal.needMonsterDeadId!)}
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
  {/if}

  <!-- Chest Section -->
  {#if entity.type === "chest"}
    {@const chest = entity as ChestMapEntity}
    {#if chest.keyRequiredName && chest.keyRequiredId}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Key</span>
        <MapItemLink
          itemId={chest.keyRequiredId}
          itemName={chest.keyRequiredName}
          tooltipHtml={null}
          onSelect={onSelectItem}
        />
      </div>
    {:else if chest.keyRequiredName}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Key</span>
        <span>{chest.keyRequiredName}</span>
      </div>
    {/if}
    <div class="flex justify-between">
      <span class="text-muted-foreground">Respawn</span>
      <span>{formatDuration(chest.respawnTime)}</span>
    </div>

    <!-- Drops (lazy-loaded) -->
    {#if isLoading}
      <div
        aria-hidden="true"
        class="py-2 text-center text-sm text-muted-foreground"
      >
        Loading...
      </div>
    {:else if chestDetails && chestDetails.drops.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-xs font-medium text-muted-foreground">Drops</div>
        <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
          {#each chestDetails.drops as drop, i (i)}
            <div>
              <div class="flex justify-between gap-2">
                <MapItemLink
                  itemId={drop.itemId}
                  itemName={drop.itemName}
                  tooltipHtml={itemIconPaths ? drop.tooltipHtml : null}
                  imageAvailable={itemIconPaths?.[drop.itemId]}
                  colorClass={getQualityTextColorClass(drop.quality)}
                  class="truncate"
                  onSelect={onSelectItem}
                />
                {@render lootChance(drop)}
              </div>
              {#if drop.isRandomItem && drop.randomItemOutcomes}
                <div class="ml-2 truncate text-muted-foreground">
                  <span>Can Be:</span>
                  {#each drop.randomItemOutcomes.slice(0, 3) as outcome, j (j)}
                    <button
                      type="button"
                      onclick={() => onSelectItem(outcome.itemId)}
                      class="cursor-pointer text-blue-400 underline hover:opacity-80"
                    >
                      {outcome.itemName}{j <
                      Math.min(drop.randomItemOutcomes.length, 3) - 1
                        ? ","
                        : ""}
                    </button>
                  {/each}
                  {#if drop.randomItemOutcomes.length > 3}...{/if}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    {/if}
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

  <!-- Trap Section -->
  {#if entity.type === "trap"}
    {@const trap = entity as TrapMapEntity}
    {#if trap.effectSkillId && trap.effectSkillName}
      <div class="flex justify-between gap-4">
        <span class="text-muted-foreground">Effect</span>
        <a
          href="/skills/{trap.effectSkillId}"
          class="text-blue-600 dark:text-blue-400 hover:underline text-right"
        >
          {trap.effectSkillName}
        </a>
      </div>
    {/if}
    {#if trap.teleportZoneId && trap.teleportZoneName}
      <div class="flex justify-between gap-4">
        <span class="text-muted-foreground">Teleports To</span>
        <a
          href="/zones/{trap.teleportZoneId}"
          class="text-blue-600 dark:text-blue-400 hover:underline text-right"
        >
          {trap.teleportZoneName}
        </a>
      </div>
    {/if}
    {#if trap.fireInterval != null}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Fires Every</span>
        <span>{trap.fireInterval}s</span>
      </div>
    {/if}
    <!-- Area info, matching the outline drawn for the selected trap -->
    {#if trap.areaPaths}
      <div class="flex items-center gap-2 border-t pt-2">
        <span class="inline-block h-2 w-2 rounded-full bg-rose-500"></span>
        <span class="text-muted-foreground">
          Trap area: {formatTrapArea(trap.areaPaths)}
        </span>
      </div>
    {/if}
  {/if}

  <!-- Altar Section -->
  {#if entity.type === "altar"}
    {@const altar = entity as AltarMapEntity}
    {#if altar.minLevel > 0}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Level</span>
        <span>{altar.minLevel}+</span>
      </div>
    {/if}
    <div class="flex justify-between">
      <span class="text-muted-foreground">Waves</span>
      <span>{altar.totalWaves}</span>
    </div>
    {#if altar.activationItemName && altar.activationItemId}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Requires</span>
        <MapItemLink
          itemId={altar.activationItemId}
          itemName={altar.activationItemName}
          tooltipHtml={null}
          onSelect={onSelectItem}
        />
      </div>
    {:else if altar.activationItemName}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Requires</span>
        <span>{altar.activationItemName}</span>
      </div>
    {/if}

    <!-- Boss names prominently -->
    {#if altar.finalBossNames.length > 0}
      <div class="mt-1 rounded bg-red-500/20 px-2 py-1">
        <span class="text-red-400">Boss: </span>
        {#each altar.finalBossNames as bossName, i (i)}{#if i > 0},&nbsp;{/if}{#if altar.finalBossIds[i]}<button
              type="button"
              onclick={() => onSelectMonster(altar.finalBossIds[i])}
              onmouseenter={() => onHoverMonster?.(altar.finalBossIds[i])}
              onmouseleave={() => onHoverMonster?.(null)}
              class="cursor-pointer text-red-200 underline hover:opacity-80"
            >
              {bossName}
            </button>{:else}<span class="text-red-200">
              {bossName}
            </span>{/if}{/each}
      </div>
    {/if}

    <!-- Event radius info -->
    {#if altar.radiusEvent > 0}
      <div class="flex items-center gap-2 border-t pt-2">
        <span
          class="inline-block h-2 w-2 rounded-full border border-orange-400 bg-orange-400/20"
        ></span>
        <span class="text-muted-foreground">
          Event radius {altar.radiusEvent} yd
        </span>
      </div>
    {/if}
    {#if altar.eventSpawnPositions.length > 0}
      <div class="flex items-center gap-2">
        <span
          class="inline-block h-2 w-2 rounded-full border border-orange-900 bg-orange-400"
        ></span>
        <span class="text-muted-foreground">Monster Spawn Points</span>
      </div>
    {/if}

    <!-- Rewards by tier (lazy-loaded) -->
    {#if isLoading}
      <div
        aria-hidden="true"
        class="py-2 text-center text-sm text-muted-foreground"
      >
        Loading...
      </div>
    {:else if altarDetails && altarDetails.rewards.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-xs font-medium text-muted-foreground">
          Rewards
        </div>
        <div class="space-y-2">
          {#each altarDetails.rewards as reward (reward.tier)}
            <div>
              <MapItemLink
                itemId={reward.itemId}
                itemName={reward.itemName}
                tooltipHtml={itemIconPaths ? reward.tooltipHtml : null}
                imageAvailable={itemIconPaths?.[reward.itemId]}
                colorClass={getQualityTextColorClass(reward.quality)}
                class="truncate"
                onSelect={onSelectItem}
              />
              <div class="text-xs text-muted-foreground">
                {formatAltarRewardTier(reward.tier, reward, reward.maxLevel)}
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

    <!-- Boss bestiary drops (lazy-loaded) -->
    {#if altarDetails && altarDetails.bossDrops.length > 0}
      {#each altarDetails.bossDrops as bossDrop (bossDrop.monsterId)}
        <div class="border-t pt-2">
          <div class="mb-1 text-xs font-medium text-muted-foreground">
            <button
              type="button"
              onclick={() => onSelectMonster(bossDrop.monsterId)}
              onmouseenter={() => onHoverMonster?.(bossDrop.monsterId)}
              onmouseleave={() => onHoverMonster?.(null)}
              class="cursor-pointer underline hover:opacity-80"
            >
              {bossDrop.monsterName}
            </button>
            Drops
          </div>
          <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
            {#each bossDrop.drops as drop, i (i)}
              <div class="flex justify-between gap-2">
                <MapItemLink
                  itemId={drop.itemId}
                  itemName={drop.itemName}
                  tooltipHtml={itemIconPaths ? drop.tooltipHtml : null}
                  imageAvailable={itemIconPaths?.[drop.itemId]}
                  colorClass={getQualityTextColorClass(drop.quality)}
                  class="truncate"
                  onSelect={onSelectItem}
                />
                {@render lootChance(drop)}
              </div>
            {/each}
          </div>
        </div>
      {/each}
    {/if}
  {/if}

  <!-- Gathering Section -->
  {#if isGathering(entity)}
    {@const gathering = entity as GatheringMapEntity}
    {#if entity.type === "gathering_plant" || entity.type === "gathering_mineral" || entity.type === "gathering_fish"}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Tier</span>
        <span>{toRomanNumeral(gathering.level)}</span>
      </div>
    {/if}
    {#if entity.type === "gathering_fish"}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Tool</span>
        <span>Any Fishing Rod</span>
      </div>
    {:else}
      {#if gathering.toolRequiredName && gathering.toolRequiredId}
        <div class="flex justify-between">
          <span class="text-muted-foreground">Tool</span>
          <MapItemLink
            itemId={gathering.toolRequiredId}
            itemName={gathering.toolRequiredName}
            tooltipHtml={null}
            onSelect={onSelectItem}
          />
        </div>
      {:else if gathering.toolRequiredName}
        <div class="flex justify-between">
          <span class="text-muted-foreground">Tool</span>
          <span>{gathering.toolRequiredName}</span>
        </div>
      {/if}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Respawn</span>
        <span>
          {formatGatheringRespawn(entity.type, gathering.respawnTime)}
        </span>
      </div>
    {/if}

    <!-- Drops (lazy-loaded) -->
    {#if isLoading}
      <div
        aria-hidden="true"
        class="py-2 text-center text-sm text-muted-foreground"
      >
        Loading...
      </div>
    {:else if entity.type === "gathering_fish" && gatheringDetails?.fishingOutcomes?.length}
      <div class="border-t pt-2">
        <div class="mb-1 text-xs font-medium text-muted-foreground">
          Per Cast
        </div>
        <div class="space-y-1 text-sm">
          {#each gatheringDetails.fishingOutcomes.filter((outcome) => outcome.kind === "primary_fish") as outcome (outcome.itemId)}
            <div class="flex items-center justify-between gap-3">
              {#if outcome.itemId && outcome.itemName}
                <MapItemLink
                  itemId={outcome.itemId}
                  itemName={outcome.itemName}
                  tooltipHtml={itemIconPaths ? outcome.tooltipHtml : null}
                  imageAvailable={itemIconPaths?.[outcome.itemId]}
                  colorClass={getQualityTextColorClass(outcome.quality ?? 0)}
                  class="min-w-0 truncate"
                  onSelect={onSelectItem}
                />
              {/if}
              <span class="shrink-0 whitespace-nowrap text-muted-foreground">
                {formatChanceRange(outcome.dropRateMin, outcome.dropRateMax)}
              </span>
            </div>
          {/each}
          {#if getFishingOutcomeTotal("fallback_fish").max > 0}
            {@const fallback = getFishingOutcomeTotal("fallback_fish")}
            <div class="flex justify-between gap-3">
              <span class="text-muted-foreground">
                {getFallbackFishLabel(gathering.level)}
              </span>
              <span class="shrink-0 whitespace-nowrap text-muted-foreground">
                {formatChanceRange(fallback.min, fallback.max)}
              </span>
            </div>
          {/if}
          {#each gatheringDetails.fishingOutcomes.filter((outcome) => outcome.kind === "trash" || outcome.kind === "escape" || outcome.kind === "no_catch") as outcome (outcome.kind)}
            <div class="flex justify-between gap-3">
              <span class="text-muted-foreground">{outcome.label}</span>
              <span class="shrink-0 whitespace-nowrap text-muted-foreground">
                {formatChanceRange(outcome.dropRateMin, outcome.dropRateMax)}
              </span>
            </div>
          {/each}
        </div>
      </div>
      <p class="text-sm text-muted-foreground">{FISHING_RANGE_ASSUMPTIONS}</p>
    {:else if gatheringDetails && gatheringDetails.drops.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-xs font-medium text-muted-foreground">Drops</div>
        <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
          {#each gatheringDetails.drops as drop, i (i)}
            <div class="flex justify-between gap-2">
              <MapItemLink
                itemId={drop.itemId}
                itemName={drop.itemName}
                tooltipHtml={itemIconPaths ? drop.tooltipHtml : null}
                imageAvailable={itemIconPaths?.[drop.itemId]}
                colorClass={getQualityTextColorClass(drop.quality)}
                class="truncate"
                onSelect={onSelectItem}
              />
              <span class="shrink-0 text-muted-foreground">
                {#if drop.amountMin !== undefined && drop.amountMax !== undefined}
                  <span class="mr-1">
                    ×{drop.amountMax !== drop.amountMin
                      ? formatRange(drop.amountMin, drop.amountMax)
                      : formatNumber(drop.amountMin)}
                  </span>
                {/if}
                {#if drop.dropRateMax !== undefined}
                  {formatRange(
                    formatPercent(drop.dropRate, {
                      decimals: 1,
                      trailingZeros: true,
                    }),
                    formatPercent(drop.dropRateMax, {
                      decimals: 1,
                      trailingZeros: true,
                    }),
                  )}
                {:else}
                  {formatPercent(drop.dropRate, {
                    decimals: 1,
                    trailingZeros: true,
                  })}
                {/if}
              </span>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  {/if}

  <!-- Crafting Station Section -->
  {#if entity.type === "alchemy_table" || entity.type === "crafting_station" || entity.type === "scribing_table"}
    <!-- Nothing extra needed - name and zone shown in header -->
  {/if}
</PopupCard>
