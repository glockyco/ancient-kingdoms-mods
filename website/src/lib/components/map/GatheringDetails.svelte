<script lang="ts">
  import type { Snippet } from "svelte";
  import type { GatheringMapEntity } from "#lib/types/map.ts";
  import { loadGatheringPopupDetails } from "#lib/queries/popup.ts";
  import MapItemLink from "./MapItemLink.svelte";
  import DeferredDetails from "./DeferredDetails.svelte";
  import {
    gatheringLabel,
    gatheringRange,
    minimumSkill,
    skillNeed,
  } from "#lib/utils/gathering-odds.ts";
  import { FISHING_RANGE_ASSUMPTIONS } from "#lib/utils/fishing.ts";
  import {
    formatGatheringRespawn,
    formatRange,
    formatNumber,
    toRomanNumeral,
  } from "#lib/utils/format.ts";
  function getFallbackFishLabel(level: number): string {
    if (level <= 1) return "Tier I fallback fish";
    return `Tier ${formatRange("I", toRomanNumeral(level - 1))} fallback fish`;
  }

  let {
    gathering,
    name,
    zone,
    onSelectItem,
  }: {
    gathering: GatheringMapEntity;
    name: string;
    zone: Snippet;
    onSelectItem: (id: string) => void;
  } = $props();
</script>

<DeferredDetails
  id={gathering.id}
  {name}
  load={loadGatheringPopupDetails}
  itemIds={(details) => [
    ...details.drops.map((drop) => drop.itemId),
    ...(details.fishingOutcomes?.flatMap((outcome) =>
      outcome.itemId ? [outcome.itemId] : [],
    ) ?? []),
  ]}
>
  {#snippet children(gatheringDetails, isLoading, itemIconPaths)}
    {@render zone()}
    {#if gathering.type === "gathering_plant" || gathering.type === "gathering_mineral" || gathering.type === "gathering_fish"}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Tier</span>
        <span>{toRomanNumeral(gathering.level)}</span>
      </div>
    {/if}
    {#if gathering.type === "gathering_fish"}
      {@const skill = minimumSkill("fishing", gathering.level)}
      <div class="flex justify-between">
        <span class="text-muted-foreground">Tool</span>
        <span>Any Fishing Rod</span>
      </div>
      {#if skill > 0}
        <p class="text-muted-foreground">{skillNeed("fishing", skill)}</p>
      {/if}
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
          {formatGatheringRespawn(gathering.type, gathering.respawnTime)}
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
    {:else if gathering.type === "gathering_fish" && gatheringDetails?.fishingOutcomes?.length}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">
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
                  quality={outcome.quality}
                  class="min-w-0 truncate"
                  onSelect={onSelectItem}
                />
              {/if}
              <span class="shrink-0 whitespace-nowrap text-muted-foreground">
                {gatheringRange(outcome.dropRateMin, outcome.dropRateMax)}
              </span>
            </div>
          {/each}
          {#each gatheringDetails.fishingOutcomes.filter((o) => o.kind === "fallback_fish") as fallback (fallback.kind)}
            <div class="flex justify-between gap-3">
              <span class="text-muted-foreground">
                {getFallbackFishLabel(gathering.level)}
              </span>
              <span class="shrink-0 whitespace-nowrap text-muted-foreground">
                {gatheringRange(fallback.dropRateMin, fallback.dropRateMax)}
              </span>
            </div>
          {/each}
          {#each gatheringDetails.fishingOutcomes.filter((outcome) => outcome.kind === "trash" || outcome.kind === "escape" || outcome.kind === "no_catch") as outcome (outcome.kind)}
            <div class="flex justify-between gap-3">
              <span class="text-muted-foreground">{outcome.label}</span>
              <span class="shrink-0 whitespace-nowrap text-muted-foreground">
                {gatheringRange(outcome.dropRateMin, outcome.dropRateMax)}
              </span>
            </div>
          {/each}
        </div>
      </div>
      <p class="text-sm text-muted-foreground">{FISHING_RANGE_ASSUMPTIONS}</p>
    {:else if gatheringDetails && gatheringDetails.drops.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">Drops</div>
        <div class="max-h-48 space-y-0.5 overflow-y-auto pr-2">
          {#each gatheringDetails.drops as drop, i (i)}
            <div class="space-y-1 py-1 text-sm">
              <MapItemLink
                itemId={drop.itemId}
                itemName={drop.itemName}
                tooltipHtml={itemIconPaths ? drop.tooltipHtml : null}
                imageAvailable={itemIconPaths?.[drop.itemId]}
                quality={drop.quality}
                standalone
                onSelect={onSelectItem}
              />
              <span class="block text-muted-foreground">
                {#if drop.amountMin !== undefined && drop.amountMax !== undefined}
                  <span class="mr-1">
                    ×{drop.amountMax !== drop.amountMin
                      ? formatRange(drop.amountMin, drop.amountMax)
                      : formatNumber(drop.amountMin)}
                  </span>
                {/if}
                {gatheringLabel(drop.odds)}
              </span>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  {/snippet}
</DeferredDetails>
