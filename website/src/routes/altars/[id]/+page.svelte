<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import { Badge } from "#lib/components/ui/badge/index.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import { achievementAnchor } from "#lib/data/achievements/relationships.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
  import {
    formatDuration,
    formatNumber,
    formatPercent as formatFraction,
  } from "#lib/utils/format.ts";
  import type { AltarWave } from "#lib/types/altars.ts";
  import {
    altarVeteranLevelBonus,
    formatAltarRequirement,
  } from "#lib/calculation/altar.ts";
  import MapPin from "@lucide/svelte/icons/map-pin";
  import Swords from "@lucide/svelte/icons/swords";
  import Gift from "@lucide/svelte/icons/gift";
  import Skull from "@lucide/svelte/icons/skull";
  import Package from "@lucide/svelte/icons/package";
  import Timer from "@lucide/svelte/icons/timer";
  import Users from "@lucide/svelte/icons/users";
  import Crown from "@lucide/svelte/icons/crown";
  import Shield from "@lucide/svelte/icons/shield";
  import MonsterTypeIcon from "#lib/components/MonsterTypeIcon.svelte";

  let { data } = $props();

  // Determine if this is a forgotten altar (has tiered rewards)
  const isForgotten = $derived(data.altar.type === "forgotten");

  // Veteran scaling state (only used for Forgotten Altars)
  // Start at the altar's minimum level requirement (capture initial value only)
  let playerLevel = $state((() => data.altar.minLevelRequired || 30)());
  let veteranPoints = $state(0);

  const veteranBonus = $derived(altarVeteranLevelBonus(veteranPoints));
  const effectiveLevel = $derived(playerLevel + veteranBonus);
  const levelAdjustment = $derived(effectiveLevel - 30);

  // Calculate scaled monster level
  function getScaledLevel(baseLevel: number): number {
    return baseLevel + levelAdjustment;
  }

  // Group monsters in each wave by ID (count duplicates)
  function getWaveMonsterCounts(wave: AltarWave) {
    const counts: Record<
      string,
      {
        monsterId: string;
        monsterName: string;
        baseLevel: number;
        count: number;
        isBoss: boolean;
        isFabled: boolean;
        isElite: boolean;
      }
    > = {};
    for (const m of wave.monsters) {
      const existing = counts[m.monster_id];
      if (existing) {
        existing.count++;
      } else {
        counts[m.monster_id] = {
          monsterId: m.monster_id,
          monsterName: m.monster_name,
          baseLevel: m.base_level,
          count: 1,
          isBoss: m.is_boss,
          isFabled: m.is_fabled,
          isElite: m.is_elite,
        };
      }
    }
    return Object.values(counts);
  }

  // Format wave timing info based on wave position and requirements
  function getWaveTimingInfo(
    wave: AltarWave,
    isLastWave: boolean,
  ): { label: string; icon: typeof Timer } | null {
    if (wave.seconds_to_complete_wave <= 0) return null;

    if (isLastWave) {
      return {
        label: `${formatDuration(wave.seconds_to_complete_wave)} to Defeat Boss`,
        icon: Timer,
      };
    } else if (wave.require_all_monsters_cleared) {
      // Don't show timing - "Must clear all monsters" already indicates the requirement
      return null;
    } else {
      return {
        label: `${formatDuration(wave.seconds_to_complete_wave)} Until Next Wave`,
        icon: Timer,
      };
    }
  }
  function compactRewardTier(
    tier: (typeof data.rewards)[number]["tier"],
  ): string {
    return formatAltarRequirement(tier, data.altar, data.maxLevel)
      .replace("Below level ", "Lv < ")
      .replaceAll("Level ", "Lv ")
      .replace(" or more veteran points", "+")
      .replace(" veteran points", "")
      .replace(", ", ", Vet ");
  }
  function formatPercent(
    value: number,
    options: Parameters<typeof formatFraction>[1] = {
      decimals: 1,
      trailingZeros: true,
    },
  ): string {
    return formatFraction(value, options);
  }
</script>

<Seo
  title={detailTitle(data.altar.name, { zone: data.altar.zoneName })}
  description={data.description}
  path={`/altars/${data.altar.id}`}
/>

