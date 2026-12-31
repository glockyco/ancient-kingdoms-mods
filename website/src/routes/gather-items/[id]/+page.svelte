<script lang="ts">
  import { resourceTopic } from "#lib/constants/resource-types.ts";
  import { IconBadge } from "#lib/components/ui/icon-badge/index.ts";
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import { getSuccessChanceColor } from "#lib/utils/success-chance.ts";
  import SteppedSelect from "#lib/components/SteppedSelect.svelte";
  import {
    DataTable,
    type ColumnDef,
    type Cell,
    type Row,
    type Header,
  } from "#lib/components/ui/data-table/index.ts";
  import PageFrame from "#lib/components/page/PageFrame.svelte";
  import PageHeader from "#lib/components/page/PageHeader.svelte";
  import PageSection from "#lib/components/page/PageSection.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import ObtainabilityTree from "#lib/components/ObtainabilityTree.svelte";
  import { calculateMethodProbabilities } from "#lib/acquisition/rules.ts";
  import {
    gatheringPercent,
    minimumSkill,
    skillNeed,
    type GatheringSkill,
  } from "#lib/utils/gathering-odds.ts";
  import { commonItemProbability } from "#lib/utils/primary-rewards.ts";
  import type {
    GatheringResourceDrop,
    GatheringResourceSpawn,
  } from "#lib/types/gather-items.ts";
  import {
    formatDuration,
    formatNumber,
    getQualityTextColorClass,
    formatRange,
  } from "#lib/utils/format.ts";
  import {
    fishFallbackPoolForSpotTier,
    fishingMasteryGainChance,
    fishingMasteryGainRange,
    fishingSpotSuccessChance,
    type FishPoolItem,
  } from "#lib/utils/fishing.ts";
  import {
    PROFESSION_MECHANICS,
    isEffortlessAtTier,
    linearProcChance,
    rawTierSuccessChance,
    skillGainChance,
  } from "#lib/data/professions/mechanics.ts";
  import { rawMiningSuccessChance } from "#lib/utils/mining.ts";
  import { QUALITY_NAMES } from "#lib/constants/quality.ts";
  import { resourceProfessions } from "#lib/data/professions/resource-links.ts";
  import { untrack } from "svelte";
  import { SvelteMap, SvelteSet } from "svelte/reactivity";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();
  let selectedFishingSpotVariantIndex = $state(
    untrack(() => data.selectedFishingSpotVariantIndex ?? 0),
  );
  const selectedFishingSpotVariant = $derived(
    data.fishingSpotVariants[selectedFishingSpotVariantIndex],
  );
  const resource = $derived(
    selectedFishingSpotVariant?.resource ?? data.resource,
  );
  const drops = $derived(selectedFishingSpotVariant?.drops ?? data.drops);
  const spawns = $derived(selectedFishingSpotVariant?.spawns ?? data.spawns);
  const displaySpawns = $derived.by(() => {
    if (!resource.is_fishing_spot || data.fishingSpotVariants.length === 0) {
      return spawns;
    }

    const spawnsByZone = new SvelteMap<string, GatheringResourceSpawn>();
    for (const variant of data.fishingSpotVariants) {
      for (const spawn of variant.spawns) {
        const existing = spawnsByZone.get(spawn.zone_id);
        if (existing) {
          existing.spawn_count += spawn.spawn_count;
        } else {
          spawnsByZone.set(spawn.zone_id, { ...spawn });
        }
      }
    }

    return Array.from(spawnsByZone.values()).sort(
      (a, b) =>
        b.spawn_count - a.spawn_count || a.zone_name.localeCompare(b.zone_name),
    );
  });

  // Roman numerals for tier display
  const romanNumerals = ["I", "II", "III", "IV", "V"];

  type FishingSpotVariant = PageData["fishingSpotVariants"][number];

  function formatZoneList(spawns: GatheringResourceSpawn[]): string {
    return spawns.map((spawn) => spawn.zone_name).join(", ");
  }

  function formatFishingSpotVariant(
    variant: FishingSpotVariant,
    index: number,
  ): string {
    return `Spot ${index + 1}: ${variant.resource.name} (Tier ${
      romanNumerals[variant.resource.level] ?? variant.resource.level
    }) — ${formatZoneList(variant.spawns)}`;
  }
  // Type colors for badges

  function selectFishingSpotVariant(index: number): void {
    selectedFishingSpotVariantIndex = Math.min(
      data.fishingSpotVariants.length - 1,
      Math.max(0, index),
    );
  }
  // Get type string from resource flags
  function getResourceType(resource: {
    is_plant: boolean;
    is_fishing_spot: boolean;
    is_mineral: boolean;
    is_radiant_spark: boolean;
  }): string {
    if (resource.is_fishing_spot) return "Fishing Spot";
    if (resource.is_plant) return "Plant";
    if (resource.is_mineral) return "Mineral";
    if (resource.is_radiant_spark) return "Radiant Spark";
    return "Other";
  }

  // Derive display values
  const resourceType = $derived(getResourceType(resource));

  function gatheringSkill(of: typeof resource): GatheringSkill | null {
    if (of.is_plant) return "herbalism";
    if (of.is_mineral) return "mining";
    return of.is_fishing_spot ? "fishing" : null;
  }
  const skill = $derived(gatheringSkill(resource));

  // The slider starts where the page's resource first accepts an attempt with
  // the tool the page starts with.
  let skillLevel = $derived.by(() => {
    const first = gatheringSkill(data.resource);
    return first
      ? minimumSkill(first, data.resource.level, data.rods[0]?.quality)
      : 0;
  });
  let pickaxeQuality = $state(0);
  // Source: server-scripts/Utils.cs:GetSuccessProbMining — a pickaxe's miningSuccessBonus adds to the chance.
  const pickaxeBonus = $derived(
    data.pickaxes.find((pickaxe) => pickaxe.quality === pickaxeQuality)
      ?.success_bonus ?? 0,
  );
  let selectedCostumeIds = new SvelteSet<string>();
  let selectedRodId = $state(untrack(() => data.rods[0]?.item_id ?? ""));
  const selectedRod = $derived(
    data.rods.find((rod) => rod.item_id === selectedRodId) ?? data.rods[0],
  );
  const selectedRodQuality = $derived(selectedRod?.quality ?? 0);
  const selectedRodIndex = $derived(
    Math.max(
      0,
      data.rods.findIndex((rod) => rod.item_id === selectedRodId),
    ),
  );

  function selectRod(index: number): void {
    const clamped = Math.min(data.rods.length - 1, Math.max(0, index));
    selectedRodId = data.rods[clamped]?.item_id ?? selectedRodId;
  }

  const fishermanCostumePieces = $derived(selectedCostumeIds.size);

  const successChance = $derived.by(() => {
    if (resource.is_plant) {
      return (
        rawTierSuccessChance(
          PROFESSION_MECHANICS.herbalism.success,
          resource.level,
          skillLevel,
        ) * 100
      );
    } else if (resource.is_mineral) {
      return (
        rawMiningSuccessChance(
          resource.level,
          pickaxeQuality,
          skillLevel,
          pickaxeBonus,
        ) * 100
      );
    } else if (resource.is_fishing_spot) {
      return (
        fishingSpotSuccessChance({
          rodQuality: selectedRodQuality,
          fishingPercent: skillLevel,
          spotTier: resource.level,
        }) * 100
      );
    }
    return 0;
  });

  const toolQuality = $derived(
    resource.is_fishing_spot ? selectedRodQuality : pickaxeQuality,
  );
  const requiredSkill = $derived(
    skill ? minimumSkill(skill, resource.level, toolQuality, pickaxeBonus) : 0,
  );
  const canAttempt = $derived(skillLevel >= requiredSkill);
  const need = $derived(
    skill ? skillNeed(skill, requiredSkill, toolQuality) : "",
  );

  const effortless = $derived.by(() => {
    if (resource.is_radiant_spark) return false;
    const thresholds = resource.is_plant
      ? PROFESSION_MECHANICS.herbalism.effortless
      : resource.is_mineral
        ? PROFESSION_MECHANICS.mining.effortless
        : PROFESSION_MECHANICS.fishing.effortless;
    return isEffortlessAtTier(thresholds, resource.level, skillLevel);
  });

  const gatheringSkillGainRule = $derived(
    resource.is_plant
      ? PROFESSION_MECHANICS.herbalism.skillGain
      : resource.is_mineral
        ? PROFESSION_MECHANICS.mining.skillGain
        : PROFESSION_MECHANICS.radiant_seeker.skillGain,
  );
  const gatheringSkillGainChance = $derived(
    !canAttempt || skillLevel >= 100 || effortless
      ? 0
      : skillGainChance(gatheringSkillGainRule, skillLevel) * 100,
  );
  const radiantAetherChance = $derived(
    linearProcChance(
      PROFESSION_MECHANICS.radiant_seeker.procChance,
      skillLevel,
    ) * 100,
  );

  const fishingMasteryProcChance = $derived(
    resource.is_fishing_spot
      ? fishingSpotSuccessChance({
          rodQuality: selectedRodQuality,
          fishingPercent: skillLevel,
          spotTier: resource.level,
        }) *
          fishingMasteryGainChance({
            fishingPercent: skillLevel,
            spotTier: resource.level,
          }) *
          100
      : 0,
  );

  const fishingMasteryGain = $derived(
    fishingMasteryGainRange(successChance / 100),
  );

  const skillGain = $derived.by(() => {
    if (!canAttempt) return [0, 0];
    if (resource.is_fishing_spot) {
      return [fishingMasteryGain.min, fishingMasteryGain.max];
    }
    const success = resource.is_radiant_spark ? 1 : successChance / 100;
    if (success <= 0) return [0, 0];
    const { range, divisor } = gatheringSkillGainRule;
    return [
      (range[0] / (success * divisor)) * 100,
      (range[1] / (success * divisor)) * 100,
    ];
  });

  const nonTrashDrops = $derived(
    drops.filter((item: GatheringResourceDrop) => !item.is_fishing_trash),
  );

  const fishPoolsByQuality = $derived.by(() => {
    const pools: Record<number, FishPoolItem[]> = {};
    for (const [quality, fish] of Object.entries(data.fishPoolsByQuality)) {
      pools[Number(quality)] = fish.map((entry) => ({
        itemId: entry.item_id,
        itemName: entry.item_name,
        quality: entry.quality,
        tooltipHtml: entry.tooltip_html,
      }));
    }
    return pools;
  });

  const fallbackFish = $derived(
    resource.is_fishing_spot
      ? fishFallbackPoolForSpotTier(resource.level, fishPoolsByQuality)
      : [],
  );

  const enteredAcquisitionMethods = $derived(
    data.acquisitionMethods
      .filter((method) => method.detail.resource_id === resource.id)
      .map((method) => ({
        ...method,
        probabilityResults: calculateMethodProbabilities(
          data.acquisitionRows,
          data.acquisitionRows.methods.find(
            (row) => row.id === method.methodId,
          )!,
          method.detail,
          {
            assumptions: {
              scenario: "entered",
              questNeed: "none",
              fatecharm: false,
              treasureHunter: 0,
              professionFraction: skillLevel / 100,
              toolQuality: resource.is_fishing_spot
                ? selectedRod
                  ? selectedRodQuality
                  : null
                : resource.is_mineral
                  ? pickaxeQuality
                  : null,
              toolSuccessBonus: resource.is_mineral ? pickaxeBonus : 0,
              costumePieces: fishermanCostumePieces,
            },
          },
        ),
      })),
  );
  const rewardDrops = $derived.by(() => {
    if (!resource.is_fishing_spot || fallbackFish.length === 0) return drops;
    const fallbackRows: GatheringResourceDrop[] = fallbackFish
      .filter(
        (fish) => !nonTrashDrops.some((drop) => drop.item_id === fish.itemId),
      )
      .sort((a, b) => b.quality - a.quality)
      .map((fish) => ({
        item_id: fish.itemId,
        item_name: fish.itemName,
        quality: fish.quality,
        drop_rate: 0,
        actual_drop_chance: null,
        is_fishing_trash: false,
        is_fallback_fish: true,
      }));
    return [
      ...nonTrashDrops,
      ...fallbackRows,
      ...drops.filter((item: GatheringResourceDrop) => item.is_fishing_trash),
    ];
  });

  const hasHarvestRoll = $derived(
    enteredAcquisitionMethods.some(
      (m) => m.ruleId === "mining" || m.ruleId === "herbalism",
    ),
  );
  function rewardChance(id: string) {
    return commonItemProbability(
      enteredAcquisitionMethods,
      id,
      "successful_gather",
    );
  }
  function getDisplayedDropChance(drop: GatheringResourceDrop): number | null {
    if (!canAttempt) return null;
    return commonItemProbability(
      enteredAcquisitionMethods,
      drop.item_id,
      resource.is_fishing_spot ? "cast" : "attempt",
    );
  }

  const dropColumns = $derived([
    {
      accessorKey: "item_name",
      header: "Item",
      minSize: 300,
    },
    {
      id: "drop_rate",
      accessorFn: (drop) => getDisplayedDropChance(drop),
      sortFn: "basic",
      header: resource.is_fishing_spot ? "Per Cast" : "Per Attempt",
      meta: { wrapHeader: true },
      size: 140,
    },
    ...(hasHarvestRoll
      ? [
          {
            id: "reward",
            accessorFn: (drop: GatheringResourceDrop) =>
              rewardChance(drop.item_id),
            header: "On Success",
            meta: { wrapHeader: true },
            size: 140,
          },
        ]
      : []),
  ] satisfies ColumnDef<GatheringResourceDrop>[]);

  // Spawn location columns
  const spawnColumns: ColumnDef<GatheringResourceSpawn>[] = [
    {
      accessorKey: "zone_name",
      header: "Zone",
      minSize: 200,
    },
    {
      accessorKey: "spawn_count",
      header: "Spawns",
      size: 120,
    },
  ];

  function toggleCostume(itemId: string, checked: boolean) {
    if (checked) selectedCostumeIds.add(itemId);
    else selectedCostumeIds.delete(itemId);
  }
