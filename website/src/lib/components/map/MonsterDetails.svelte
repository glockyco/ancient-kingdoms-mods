<script lang="ts">
  import RetryDetails from "./RetryDetails.svelte";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import LootRow from "./LootRow.svelte";
  import MapItemLink from "#lib/components/map/MapItemLink.svelte";
  import MapEntityLink from "#lib/components/map/MapEntityLink.svelte";
  import { buildEntityUrl } from "#lib/map/entity-link.ts";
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
  import { type MonsterMapEntity } from "#lib/types/map.ts";
  import {
    loadMonsterPopupDetails,
    loadMapItemIconPaths,
    loadAltarPopupDetails,
    loadAltarBasicInfo,
    type MonsterPopupDetails,
    type AltarBasicInfo,
    type AltarPopupDetails,
  } from "#lib/queries/popup.ts";
  import { altarItemIds } from "./altar-items.ts";
  import type { Snippet } from "svelte";
  let {
    monster,
    zone,
    onSelectMonster,
    onSelectNpc,
    onSelectAltar,
    onSelectItem,
    onSelectZone,
    onHoverMonster,
    onHoverNpc,
    onHoverAltar,
    onHoverZone,
    compact,
  }: {
    monster: MonsterMapEntity;
    zone: Snippet<[string | null, string]>;
    onSelectMonster: (monsterId: string) => void;
    onSelectNpc: (npcId: string) => void;
    onSelectAltar: (altarId: string) => void;
    onSelectItem: (itemId: string) => void;
    onSelectZone: (zoneId: string) => void;
    onHoverMonster?: (monsterId: string | null) => void;
    onHoverNpc?: (npcId: string | null) => void;
    onHoverAltar?: (altarId: string | null) => void;
    onHoverZone?: (zoneId: string | null) => void;
    compact?: boolean;
  } = $props();
  let attempt = $state(0);
  let monsterDetails = $state<MonsterPopupDetails | null>(null);
  let monsterAltarDetails = $state.raw<
    Array<AltarBasicInfo & { details: AltarPopupDetails }>
  >([]);
  let itemIconPaths = $state<Record<string, string | null> | null>(null);
  let isLoading = $state(true);
  let failed = $state(false);

  // Load details after the selection shell has had a chance to paint.
  $effect(() => {
    void attempt;
    const currentEntity = monster;
    let cancelled = false;
    failed = false;
    monsterDetails = null;
    monsterAltarDetails = [];
    itemIconPaths = null;
    isLoading = true;

    async function loadDetails() {
      try {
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

        const altars = await Promise.all(
          (currentEntity.altarIds ?? []).map(async (id) => {
            const [info, details] = await Promise.all([
              loadAltarBasicInfo(id),
              loadAltarPopupDetails(id),
            ]);
            return info ? { ...info, details } : null;
          }),
        );
        if (cancelled) return;
        monsterAltarDetails = altars.filter((altar) => altar !== null);
        const itemIds = [
          ...details.drops.map((drop) => drop.itemId),
          ...monsterAltarDetails.flatMap((altar) =>
            altarItemIds(altar.details),
          ),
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

  const zoneSource = $derived(
    monster.zoneName === "Unknown" && monsterAltarDetails.length
      ? monsterAltarDetails[0]
      : monster,
  );
  const monsterVisualAsset = $derived(monsterDetails?.visualAsset ?? null);
  const monsterImageLayout = $derived(
    monster.visualAssetLayout ?? monsterVisualAsset,
  );
  const isCompositeMonsterImage = $derived(
    monsterImageLayout?.sourceType === "UnityEngine.SpriteRenderer[]",
  );

  const monsterImageReservedHeight = $derived.by(() => {
    if (!monsterImageLayout) return null;
    const maxHeight = isCompositeMonsterImage ? 96 : 112;
    return Math.min(monsterImageLayout.height, maxHeight);
  });
  const spawnWindow = $derived(
    formatSpawnTimeWindow(monster.spawnTimeStart, monster.spawnTimeEnd),
  );
</script>

<span role="status" class="sr-only">
  {#if isLoading}Loading details for {monster.name}…{:else if !failed}Details
    ready for {monster.name}.{/if}
</span>
{#if failed}
  <RetryDetails
    message="Monster details couldn't load. Stats and drops may be missing."
    retry={() => attempt++}
  />
{/if}
{#if !compact && (!failed || monsterVisualAsset) && monsterImageLayout && monsterImageReservedHeight}
  <div class="flex justify-center pb-2">
    <div
      class="flex w-full items-center justify-center"
      style={`height: ${monsterImageReservedHeight}px`}
    >
      {#if monsterVisualAsset}
        <img
          src={generatedImageAsset(monsterVisualAsset.publicPath)}
          alt={`${monster.name} monster image`}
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
{@render zone(zoneSource.zoneId, zoneSource.zoneName)}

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
{#if spawnWindow}
  <div class="rounded bg-sky-500/20 px-2 py-1 text-sky-800 dark:text-sky-300">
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
    <div class="mb-1 text-sm font-medium text-muted-foreground">Spawns At</div>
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
    <div class="mb-1 text-sm font-medium text-muted-foreground">
      Drops{monster.isHunt ? " at 0% Hunting" : ""}
    </div>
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
    <div class="mb-1 text-sm font-medium text-muted-foreground">Reset By</div>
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