<div class="container mx-auto p-8 space-y-6 max-w-5xl">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Altars", href: "/altars" },
      { label: data.altar.name },
    ]}
  />

  <!-- Header -->
  <div class="flex items-center gap-3 flex-wrap">
    <h1 class="text-3xl font-bold">{data.altar.name}</h1>
    <MapLink entityId={data.altar.id} entityType="altar" />
    <Badge
      class={isForgotten
        ? "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
        : "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"}
    >
      {isForgotten ? "Forgotten Altar" : "Avatar Altar"}
    </Badge>
    {#if data.altar.minLevelRequired > 0}
      <Badge
        class="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
      >
        Level {data.altar.minLevelRequired}+
      </Badge>
    {/if}
    {#if isForgotten && data.altar.usesVeteranScaling}
      <Badge
        class="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
      >
        Level Scaling
      </Badge>
    {/if}
  </div>

  <!-- Overview Section -->
  <section>
    <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
      <MapPin class="h-5 w-5 text-blue-500" />
      Overview
    </h2>
    <Card.Root class="bg-muted/30">
      <Card.Content class="space-y-3">
        <!-- Zone -->
        <div class="flex justify-between">
          <span class="text-muted-foreground">Zone</span>
          <a href="/zones/{data.altar.zoneId}" class="reference-link">
            {data.altar.zoneName}
            {#if data.altar.subZoneName}
              <span class="text-muted-foreground">
                ({data.altar.subZoneName})
              </span>
            {/if}
          </a>
        </div>

        <!-- Activation Item -->
        {#if data.altar.requiredActivationItemId && data.altar.requiredActivationItemName}
          <div class="flex justify-between items-center">
            <span class="text-muted-foreground">Activation Item</span>
            <ItemLink
              itemId={data.altar.requiredActivationItemId}
              itemName={data.altar.requiredActivationItemName}
              quality={data.altar.activationItemQuality}
              tooltipHtml={data.altar.activationItemTooltipHtml}
              imageAvailable={data.itemIconPaths[
                data.altar.requiredActivationItemId
              ]}
              variant="reference"
              fallback={Package}
            />
          </div>
        {/if}

        <!-- Wave Count -->
        <div class="flex justify-between">
          <span class="text-muted-foreground">Waves</span>
          <span>{formatNumber(data.altar.totalWaves)}</span>
        </div>

        <!-- Event Radius -->
        <div class="flex justify-between">
          <span class="text-muted-foreground">Event Radius</span>
          <span>
            {formatNumber(data.altar.radiusEvent, { decimals: 20 })} yd
          </span>
        </div>

        <!-- Init Message -->
        {#if data.altar.initEventMessage}
          <div class="pt-3 border-t">
            <p class="text-sm text-muted-foreground mb-1">
              When the event starts:
            </p>
            <p class="italic">"{data.altar.initEventMessage}"</p>
          </div>
        {/if}
      </Card.Content>
    </Card.Root>
  </section>

  <!-- Veteran Scaling Preview (Forgotten Altars only) -->
  {#if isForgotten && data.altar.usesVeteranScaling}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Users class="h-5 w-5 text-green-500" />
        Level Scaling
      </h2>
      <Card.Root class="bg-muted/30">
        <Card.Content class="space-y-4">
          <!-- Source: server-scripts/DefaultEvent.cs:209-217 — each monster level is its base level + player level + Mathf.RoundToInt(total veteran points / 40) - 30 -->
          <p class="text-muted-foreground">
            Each monster's level is its base level plus your level, plus one
            level for every 40 veteran points you have earned, rounded, minus
            30.
          </p>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="player-level" class="flex justify-between mb-2">
                <span>Player Level</span>
                <span class="font-medium">{playerLevel}</span>
              </label>
              <input
                id="player-level"
                type="range"
                min={data.altar.minLevelRequired || 1}
                max="50"
                bind:value={playerLevel}
                class="w-full accent-positive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-visible"
              />
            </div>
            <div>
              <label for="veteran-points" class="flex justify-between mb-2">
                <span>Veteran Points</span>
                <span class="font-medium">{veteranPoints}</span>
              </label>
              <input
                id="veteran-points"
                type="range"
                min="0"
                max="200"
                bind:value={veteranPoints}
                class="w-full accent-positive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-visible"
              />
            </div>
          </div>
          <div
            class="flex flex-col gap-2 p-3 rounded-lg bg-background/50 border text-sm sm:flex-row sm:items-center sm:gap-4"
          >
            <div>
              <span class="text-muted-foreground">Veteran Bonus:</span>
              <span class="font-medium ml-1">
                +{formatNumber(veteranBonus)}
              </span>
            </div>
            <div
              aria-hidden="true"
              class="hidden text-muted-foreground sm:block"
            >
              →
            </div>
            <div>
              <span class="text-muted-foreground">Effective Level:</span>
              <span class="font-medium ml-1 text-positive">
                {formatNumber(effectiveLevel)}
              </span>
            </div>
            <div
              aria-hidden="true"
              class="hidden text-muted-foreground sm:block"
            >
              →
            </div>
            <div>
              <span class="text-muted-foreground">Level Adjustment:</span>
              <span
                class="font-medium ml-1 {levelAdjustment >= 0
                  ? 'text-positive'
                  : 'text-negative'}"
              >
                {levelAdjustment >= 0 ? "+" : ""}{formatNumber(levelAdjustment)}
              </span>
            </div>
          </div>
        </Card.Content>
      </Card.Root>
    </section>
  {/if}

  <!-- Rewards Section (Forgotten Altars) -->
  {#if isForgotten && data.rewards.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Gift class="h-5 w-5 text-amber-500" />
        Tiered Rewards
      </h2>
      <Card.Root class="bg-muted/30">
        <Card.Content>
          <!-- Source: server-scripts/DefaultEvent.cs:229-239 — reward quality uses player level plus total veteran points, with thresholds at 40, 50, and 150 -->
          <p class="text-muted-foreground mb-4">
            Your level plus your total veteran points determines the reward:
            below 40 gives common, 40 - 49 magic, 50 - 149 epic, and 150 or more
            legendary.
          </p>
          <div class="grid gap-4 sm:grid-cols-2">
            {#each data.rewards as reward (reward.tier)}
              <div class="rounded-lg border p-4 bg-background/50">
                <div class="flex items-center justify-between mb-2">
                  <span class="font-medium capitalize">{reward.tier}</span>
                  <span class="text-sm text-muted-foreground">
                    {compactRewardTier(reward.tier)}
                  </span>
                </div>
                {#if reward.itemId && reward.itemName}
                  <div class="flex items-center justify-between">
                    <ItemLink
                      itemId={reward.itemId}
                      itemName={reward.itemName}
                      quality={reward.quality}
                      tooltipHtml={reward.tooltipHtml}
                      imageAvailable={data.itemIconPaths[reward.itemId]}
                      variant="reference"
                      fallback={Package}
                    />
                    {#if reward.dropRate !== null}
                      <span class="text-sm text-muted-foreground">
                        {formatPercent(reward.dropRate)}
                      </span>
                    {/if}
                  </div>
                {/if}
              </div>
            {/each}
          </div>
          {#each data.achievements as achievement (achievement.id)}
            <p class="mt-4 text-muted-foreground">
              Completing the event also unlocks the <a
                href="/achievements#{achievementAnchor(achievement.id)}"
                class="reference-link"
              >
                {achievement.name}
              </a> achievement.
            </p>
          {/each}
        </Card.Content>
      </Card.Root>
    </section>
  {/if}

  <!-- Boss Section -->
  {#if data.bosses.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        {#if isForgotten}
          <Shield class="h-5 w-5 text-purple-500" />
        {:else}
          <Crown class="h-5 w-5 text-cyan-500" />
        {/if}
        Boss
      </h2>
      <Card.Root class="bg-muted/30">
        <Card.Content>
          <div class="space-y-2">
            {#each data.bosses as boss (boss.monsterId)}
              <div
                class="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
              >
                <EntityLink
                  href="/monsters/{boss.monsterId}"
                  name={boss.monsterName}
                  domain="monster"
                  entityId={boss.monsterId}
                  imageKind="primary"
                  imageAvailable={data.monsterImagePaths[boss.monsterId]}
                  variant="reference"
                  fallback={Skull}
                  size={28}
                />
                <span
                  class="text-sm text-muted-foreground sm:shrink-0 sm:text-right"
                >
                  {#if isForgotten && data.altar.usesVeteranScaling}
                    Base Lv {boss.level} → Scaled Lv {getScaledLevel(
                      boss.level,
                    )}
                  {:else}
                    Level {boss.level}
                  {/if}
                </span>
              </div>
            {/each}
          </div>
        </Card.Content>
      </Card.Root>
    </section>
  {/if}

  <!-- Waves Section -->
  {#if data.waves.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Swords class="h-5 w-5 text-red-500" />
        Waves ({formatNumber(data.waves.length)})
      </h2>
      <Card.Root class="bg-muted/30">
        <Card.Content class="space-y-4">
          {#each data.waves as wave, index (wave.wave_number)}
            {@const isLastWave = index === data.waves.length - 1}
            {@const monsterCounts = getWaveMonsterCounts(wave)}
            {@const timingInfo = getWaveTimingInfo(wave, isLastWave)}
            <div class="rounded-lg border p-4 bg-background/50">
              <!-- Wave Header -->
              <div
                class="flex flex-wrap items-center justify-between gap-2 mb-3"
              >
                <h3 class="font-semibold flex items-center gap-2">
                  Wave {wave.wave_number + 1}
                  {#if isLastWave}
                    <Badge
                      class="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                    >
                      <Skull class="mr-1 h-3 w-3" />
                      Boss Wave
                    </Badge>
                  {/if}
                </h3>
                <div class="flex flex-wrap gap-3 text-sm text-muted-foreground">
                  {#if index > 0 && wave.seconds_before_start > 0}
                    <span class="flex items-center gap-1">
                      <Timer class="h-4 w-4" />
                      Starts after {formatDuration(wave.seconds_before_start)}
                    </span>
                  {/if}
                  {#if timingInfo}
                    {@const Icon = timingInfo.icon}
                    <span class="flex items-center gap-1">
                      <Icon class="h-4 w-4" />
                      {timingInfo.label}
                    </span>
                  {:else if wave.require_all_monsters_cleared && !isLastWave}
                    <span>
                      The next wave waits until you defeat every monster
                    </span>
                  {/if}
                </div>
              </div>

              <!-- Monster List -->
              {#if monsterCounts.length > 0}
                <div class="space-y-1">
                  {#each monsterCounts as monster (monster.monsterId)}
                    <div
                      class="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                    >
                      <div class="flex max-w-full items-center gap-1.5">
                        <span class="w-4 shrink-0">
                          <MonsterTypeIcon
                            isBoss={monster.isBoss}
                            isFabled={monster.isFabled}
                            isElite={monster.isElite}
                          />
                        </span>
                        <EntityLink
                          href="/monsters/{monster.monsterId}"
                          name={monster.monsterName}
                          domain="monster"
                          entityId={monster.monsterId}
                          imageKind="primary"
                          imageAvailable={data.monsterImagePaths[
                            monster.monsterId
                          ]}
                          variant="reference"
                          fallback={Skull}
                          size={28}
                        />
                        {#if monster.count > 1}
                          <span class="text-muted-foreground">
                            ×{formatNumber(monster.count)}
                          </span>
                        {/if}
                      </div>
                      <span
                        class="text-sm text-muted-foreground sm:shrink-0 sm:text-right"
                      >
                        {#if isForgotten && data.altar.usesVeteranScaling}
                          Base Lv {monster.baseLevel} → Scaled Lv {getScaledLevel(
                            monster.baseLevel,
                          )}
                        {:else}
                          Level {monster.baseLevel}
                        {/if}
                      </span>
                    </div>
                  {/each}
                </div>
              {/if}

              <!-- Messages -->
              {#if wave.init_wave_message || wave.finish_wave_message}
                <div class="mt-3 pt-3 border-t space-y-2">
                  {#if wave.init_wave_message}
                    <div>
                      <p class="text-sm text-muted-foreground">
                        When the wave starts:
                      </p>
                      <p class="italic">"{wave.init_wave_message}"</p>
                    </div>
                  {/if}
                  {#if wave.finish_wave_message}
                    <div>
                      <p class="text-sm text-muted-foreground">
                        When the wave ends:
                      </p>
                      <p class="italic">"{wave.finish_wave_message}"</p>
                    </div>
                  {/if}
                </div>
              {/if}

              <!-- Failure message (final wave only) -->
              {#if isLastWave}
                <div class="mt-3 pt-3 border-t">
                  <p class="text-sm text-muted-foreground">
                    When time runs out:
                  </p>
                  <p class="italic">
                    {#if isForgotten}
                      "The Forgotten Altar dims, its energies spent as the
                      monstrous horde fades into shadow..."
                    {:else}
                      "The tides of power surge, then fade. The Avatar's might
                      recedes, leaving only echoes of defeat..."
                    {/if}
                  </p>
                </div>
              {/if}
            </div>
          {/each}
        </Card.Content>
      </Card.Root>
    </section>
  {/if}
</div>