</script>

{#snippet renderDropCell({
  cell,
  row,
}: {
  cell: Cell<GatheringResourceDrop, unknown>;
  row: Row<GatheringResourceDrop>;
})}
  {#if cell.column.id === "item_name"}
    {@const item = data.itemLinks[row.original.item_id]}
    <ItemLink
      itemId={row.original.item_id}
      itemName={row.original.item_name}
      quality={row.original.quality}
      colorClass={getQualityTextColorClass(row.original.quality ?? 0)}
      tooltipHtml={item.tooltipHtml}
      imageAvailable={item.imagePath}
      variant="reference"
      fallback="item"
    />
  {:else if cell.column.id === "drop_rate"}
    <span class="ml-auto">
      {canAttempt
        ? gatheringPercent(getDisplayedDropChance(row.original))
        : "0.0%"}
    </span>
  {:else if cell.column.id === "reward"}
    <span class="ml-auto">
      {gatheringPercent(rewardChance(row.original.item_id))}
    </span>
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderDropHeader({
  header,
}: {
  header: Header<GatheringResourceDrop, unknown>;
})}
  {#if header.id === "drop_rate" || header.id === "reward"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderSpawnCell({
  cell,
  row,
}: {
  cell: Cell<GatheringResourceSpawn, unknown>;
  row: Row<GatheringResourceSpawn>;
})}
  {#if cell.column.id === "zone_name"}
    <a href="/zones/{row.original.zone_id}" class="reference-link">
      {row.original.zone_name}
    </a>
  {:else if cell.column.id === "spawn_count"}
    <span class="ml-auto">{formatNumber(row.original.spawn_count)}</span>
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderSpawnHeader({
  header,
}: {
  header: Header<GatheringResourceSpawn, unknown>;
})}
  {#if header.id === "spawn_count"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet harvestRollNote()}
  <p>
    "Per attempt" is your chance to get the item each time you try with your
    chosen skill{resource.is_mineral ? " and pickaxe" : ""}. "On success" is
    your chance to get it if the harvest succeeds.
  </p>
{/snippet}

<Seo
  title={data.title}
  description={data.description}
  path={`/gather-items/${resource.id}`}
/>

<PageFrame
  breadcrumb={[
    { label: "Home", href: "/" },
    { label: "Gathering Resources", href: "/gather-items" },
    { label: resource.name },
  ]}
>
  <PageHeader title={resource.name} map={{ type: "resource", id: resource.id }}>
    {#snippet badges()}
      <IconBadge topic={resourceTopic(resourceType)}>{resourceType}</IconBadge>
      {#each resourceProfessions(resource) as profession (profession.id)}
        <a
          href="/professions/{profession.id}"
          class="reference-link inline-flex items-center gap-1.5 text-sm"
        >
          {#if profession.id === "fishing"}<TopicIcon
              topic="fishing"
              class="h-4 w-4"
            />{/if}
          {profession.name}
        </a>
      {/each}
    {/snippet}
    {#snippet facts()}
      {#if resource.level >= 0 && resource.level < romanNumerals.length}
        <span>Tier {romanNumerals[resource.level]}</span>
      {:else if resource.level > 0}
        <span>Tier {resource.level}</span>
      {/if}
      {#if resource.is_radiant_spark}
        <span>Respawn: {formatRange("1m40s", "1h")} (random)</span>
      {:else if resource.is_mineral && resource.respawn_time > 0}
        <span>
          Respawn: {formatRange(
            formatDuration(Math.floor(resource.respawn_time / 2)),
            formatDuration(resource.respawn_time),
          )}
        </span>
      {:else if resource.respawn_time > 0}
        <span>Respawn: {formatDuration(resource.respawn_time)}</span>
      {/if}
      {#if resource.gathering_exp && resource.gathering_exp > 0}
        <span>
          Gathering XP: <MechanicsLink section="experience">
            {formatNumber(resource.gathering_exp)}
          </MechanicsLink>
        </span>
      {/if}
    {/snippet}
  </PageHeader>

  <!-- Spawn Locations -->
  {#if displaySpawns.length > 0}
    <PageSection topic="place" title="Spawns">
      <DataTable
        data={displaySpawns}
        columns={spawnColumns}
        renderCell={renderSpawnCell}
        renderHeader={renderSpawnHeader}
        initialSorting={[{ id: "spawn_count", desc: true }]}
        urlKey="gather-{resource.id}-spawns"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </PageSection>
  {/if}

  <!-- Gather Chance Calculator (for plants, minerals, fishing spots, and radiant sparks) -->
  {#if resource.is_plant || resource.is_mineral || resource.is_fishing_spot || resource.is_radiant_spark}
    {@const skillName = resource.is_plant
      ? "Herbalism"
      : resource.is_mineral
        ? "Mining"
        : resource.is_fishing_spot
          ? "Fishing"
          : "Radiant Seeker"}
    <PageSection topic="chance" title="Gather Chance" boxed>
      <div class="space-y-4">
        <div class="space-y-3">
          <!-- On phones the label takes its own line, so the slider and its value fit. -->
          <div
            class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 sm:flex sm:gap-4"
          >
            <label for="skill-slider" class="col-span-2 sm:w-40 sm:shrink-0">
              {skillName} Skill:
            </label>
            <input
              id="skill-slider"
              type="range"
              min="0"
              max="100"
              step="1"
              bind:value={skillLevel}
              class="h-2 w-full min-w-0 flex-1 cursor-pointer appearance-none rounded-lg bg-muted accent-primary"
            />
            <span class="font-mono w-24 text-right">{skillLevel}%</span>
          </div>

          {#if resource.is_mineral}
            <div
              class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 sm:flex sm:gap-4"
            >
              <label
                for="pickaxe-slider"
                class="col-span-2 sm:w-40 sm:shrink-0"
              >
                Pickaxe Quality:
              </label>
              <input
                id="pickaxe-slider"
                type="range"
                min="0"
                max="4"
                step="1"
                bind:value={pickaxeQuality}
                class="h-2 w-full min-w-0 flex-1 cursor-pointer appearance-none rounded-lg bg-muted accent-primary"
              />
              <span class="font-mono w-24 text-right">
                {QUALITY_NAMES[pickaxeQuality]}
              </span>
            </div>
          {/if}
        </div>

        <div class="grid grid-cols-2 md:grid-cols-3 gap-4 pt-2">
          {#if resource.is_radiant_spark}
            <div>
              <div class="text-sm text-muted-foreground">
                Radiant Aether Chance
              </div>
              <div
                class="font-mono font-medium {getSuccessChanceColor(
                  radiantAetherChance,
                )}"
              >
                {radiantAetherChance.toFixed(1)}%
              </div>
            </div>
          {:else}
            <div>
              <!-- Source: server-scripts/GatherItem.cs:OnInteractFishServer — the initial roll is a bite, not a guaranteed fish. -->
              <div class="text-sm text-muted-foreground">
                {resource.is_fishing_spot
                  ? "Bite Chance per Cast"
                  : "Success Chance"}
              </div>
              <div
                class="font-mono font-medium {getSuccessChanceColor(
                  successChance,
                )}"
              >
                {#if canAttempt}
                  {successChance.toFixed(0)}%
                {:else}
                  <span class="text-sm">{need}</span>
                {/if}
              </div>
            </div>
          {/if}
          <div>
            <div class="text-sm text-muted-foreground">
              {resource.is_fishing_spot
                ? "Fishing Gain Chance per Cast"
                : "Skill Gain Chance After Gathering"}
            </div>
            <div class="font-mono font-medium">
              {resource.is_fishing_spot
                ? fishingMasteryProcChance.toFixed(0)
                : gatheringSkillGainChance.toFixed(0)}%
            </div>
          </div>
          <div>
            <div class="text-sm text-muted-foreground">
              {resource.is_fishing_spot
                ? "Fishing Gain per Increase"
                : "Skill Gain Amount"}
            </div>
            <div class="font-mono">
              {#if !canAttempt || effortless || skillLevel >= 100}
                <span class="text-muted-foreground">—</span>
              {:else if resource.is_radiant_spark}
                {formatRange(
                  `${skillGain[0].toFixed(2)}%`,
                  `${skillGain[1].toFixed(2)}%`,
                )}
                <span class="text-muted-foreground text-sm">(fixed)</span>
              {:else if successChance > 0}
                {formatRange(
                  `${skillGain[0].toFixed(2)}%`,
                  `${skillGain[1].toFixed(2)}%`,
                )}
              {:else}
                <span class="text-muted-foreground">—</span>
              {/if}
            </div>
          </div>
        </div>
      </div>
    </PageSection>
  {/if}

  <!-- Requirements -->
  {#if resource.tool_required_id}
    {@const tool = data.itemLinks[resource.tool_required_id]}
    <PageSection topic="requirement" title="Key" boxed>
      <ItemLink
        itemId={resource.tool_required_id}
        itemName={resource.tool_required_name ?? resource.tool_required_id}
        quality={tool.quality}
        tooltipHtml={tool.tooltipHtml}
        imageAvailable={tool.imagePath}
        variant="reference"
        fallback="item"
      />
    </PageSection>

    <!-- How to Obtain Requirement -->
    {#if data.toolObtainabilityTree}
      <PageSection topic="source" title="How to Obtain Key" boxed>
        <div class="bg-background rounded-md p-4 border overflow-x-auto">
          <div class="w-fit pr-2">
            <ObtainabilityTree
              node={data.toolObtainabilityTree}
              hideRootLink={true}
            />
          </div>
        </div>
      </PageSection>
    {/if}
  {/if}

  <!-- Rewards -->
  {#if resource.item_reward_id || drops.length > 0}
    <PageSection
      topic="item"
      title="Rewards"
      description={hasHarvestRoll ? harvestRollNote : undefined}
    >
      {#if resource.is_fishing_spot}
        <div class="space-y-3 rounded-lg border bg-muted/30 p-4">
          {#if data.fishingSpotVariants.length > 1}
            <SteppedSelect
              id="fishing-spot-variant"
              label="Fishing Spot"
              bind:value={selectedFishingSpotVariantIndex}
              index={selectedFishingSpotVariantIndex}
              count={data.fishingSpotVariants.length}
              onselectindex={selectFishingSpotVariant}
            >
              {#each data.fishingSpotVariants as variant, index (variant.resource.id)}
                <option value={index}>
                  {formatFishingSpotVariant(variant, index)}
                </option>
              {/each}
            </SteppedSelect>
          {/if}

          {#if data.rods.length > 0}
            <SteppedSelect
              label="Fishing Rod"
              bind:value={selectedRodId}
              index={selectedRodIndex}
              count={data.rods.length}
              onselectindex={selectRod}
            >
              {#each data.rods as rod (rod.item_id)}
                <option value={rod.item_id}>{rod.item_name}</option>
              {/each}
            </SteppedSelect>
          {/if}

          <div class="grid gap-2 sm:grid-cols-3">
            {#each data.fishermanSetPieces as piece (piece.itemId)}
              {@const item = data.itemLinks[piece.itemId]}
              <div
                class="flex items-center gap-2 rounded-md border bg-background p-2"
              >
                <input
                  type="checkbox"
                  aria-label={piece.itemName}
                  checked={selectedCostumeIds.has(piece.itemId)}
                  onchange={(event) =>
                    toggleCostume(
                      piece.itemId,
                      (event.currentTarget as HTMLInputElement).checked,
                    )}
                  class="h-4 w-4 rounded border-border accent-primary"
                />
                <ItemLink
                  itemId={piece.itemId}
                  itemName={piece.itemName}
                  quality={item.quality}
                  tooltipHtml={item.tooltipHtml}
                  imageAvailable={item.imagePath}
                  variant="reference"
                  fallback="item"
                />
              </div>
            {/each}
          </div>
        </div>
      {/if}
      {#if resource.item_reward_id}
        {@const reward = data.itemLinks[resource.item_reward_id]}
        <div class="rounded-lg border bg-muted/30 p-4">
          <div class="flex items-center gap-1">
            <ItemLink
              itemId={resource.item_reward_id}
              itemName={resource.item_reward_name ?? resource.item_reward_id}
              quality={reward.quality}
              tooltipHtml={reward.tooltipHtml}
              imageAvailable={reward.imagePath}
              variant="reference"
              fallback="item"
            />
            {#if resource.item_reward_amount > 1}
              <span class="text-muted-foreground">
                ×{formatRange(1, resource.item_reward_amount)}
              </span>
            {:else}
              <span class="text-muted-foreground">×1</span>
            {/if}
          </div>
          {#if data.harvestAmounts.length > 0}
            <p class="mt-1 text-sm text-muted-foreground">
              The amount depends on the spawn:
              {#each data.harvestAmounts as { max, spawn_count }, index (max)}{index >
                0
                  ? ", "
                  : ""}{max > 1 ? formatRange(1, max) : 1} at {spawn_count}
                {spawn_count === 1 ? "spawn" : "spawns"}{/each}.
            </p>
          {/if}
          {#if hasHarvestRoll}
            <p class="mt-1 text-sm">
              {canAttempt
                ? gatheringPercent(
                    commonItemProbability(
                      enteredAcquisitionMethods,
                      resource.item_reward_id,
                      "attempt",
                    ),
                  ) + " per attempt"
                : need} ·
              {gatheringPercent(rewardChance(resource.item_reward_id))} on success
            </p>
          {/if}
          {#if data.questRewardOdds}
            <p class="mt-1 text-sm">{data.questRewardOdds}</p>
          {/if}
        </div>
      {/if}

      {#if rewardDrops.length > 0}
        <DataTable
          data={rewardDrops}
          columns={dropColumns}
          renderCell={renderDropCell}
          renderHeader={renderDropHeader}
          initialSorting={resource.is_fishing_spot
            ? []
            : [{ id: "drop_rate", desc: true }]}
          urlKey="gather-{resource.id}-drops"
          pageSize={10}
          zebraStripe={true}
          class="bg-muted/30"
        />
      {/if}
    </PageSection>
  {/if}

  <!-- Lore -->
  {#if resource.description}
    <PageSection topic="lore" title="Lore" boxed>
      <p class="whitespace-pre-wrap italic text-muted-foreground">
        {resource.description}
      </p>
    </PageSection>
  {/if}
</PageFrame>
