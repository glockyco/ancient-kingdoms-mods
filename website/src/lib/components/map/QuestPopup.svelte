<script lang="ts">
  import RetryDetails from "./RetryDetails.svelte";
  let attempt = $state(0);
  import {
    formatRecommendedLevel,
    NPC_VISIT_VERBS,
  } from "#lib/utils/quests.ts";
  import PopupCard, { type PopupMode } from "./PopupCard.svelte";
  import MapEntityLink from "./MapEntityLink.svelte";
  import MapItemLink from "./MapItemLink.svelte";
  import { buildEntityUrl } from "#lib/map/entity-link.ts";
  import SeasonLabel from "#lib/components/SeasonLabel.svelte";
  import RedactedEntry from "#lib/components/RedactedEntry.svelte";
  import {
    loadQuestPopupDetails,
    loadMapItemIconPaths,
    type QuestPopupDetails,
  } from "#lib/queries/popup.ts";
  import { formatNumber } from "#lib/utils/format.ts";

  interface Props {
    questId: string;
    onClose: () => void;
    onFocusClick?: () => void;
    onSelectNpc: (npcId: string) => void;
    onSelectMonster: (monsterId: string) => void;
    onSelectItem: (itemId: string) => void;
    onDiscoveryAreaChange: (area: [number, number][] | null) => void;
    onSelectDiscovery: () => void;
    onHoverNpc?: (npcId: string | null) => void;
    onHoverMonster?: (monsterId: string | null) => void;
    mode?: PopupMode;
  }

  let {
    questId,
    onClose,
    onFocusClick,
    onSelectNpc,
    onSelectMonster,
    onSelectItem,
    onDiscoveryAreaChange,
    onSelectDiscovery,
    onHoverNpc,
    onHoverMonster,
    mode = "card",
  }: Props = $props();

  let details = $state<QuestPopupDetails | null>(null);
  let isLoading = $state(true);
  let error = $state<string | null>(null);
  let itemIconPaths = $state<Record<string, string | null> | null>(null);

  $effect(() => {
    void attempt;
    let cancelled = false;
    onDiscoveryAreaChange(null);
    isLoading = true;
    error = null;
    details = null;
    itemIconPaths = null;

    loadQuestPopupDetails(questId)
      .then(async (d) => {
        const paths = await loadMapItemIconPaths(
          d
            ? [
                ...d.rewardItems.map((item) => item.itemId),
                ...d.objectives.flatMap((objective) =>
                  objective.targetId &&
                  ["gather", "have", "deliver", "equip", "brew"].includes(
                    objective.type,
                  )
                    ? [objective.targetId]
                    : [],
                ),
              ]
            : [],
        );
        if (cancelled) return;
        itemIconPaths = paths;
        details = d;
        onDiscoveryAreaChange(
          d?.objectives.find((objective) => objective.type === "discover")
            ?.area ?? null,
        );
        if (!d) error = "Quest not found";
      })
      .catch(() => {
        if (!cancelled) error = "unavailable";
      })
      .finally(() => {
        if (!cancelled) isLoading = false;
      });
    return () => {
      cancelled = true;
      onDiscoveryAreaChange(null);
    };
  });

  // For adventurer quests, all NPCs are givers+turn-ins (show as list)
  // For regular quests, show Start/End pattern
  let isAdventurerQuest = $derived(
    details?.isAdventurerQuest &&
      details.npcs.length > 0 &&
      details.npcs.every((n) => n.isGiver && n.isTurnIn),
  );
  let adventurerNpcs = $derived(isAdventurerQuest ? (details?.npcs ?? []) : []);

  let startNpcs = $derived(
    !isAdventurerQuest ? (details?.npcs.filter((n) => n.isGiver) ?? []) : [],
  );
  let endNpcs = $derived(
    !isAdventurerQuest ? (details?.npcs.filter((n) => n.isTurnIn) ?? []) : [],
  );

  // Split reward items into regular, chosen and class-specific
  let regularRewards = $derived(
    details?.rewardItems.filter((r) => !r.classSpecific && !r.choice) ?? [],
  );
  let choiceRewards = $derived(
    details?.rewardItems.filter((r) => r.choice) ?? [],
  );
  let classRewards = $derived(
    details?.rewardItems.filter((r) => r.classSpecific) ?? [],
  );
</script>

{#if isLoading}
  <PopupCard title="Loading..." {onClose} {mode}>
    <div role="status" class="flex items-center justify-center py-4">
      <span class="sr-only">Loading quest details…</span>
      <div
        class="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent"
      ></div>
    </div>
  </PopupCard>
{:else if error}
  <PopupCard title="Error" {onClose} {mode}>
    {#if error === "unavailable"}
      <RetryDetails
        message="The quest details couldn't load."
        retry={() => attempt++}
      />
    {:else}
      <p class="text-destructive">{error}</p>
    {/if}
  </PopupCard>
{:else if details}
  <PopupCard
    title={details.name}
    subtitle="Quest · Lv {formatRecommendedLevel(
      details.levelRecommended,
      details.veteranLevelRecommended,
    )}"
    detailsUrl="/quests/{details.id}"
    {onClose}
    {onFocusClick}
    {mode}
  >
    {#if details.seasons.length > 0}
      <!-- Source: server-scripts/Npc.cs:UpdateServer_DEAD — Santa is hidden outside the Winter Festival, so his quests can only be accepted during it. -->
      <div
        class="flex flex-wrap items-center gap-1 rounded bg-muted px-2 py-1 text-sm text-muted-foreground"
      >
        Accepted During
        {#each details.seasons as season (season)}
          <SeasonLabel {season} />
        {/each}
        only
      </div>
    {/if}

    <!-- NPCs -->
    {#if adventurerNpcs.length > 0}
      <!-- Adventurer quests: list of NPCs (all are giver+turn-in) -->
      <div>
        <div class="mb-1 text-sm font-medium text-muted-foreground">
          Start / End
        </div>
        <div class="flex flex-col items-start gap-0.5">
          {#each adventurerNpcs as npc (npc.npcId)}
            <MapEntityLink
              href={buildEntityUrl(npc.npcId, "npc")}
              onSelect={() => onSelectNpc(npc.npcId)}
              onHoverStart={() => onHoverNpc?.(npc.npcId)}
              onHoverEnd={() => onHoverNpc?.(null)}
            >
              {npc.npcName}
            </MapEntityLink>
          {/each}
        </div>
      </div>
    {:else if startNpcs.length > 0 || endNpcs.length > 0}
      <!-- Regular quests: Start/End pattern -->
      <div class="space-y-0.5">
        {#each startNpcs as startNpc (startNpc.npcId)}
          <div class="flex justify-between">
            <span class="text-muted-foreground">Start</span>
            <MapEntityLink
              href={buildEntityUrl(startNpc.npcId, "npc")}
              onSelect={() => onSelectNpc(startNpc.npcId)}
              onHoverStart={() => onHoverNpc?.(startNpc.npcId)}
              onHoverEnd={() => onHoverNpc?.(null)}
            >
              {startNpc.npcName}
            </MapEntityLink>
          </div>
        {/each}
        {#each endNpcs as endNpc (endNpc.npcId)}
          <div class="flex justify-between">
            <span class="text-muted-foreground">End</span>
            <MapEntityLink
              href={buildEntityUrl(endNpc.npcId, "npc")}
              onSelect={() => onSelectNpc(endNpc.npcId)}
              onHoverStart={() => onHoverNpc?.(endNpc.npcId)}
              onHoverEnd={() => onHoverNpc?.(null)}
            >
              {endNpc.npcName}
            </MapEntityLink>
          </div>
        {/each}
      </div>
    {/if}

    <!-- Objectives -->
    {#if details.objectives.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">
          Objectives
        </div>
        <div class="space-y-0.5">
          {#each details.objectives as obj, i (i)}
            <!-- Baseline alignment keeps the dotted-underline item links level with the verb and amount. -->
            <div class="flex items-baseline gap-1">
              {#if obj.redacted}
                <span class="text-muted-foreground capitalize">{obj.type}</span>
                {#if obj.type !== "equip" && obj.type !== "discover"}
                  <span>{formatNumber(obj.amount)}×</span>
                {/if}
                <RedactedEntry kind={obj.redacted} slot={false} />
              {:else if obj.type === "brew" && obj.targetId}
                <span class="text-muted-foreground">Brew</span>
                <span>{formatNumber(obj.amount)}×</span>
                <MapItemLink
                  itemId={obj.targetId}
                  itemName={obj.targetName}
                  tooltipHtml={obj.tooltipHtml ?? null}
                  imageAvailable={itemIconPaths?.[obj.targetId]}
                  quality={obj.quality}
                  class="truncate"
                  onSelect={onSelectItem}
                />
              {:else if obj.type === "kill"}
                <span class="text-muted-foreground">Kill</span>
                <span>{formatNumber(obj.amount)}×</span>
                {#if obj.targetId}
                  <MapEntityLink
                    href={buildEntityUrl(obj.targetId, "monster")}
                    onSelect={() => onSelectMonster(obj.targetId!)}
                    onHoverStart={() => onHoverMonster?.(obj.targetId!)}
                    onHoverEnd={() => onHoverMonster?.(null)}
                    class="truncate text-red-800 dark:text-red-400"
                  >
                    {obj.targetName}
                  </MapEntityLink>
                {:else}
                  <span class="truncate">{obj.targetName}</span>
                {/if}
              {:else if obj.type === "gather" && obj.targetId}
                <span class="text-muted-foreground">Gather</span>
                <span>{formatNumber(obj.amount)}×</span>
                <MapItemLink
                  itemId={obj.targetId}
                  itemName={obj.targetName}
                  tooltipHtml={obj.tooltipHtml ?? null}
                  imageAvailable={itemIconPaths?.[obj.targetId]}
                  quality={obj.quality}
                  class="truncate"
                  onSelect={onSelectItem}
                />
              {:else if obj.type === "have" && obj.targetId}
                <span class="text-muted-foreground">Have</span>
                <span>{formatNumber(obj.amount)}×</span>
                <MapItemLink
                  itemId={obj.targetId}
                  itemName={obj.targetName}
                  tooltipHtml={obj.tooltipHtml ?? null}
                  imageAvailable={itemIconPaths?.[obj.targetId]}
                  quality={obj.quality}
                  class="truncate"
                  onSelect={onSelectItem}
                />
              {:else if obj.type === "deliver" && obj.targetId}
                <span class="text-muted-foreground">Deliver</span>
                {#if obj.amount > 0}<span>
                    {formatNumber(obj.amount)}×
                  </span>{/if}
                <MapItemLink
                  itemId={obj.targetId}
                  itemName={obj.targetName}
                  tooltipHtml={obj.tooltipHtml ?? null}
                  imageAvailable={itemIconPaths?.[obj.targetId]}
                  quality={obj.quality}
                  class="truncate"
                  onSelect={onSelectItem}
                />
              {:else if obj.type === "equip" && obj.targetId}
                <span class="text-muted-foreground">Equip</span>
                <MapItemLink
                  itemId={obj.targetId}
                  itemName={obj.targetName}
                  tooltipHtml={obj.tooltipHtml ?? null}
                  imageAvailable={itemIconPaths?.[obj.targetId]}
                  quality={obj.quality}
                  class="truncate"
                  onSelect={onSelectItem}
                />
              {:else if obj.type === "find"}
                <span class="shrink-0 text-muted-foreground">
                  {NPC_VISIT_VERBS[details.displayType]}
                </span>
                {#if obj.targetId}
                  <MapEntityLink
                    href={buildEntityUrl(obj.targetId, "npc")}
                    onSelect={() => onSelectNpc(obj.targetId!)}
                    onHoverStart={() => onHoverNpc?.(obj.targetId!)}
                    onHoverEnd={() => onHoverNpc?.(null)}
                    class="truncate"
                  >
                    {obj.targetName}
                  </MapEntityLink>
                {:else}
                  <span class="truncate">{obj.targetName}</span>
                {/if}
              {:else if obj.type === "discover"}
                <span class="text-muted-foreground">Discover</span>
                {#if obj.area}
                  <button
                    type="button"
                    class="text-left reference-link"
                    onclick={onSelectDiscovery}
                  >
                    {obj.targetName}{obj.zoneName ? ` in ${obj.zoneName}` : ""}
                  </button>
                {:else}
                  <span>
                    {obj.targetName}{obj.zoneName ? ` in ${obj.zoneName}` : ""}
                  </span>
                {/if}
              {:else}
                <span class="text-muted-foreground">{obj.type}</span>
                {#if obj.amount > 1}<span>
                    {formatNumber(obj.amount)}×
                  </span>{/if}
                <span class="truncate">{obj.targetName}</span>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Rewards -->
    {#if details.gold > 0 || details.exp > 0 || regularRewards.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">
          Rewards
        </div>
        <div class="space-y-0.5">
          {#if details.exp > 0}
            <div class="flex justify-between">
              <span class="text-muted-foreground">XP</span>
              <span>{formatNumber(details.exp)}</span>
            </div>
          {/if}
          {#if details.gold > 0}
            <div class="flex justify-between">
              <span class="text-muted-foreground">Gold</span>
              <span class="text-yellow-500">{formatNumber(details.gold)}</span>
            </div>
          {/if}
          {#each regularRewards as item, i (i)}
            <div class="truncate">
              <MapItemLink
                itemId={item.itemId}
                itemName={item.itemName}
                tooltipHtml={item.tooltipHtml}
                imageAvailable={itemIconPaths?.[item.itemId]}
                quality={item.quality}
                onSelect={onSelectItem}
              />
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Rewards the player picks one of -->
    {#if choiceRewards.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">
          Choose One
        </div>
        <div class="space-y-0.5">
          {#each choiceRewards as item, i (i)}
            <div class="truncate">
              <MapItemLink
                itemId={item.itemId}
                itemName={item.itemName}
                tooltipHtml={item.tooltipHtml}
                imageAvailable={itemIconPaths?.[item.itemId]}
                quality={item.quality}
                onSelect={onSelectItem}
              />
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Class-specific rewards -->
    {#if classRewards.length > 0}
      <div class="border-t pt-2">
        <div class="mb-1 text-sm font-medium text-muted-foreground">
          Class Rewards
        </div>
        <div class="space-y-0.5">
          {#each classRewards as item, i (i)}
            <div class="flex items-center justify-between gap-2">
              <MapItemLink
                itemId={item.itemId}
                itemName={item.itemName}
                tooltipHtml={item.tooltipHtml}
                imageAvailable={itemIconPaths?.[item.itemId]}
                quality={item.quality}
                class="truncate"
                onSelect={onSelectItem}
              />
              <span class="shrink-0 text-muted-foreground">
                {item.classSpecific}
              </span>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  </PopupCard>
{/if}
