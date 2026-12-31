<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import { tick } from "svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import { IconBadge } from "#lib/components/ui/icon-badge/index.ts";
  import { Badge } from "#lib/components/ui/badge/index.ts";
  import {
    formatRecommendedLevel,
    getQuestTypeConfig,
    NPC_VISIT_VERBS,
  } from "#lib/utils/quests.ts";
  import { virtueHref } from "#lib/virtues/display.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import PageFrame from "#lib/components/page/PageFrame.svelte";
  import PageHeader from "#lib/components/page/PageHeader.svelte";
  import PageSection from "#lib/components/page/PageSection.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import RedactedEntry from "#lib/components/RedactedEntry.svelte";
  import type {
    QuestItemTarget,
    RedactedQuestTarget,
  } from "#lib/types/quests.ts";
  import AchievementReward from "#lib/components/AchievementReward.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import ClassPills from "#lib/components/ClassPills.svelte";
  import FactionLink from "#lib/components/FactionLink.svelte";
  import QuestChainGraph from "#lib/components/QuestChainGraph.svelte";
  import MonsterTypeIcon from "#lib/components/MonsterTypeIcon.svelte";
  import QuestTypeBadge from "#lib/components/QuestTypeBadge.svelte";
  import QuestFlagBadges from "#lib/components/QuestFlagBadges.svelte";
  import ObtainabilityTree from "#lib/components/ObtainabilityTree.svelte";
  import SeasonLabel from "#lib/components/SeasonLabel.svelte";
  import { seasonInSentence } from "#lib/data/seasonal-events.ts";
  import * as Tabs from "#lib/components/ui/tabs/index.ts";

  let { data } = $props();

  // A label with its value in a column of its own, so a value that wraps on a
  // phone continues under its first line instead of under the label.
  const FACT_ROW = "grid grid-cols-[4rem_minmax(0,1fr)] items-baseline gap-x-2";
  const FACT_LABEL = "text-sm text-muted-foreground";
  const FACT_VALUE = "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1";

  const visitVerb = $derived(NPC_VISIT_VERBS[data.quest.display_type]);

  // Check if quest has any requirements (start conditions)
  const hasRequirements = $derived(
    data.quest.race_requirements.length > 0 ||
      data.quest.class_requirements.length > 0 ||
      data.quest.faction_requirements.length > 0,
  );

  // Check if quest has any objectives to display
  const hasObjectives = $derived(
    data.killTargets.length > 0 ||
      data.gatherItems.length > 0 ||
      data.gatherInventoryItems.length > 0 ||
      data.requiredItems.length > 0 ||
      data.equipItems.length > 0 ||
      data.quest.book_requirements.length > 0 ||
      data.quest.profession_requirements.length > 0 ||
      data.potionItem !== null ||
      data.quest.discovered_location ||
      (visitVerb !== undefined && data.endNpc !== null),
  );

  const reputationRewards = $derived(data.reputationRewards);

  // Check if quest has any rewards
  const hasRewards = $derived(
    data.quest.rewards.gold > 0 ||
      data.quest.rewards.exp > 0 ||
      data.quest.rewards.items.length > 0 ||
      data.quest.increase_alchemy_skill > 0 ||
      reputationRewards.length > 0 ||
      data.achievements.length > 0,
  );

  // Items the quest always gives, then those the player picks one of.
  const rewardGroups = $derived([
    {
      label: "Items:",
      items: data.quest.rewards.items.filter((item) => !item.choice),
    },
    {
      label: "Choose One:",
      items: data.quest.rewards.items.filter((item) => item.choice),
    },
  ]);

  // Check if quest is part of a chain
  const hasQuestChain = $derived(data.chainGraph !== null);

  // Game tooltip helpers
  // Check if tooltips have class-specific variants (vs just "_default")
  const hasClassSpecificTooltips = $derived(
    data.quest.tooltip_html !== null &&
      !("_default" in data.quest.tooltip_html),
  );

  // Get available classes from tooltip (for class-specific quests)
  const tooltipClasses = $derived(
    hasClassSpecificTooltips && data.quest.tooltip_html
      ? Object.keys(data.quest.tooltip_html)
      : [],
  );

  // Selected class for tooltip display (for class-specific quests)
  let tooltipClassSelection = $state("");
  const selectedTooltipClass = $derived(
    tooltipClasses.includes(tooltipClassSelection)
      ? tooltipClassSelection
      : (tooltipClasses[0] ?? ""),
  );

  // Get the current tooltip HTML based on selection
  const currentTooltipHtml = $derived(() => {
    if (!data.quest.tooltip_html) return null;
    if ("_default" in data.quest.tooltip_html) {
      return data.quest.tooltip_html._default;
    }
    return data.quest.tooltip_html[selectedTooltipClass] || null;
  });

  const currentTooltipCompleteHtml = $derived(() => {
    if (!data.quest.tooltip_complete_html) return null;
    if ("_default" in data.quest.tooltip_complete_html) {
      return data.quest.tooltip_complete_html._default;
    }
    return data.quest.tooltip_complete_html[selectedTooltipClass] || null;
  });
  let tab = $state("details");
  function showDetails(id: string) {
    if (
      [
        "requirements",
        "contacts",
        "given-item",
        "objectives",
        "obtain-items",
        "rewards",
      ].includes(id) &&
      tab !== "details"
    ) {
      tab = "details";
      tick().then(() => document.getElementById(id)?.scrollIntoView());
    }
  }
</script>

<svelte:window onhashchange={() => showDetails(location.hash.slice(1))} />

{#snippet objectiveItem(item: QuestItemTarget | RedactedQuestTarget)}
  {#if "withheld" in item}
    <RedactedEntry kind="item" />
  {:else}
    <ItemLink
      variant="reference"
      fallback="item"
      itemId={item.id}
      itemName={item.name}
      quality={item.quality}
      tooltipHtml={item.tooltip_html}
      imageAvailable={data.itemIconPaths[item.id]}
    />
  {/if}
{/snippet}

<Seo
  title={detailTitle(data.quest.name, { family: data.nameContext ?? "Quest" })}
  description={data.description}
  path={`/quests/${data.quest.id}`}
/>

<PageFrame
  breadcrumb={[
    { label: "Home", href: "/" },
    { label: "Quests", href: "/quests" },
    { label: data.quest.name },
  ]}
>
  <div class="space-y-3">
    <PageHeader
      title={data.quest.name}
      context={data.nameContext}
      map={{ type: "quest", id: data.quest.id }}
    >
      {#snippet badges()}
        <QuestTypeBadge type={data.quest.display_type} />
        <QuestFlagBadges quest={data.quest} />
        {#each data.seasons as season (season)}
          <SeasonLabel {season} variant="badge" />
        {/each}
      {/snippet}
      {#snippet facts()}
        <!-- Source: server-scripts/Utils.cs:GetDailyAdventurerQuest — Adventurer offers require the recommended level and total veteran points. -->
        {#if data.quest.is_adventurer_quest}
          <span>
            Offered from level {data.quest.level_recommended}{data.quest
              .veteran_level_recommended > 0
              ? ` with ${data.quest.veteran_level_recommended} veteran points`
              : ""}
          </span>
        {:else}
          {#if data.quest.level_required > 0}
            <span>Required Level: {data.quest.level_required}</span>
          {/if}
          {#if data.quest.level_recommended > 0}
            <span>
              Recommended Level: {formatRecommendedLevel(
                data.quest.level_recommended,
                data.quest.veteran_level_recommended,
              )}
            </span>
          {/if}
        {/if}
      {/snippet}
    </PageHeader>
    {#if data.seasons.length > 0}
      <!-- Source: server-scripts/Npc.cs:Start,UpdateServer_IDLE,UpdateServer_DEAD — Santa Claus is present only during the Winter Festival, so his quests can only be accepted then. -->
      <p class="text-sm">
        Accept this quest only during {data.seasons
          .map(seasonInSentence)
          .join(" or ")}.
        {#if data.quest.is_repeatable}
          <!-- Source: server-scripts/PlayerQuests.cs:CanAcceptInternal — a repeatable quest can be accepted again 8 hours after completion. -->
          You can accept it again 8 hours after completion.
        {/if}
      </p>
    {/if}

    {#if data.quest.id === "40_ascension"}
      <!-- The export has no zone or portal for the Outer Planes. The developer plans them as a DLC: https://steamcommunity.com/app/2241380/discussions/1/833872326144617499/ -->
      <p class="text-sm">
        You can't finish this quest yet. It leads to the Outer Planes, which are
        planned as a DLC.
      </p>
    {/if}

    <!-- Daily Quest Info -->
    {#if data.quest.is_adventurer_quest}
      <p class="text-sm">
        You can repeat this quest once every 24 hours. Daily quests appear in a
        random order, one at a time.
      </p>
    {/if}
  </div>

  <PageSections
    onselect={showDetails}
    compact
    sections={[
      { id: "requirements", label: "Requirements", show: hasRequirements },
      {
        id: "contacts",
        label: "Start and Hand-In",
        show: Boolean(data.startNpc) || data.adventurerNpcs.length > 0,
      },
      {
        id: "given-item",
        label: "Given on Start",
        show: Boolean(data.givenItemOnStart),
      },
      { id: "objectives", label: "Objectives", show: hasObjectives },
      {
        id: "obtain-items",
        label: "How to Obtain Items",
        show: data.itemObtainabilityTrees.length > 0,
      },
      { id: "rewards", label: "Rewards", show: hasRewards },
    ].filter((section) => section.show)}
  />
  {#if hasQuestChain && data.chainGraph}
    {#key data.quest.id}
      <section>
        <details id="chain" class="reference-disclosure">
          <summary class="px-4">
            <TopicIcon
              topic="quest"
              class="mx-1 inline size-4 align-[-0.125em]"
            />
            Quest Chain
            <span class="ml-1 text-sm text-muted-foreground">
              Step {data.chainGraph.currentDepth + 1} of {data.chainGraph
                .maxDepth + 1}
            </span>
          </summary>
          <div class="p-4 border-t">
            <QuestChainGraph graph={data.chainGraph} />
          </div>
        </details>
        <!-- Quick nav links -->
        <div class="flex items-center justify-between text-sm mt-2 px-1">
          <div>
            {#if data.predecessors.length === 1}
              <a
                href="/quests/{data.predecessors[0].id}"
                class="reference-link"
                data-sveltekit-preload-data="hover"
              >
                &larr; {data.predecessors[0].name}
              </a>
            {:else if data.predecessors.length > 1}
              <a
                href="/quests/{data.predecessors[0].id}"
                class="reference-link"
                data-sveltekit-preload-data="hover"
              >
                &larr; {data.predecessors[0].name}
              </a>
              <span class="text-muted-foreground">
                (+{data.predecessors.length - 1} more)
              </span>
            {/if}
          </div>
          <div>
            {#if data.successors.length === 1}
              <a
                href="/quests/{data.successors[0].id}"
                class="reference-link"
                data-sveltekit-preload-data="hover"
              >
                {data.successors[0].name} &rarr;
              </a>
            {:else if data.successors.length > 1}
              <span class="text-muted-foreground">
                (+{data.successors.length - 1} more)
              </span>
              <a
                href="/quests/{data.successors[0].id}"
                class="reference-link"
                data-sveltekit-preload-data="hover"
              >
                {data.successors[0].name} &rarr;
              </a>
            {/if}
          </div>
        </div>
      </section>
    {/key}
  {/if}

  {#if data.preparation.items.length}
    <details id="supplies" class="reference-disclosure px-4">
      <summary>
        Items to Bring ({data.preparation.steps} Quests)
      </summary>
      <div class="space-y-3 pb-4 text-sm">
        <p class="text-muted-foreground">
          This list starts with the current quest. {#if data.preparation.items.some((i) => i.keep)}You
            can reuse items marked "Keep". The number is the most you'll need at
            once.{/if}
          {#if data.preparation.items.some((i) => i.amount)}"Hand in" adds up
            what you give away.{/if}
          Check each quest for keys, equipment and other objectives. {#if data.preparation.branch}This
            list stops before the chain branches or joins another quest.{/if}
        </p>
        <ul class="divide-y border-t">
          {#each data.preparation.items as item (item.id)}
            <li class="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>{@render objectiveItem(item)}</div>
              <div class="flex gap-4 tabular-nums">
                {#if item.amount}<span>
                    Hand in <strong>×{item.amount}</strong>
                  </span>{/if}{#if item.keep}<span>
                    Keep <strong>×{item.keep}</strong>
                  </span>{/if}
              </div>
            </li>
          {/each}
        </ul>
      </div>
    </details>
  {/if}
  <!-- Tabbed Content: Details vs Game Tooltip -->
  <Tabs.Root bind:value={tab} class="w-full">
    <Tabs.List class="grid w-full grid-cols-2 mb-6">
      <Tabs.Trigger value="details">Details</Tabs.Trigger>
      <Tabs.Trigger value="tooltip">Game Tooltip</Tabs.Trigger>
    </Tabs.List>

    <!-- Details Tab -->
    <Tabs.Content value="details" class="space-y-8">
      <!-- Requirements (start conditions) -->
      {#if hasRequirements}
        <PageSection
          topic="requirement"
          id="requirements"
          title="Requirements"
          boxed
        >
          <div class="space-y-3">
            {#if data.quest.race_requirements.length > 0}
              <div class={FACT_ROW}>
                <span class={FACT_LABEL}>Race:</span>
                <span class={FACT_VALUE}>
                  {#each data.quest.race_requirements as race (race)}
                    <Badge
                      class="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {race}
                    </Badge>
                  {/each}
                </span>
              </div>
            {/if}
            {#if data.quest.class_requirements.length > 0}
              <div class={FACT_ROW}>
                <span class={FACT_LABEL}>Class:</span>
                <span class={FACT_VALUE}>
                  <ClassPills classes={data.quest.class_requirements} />
                </span>
              </div>
            {/if}
            {#if data.quest.faction_requirements.length > 0}
              {#each data.quest.faction_requirements as faction (faction.faction)}
                <div class={FACT_ROW}>
                  <span class={FACT_LABEL}>Faction:</span>
                  <span class={FACT_VALUE}>
                    <FactionLink
                      name={faction.faction}
                      id={data.factionIds[faction.faction]}
                    />
                    {#if faction.tier_name}
                      <span class="text-purple-600 dark:text-purple-400">
                        {faction.tier_name}
                        <span class="text-muted-foreground font-normal">
                          ({formatNumber(faction.faction_value)})
                        </span>
                      </span>
                    {:else}
                      <span class="text-muted-foreground">
                        ({formatNumber(faction.faction_value)})
                      </span>
                    {/if}
                  </span>
                </div>
              {/each}
            {/if}
          </div>
        </PageSection>
      {/if}

      <!-- NPCs -->
      {#if data.startNpc}
        {@const sameNpc = data.endNpc?.id === data.startNpc.id}
        <PageSection topic="npc" id="contacts" title="Start and Hand-In" boxed>
          <div class="space-y-3">
            <div class={sameNpc ? undefined : FACT_ROW}>
              {#if !sameNpc}<span class={FACT_LABEL}>Start:</span>{/if}
              <span class={FACT_VALUE}>
                <EntityLink
                  href="/npcs/{data.startNpc.id}"
                  name={data.startNpc.name}
                  domain="npc"
                  entityId={data.startNpc.id}
                  imageKind="primary"
                  imageAvailable={data.npcImagePaths[data.startNpc.id]}
                  variant="reference"
                  fallback="npc"
                  size={28}
                />
                {#if data.npcSeasons[data.startNpc.id]}
                  <SeasonLabel season={data.npcSeasons[data.startNpc.id]!} />
                {/if}
                {#if data.startNpc.zone_name}
                  <span class="text-muted-foreground">
                    in
                    <a
                      href="/zones/{data.startNpc.zone_id}"
                      class="reference-link"
                    >
                      {data.startNpc.zone_name}
                    </a>
                  </span>
                {/if}
              </span>
            </div>
            {#if data.endNpc && data.endNpc.id !== data.startNpc.id}
              <div class={FACT_ROW}>
                <span class={FACT_LABEL}>Hand in:</span>
                <span class={FACT_VALUE}>
                  <EntityLink
                    href="/npcs/{data.endNpc.id}"
                    name={data.endNpc.name}
                    domain="npc"
                    entityId={data.endNpc.id}
                    imageKind="primary"
                    imageAvailable={data.npcImagePaths[data.endNpc.id]}
                    variant="reference"
                    fallback="npc"
                    size={28}
                  />
                  {#if data.npcSeasons[data.endNpc.id]}
                    <SeasonLabel season={data.npcSeasons[data.endNpc.id]!} />
                  {/if}
                  {#if data.endNpc.zone_name}
                    <span class="text-muted-foreground">
                      in
                      <a
                        href="/zones/{data.endNpc.zone_id}"
                        class="reference-link"
                      >
                        {data.endNpc.zone_name}
                      </a>
                    </span>
                  {/if}
                </span>
              </div>
            {/if}
          </div>
        </PageSection>
      {:else if data.adventurerNpcs.length > 0}
        <PageSection topic="npc" id="contacts" title="Start and Hand-In" boxed>
          <div class="space-y-2">
            {#each data.adventurerNpcs as npc (npc.id)}
              <div class="flex items-center gap-2">
                <EntityLink
                  href="/npcs/{npc.id}"
                  name={npc.name}
                  domain="npc"
                  entityId={npc.id}
                  imageKind="primary"
                  imageAvailable={data.npcImagePaths[npc.id]}
                  variant="reference"
                  fallback="npc"
                  size={28}
                />
                {#if npc.zone_name}
                  <span class="text-muted-foreground">
                    in
                    <a href="/zones/{npc.zone_id}" class="reference-link">
                      {npc.zone_name}
                    </a>
                  </span>
                {/if}
              </div>
            {/each}
          </div>
        </PageSection>
      {/if}

      <!-- Given Item on Start -->
      {#if data.givenItemOnStart}
        <PageSection topic="item" id="given-item" title="Given on Start" boxed>
          {@render objectiveItem(data.givenItemOnStart)}
        </PageSection>
      {/if}

      <!-- Objectives -->
      {#if hasObjectives}
        <PageSection topic="objective" id="objectives" title="Objectives" boxed>
          <div class="space-y-2">
            <!-- Kill targets -->
            {#each data.killTargets as target, i (i)}
              <div class="flex items-center gap-2">
                <IconBadge topic="monster" class="shrink-0 sm:w-26">
                  Kill
                </IconBadge>
                <div class="flex min-w-0 flex-wrap items-center gap-x-2">
                  {#if "withheld" in target}
                    <RedactedEntry kind="monster" />
                  {:else}
                    <MonsterTypeIcon
                      isBoss={target.is_boss}
                      isFabled={target.is_fabled}
                      isElite={target.is_elite}
                    />
                    <EntityLink
                      href="/monsters/{target.id}"
                      name={target.name}
                      domain="monster"
                      entityId={target.id}
                      imageKind="primary"
                      imageAvailable={data.monsterImagePaths[target.id]}
                      variant="reference"
                      fallback="monster"
                      size={28}
                    />
                  {/if}
                  <span class="text-muted-foreground">
                    ×{formatNumber(target.amount)}
                  </span>
                </div>
              </div>
            {/each}

            {#if data.gatherItems.length}<p
                class="text-sm text-muted-foreground"
              >
                Gather these after accepting the quest. You can use or sell them
                before turning it in.
              </p>{/if}
            <!-- Gather items (GatherQuest - progress tracked, items never removed) -->
            {#each data.gatherItems as item, i (i)}
              <div class="flex items-center gap-2">
                <IconBadge topic="gathering" class="shrink-0 sm:w-26">
                  Gather
                </IconBadge>
                <div class="flex min-w-0 flex-wrap items-center gap-x-2">
                  {@render objectiveItem(item)}
                  <span class="text-muted-foreground">
                    ×{formatNumber(item.amount)}
                  </span>
                </div>
              </div>
            {/each}

            {#if data.gatherInventoryItems.length || data.requiredItems.length}
              <p class="text-sm text-muted-foreground">
                {data.quest.remove_items_on_complete
                  ? "You hand these over when you finish the quest. If you're short, equipped items can be taken too. Stored keys stay with you."
                  : "Have these with you when you turn in the quest. You keep them afterward."}
              </p>
            {/if}
            <!-- Gather inventory items (GatherInventoryQuest) -->
            <!-- Have = keep items, Deliver = items consumed -->
            {#each data.gatherInventoryItems as item, i (i)}
              <div class="flex items-center gap-2">
                <IconBadge
                  topic={data.quest.remove_items_on_complete
                    ? "deliver"
                    : "inventory"}
                  class="shrink-0 sm:w-26"
                >
                  {data.quest.remove_items_on_complete ? "Deliver" : "Have"}
                </IconBadge>
                <div class="flex min-w-0 flex-wrap items-center gap-x-2">
                  {@render objectiveItem(item)}
                  <span class="text-muted-foreground">
                    ×{formatNumber(item.amount)}
                  </span>
                </div>
              </div>
            {/each}

            <!-- Required items (GatherInventoryQuest) - also shown as Deliver since they're consumed -->
            {#each data.requiredItems as item, i (i)}
              <div class="flex items-center gap-2">
                <IconBadge
                  topic={data.quest.remove_items_on_complete
                    ? "deliver"
                    : "inventory"}
                  class="shrink-0 sm:w-26"
                >
                  {data.quest.remove_items_on_complete ? "Deliver" : "Have"}
                </IconBadge>
                <div class="flex min-w-0 flex-wrap items-center gap-x-2">
                  {@render objectiveItem(item)}
                  {#if item.amount > 1}
                    <span class="text-muted-foreground">
                      ×{formatNumber(item.amount)}
                    </span>
                  {/if}
                </div>
              </div>
            {/each}

            {#if data.equipItems.length}<p
                class="text-sm text-muted-foreground"
              >
                Wear all of these at once. You keep them after the quest.
              </p>{/if}
            <!-- Equip items (EquipItemQuest) -->
            {#each data.equipItems as item, i (i)}
              <div class="flex items-center gap-2">
                <IconBadge topic="equipment" class="shrink-0 sm:w-26">
                  Equip
                </IconBadge>
                <div class="flex min-w-0 flex-wrap items-center gap-x-2">
                  {@render objectiveItem(item)}
                </div>
              </div>
            {/each}

            <!-- Source: server-scripts/EpicGatherQuest.cs:MeetsAdditionalRequirements - books already read count toward completion. -->
            {#each data.quest.book_requirements as book (book.id)}
              <div class="flex items-center gap-2">
                <IconBadge topic="lore" class="shrink-0 sm:w-26">
                  Read
                </IconBadge>
                <div class="flex min-w-0 flex-wrap items-center gap-x-2">
                  {#if book.withheld || !book.item_id}
                    <RedactedEntry kind="book" />
                  {:else}
                    <ItemLink
                      variant="reference"
                      fallback="item"
                      itemId={book.item_id}
                      itemName={book.name ?? book.item_id}
                      quality={book.quality}
                      tooltipHtml={book.tooltip_html}
                      imageAvailable={data.itemIconPaths[book.item_id]}
                    />
                  {/if}
                </div>
              </div>
            {/each}

            {#each data.quest.profession_requirements as profession (profession.profession_id)}
              <div class="flex items-center gap-2">
                <IconBadge topic="profession" class="shrink-0 sm:w-26">
                  Reach
                </IconBadge>
                <div class="flex min-w-0 flex-wrap items-center gap-x-2">
                  <a
                    href="/professions/{profession.profession_id}"
                    class="reference-link"
                  >
                    {profession.name}
                  </a>
                  <span class="text-muted-foreground">
                    {profession.minimum_percent}%
                  </span>
                </div>
              </div>
            {/each}

            <!-- Alchemy quest potion -->
            {#if data.potionItem}
              <p class="text-sm text-muted-foreground">
                Brew these after accepting the quest. You keep the potions.
              </p>
              <div class="flex items-center gap-2">
                <IconBadge topic="alchemy" class="shrink-0 sm:w-26">
                  Brew
                </IconBadge>
                <div class="flex min-w-0 flex-wrap items-center gap-x-2">
                  {@render objectiveItem(data.potionItem)}
                  <span class="text-muted-foreground">
                    ×{formatNumber(data.potionItem.amount)}
                  </span>
                </div>
              </div>
            {/if}

            <!-- Find and Talk quests -->
            {#if visitVerb && data.endNpc}
              <div class="flex items-center gap-2">
                <IconBadge
                  topic={getQuestTypeConfig(data.quest.display_type)!.topic}
                  class="shrink-0 sm:w-26"
                >
                  {visitVerb}
                </IconBadge>
                <div class="flex min-w-0 flex-wrap items-center gap-x-2">
                  <EntityLink
                    href="/npcs/{data.endNpc.id}"
                    name={data.endNpc.name}
                    domain="npc"
                    entityId={data.endNpc.id}
                    imageKind="primary"
                    imageAvailable={data.npcImagePaths[data.endNpc.id]}
                    variant="reference"
                    fallback="npc"
                    size={28}
                  />
                  {#if data.endNpc.zone_name}
                    <span class="text-muted-foreground">
                      in
                      <a
                        href="/zones/{data.endNpc.zone_id}"
                        class="reference-link"
                      >
                        {data.endNpc.zone_name}
                      </a>
                    </span>
                  {/if}
                </div>
              </div>
            {:else if data.quest.discovered_location}
              <div class="flex items-center gap-2">
                <IconBadge topic="explore" class="shrink-0 sm:w-26">
                  Discover
                </IconBadge>
                <div class="flex min-w-0 flex-wrap items-center gap-x-2">
                  {#if data.quest.discovered_location_sub_zone}
                    <span>{data.quest.discovered_location_sub_zone.name}</span>
                  {/if}
                  {#if data.quest.discovered_location_zone}
                    <span class="text-muted-foreground">in</span>
                    <a
                      href="/zones/{data.quest.discovered_location_zone.id}"
                      class="reference-link"
                    >
                      {data.quest.discovered_location_zone.name}
                    </a>
                  {/if}
                </div>
              </div>
            {/if}
          </div>
        </PageSection>
      {/if}

      <!-- How to Obtain Items -->
      {#if data.itemObtainabilityTrees.length > 0}
        <PageSection
          topic="source"
          id="obtain-items"
          title="How to Obtain Items"
          boxed
        >
          <div class="space-y-4 overflow-x-auto">
            {#each data.itemObtainabilityTrees as tree (tree.item_id)}
              <ObtainabilityTree node={tree} />
            {/each}
          </div>
        </PageSection>
      {/if}

      <!-- Rewards -->
      {#if hasRewards}
        <PageSection topic="item" id="rewards" title="Rewards" boxed>
          <div class="space-y-3">
            <div class="flex flex-wrap gap-6">
              {#if data.quest.rewards.exp > 0}
                <div>
                  <span class="text-sm text-muted-foreground">
                    Experience:
                  </span>
                  <span class="font-medium">
                    <MechanicsLink section="experience">
                      {formatNumber(data.quest.rewards.exp)} XP
                    </MechanicsLink>
                  </span>
                </div>
              {/if}
              {#each reputationRewards as reputationReward (reputationReward.faction)}
                <div>
                  <span class="text-sm text-muted-foreground">
                    Reputation:
                  </span>
                  <span class="font-medium">
                    <MechanicsLink section="reputation#quests">
                      +{formatNumber(reputationReward.amount)}
                    </MechanicsLink>
                    <FactionLink
                      name={reputationReward.faction}
                      id={data.factionIds[reputationReward.faction]}
                    />
                    <!-- Source: server-scripts/PlayerQuests.cs:TryCompleteQuest; Player.cs:ApplyVirtueFactionGain — the quest gain goes through the Honesty blessing. -->
                    <span class="text-muted-foreground">
                      (more with <a
                        href={virtueHref("honesty")}
                        class="reference-link"
                      >
                        Honesty
                      </a>)
                    </span>
                  </span>
                </div>
              {/each}
              {#if data.quest.rewards.gold > 0}
                <div>
                  <span class="text-sm text-muted-foreground">Gold: </span>
                  <span class="font-medium text-currency">
                    {formatNumber(data.quest.rewards.gold)}
                  </span>
                </div>
              {/if}
              {#if data.quest.increase_alchemy_skill > 0}
                <div>
                  <span class="text-sm text-muted-foreground">
                    Alchemy Skill:
                  </span>
                  <span class="font-medium text-positive">
                    +{(data.quest.increase_alchemy_skill * 100).toFixed(1)}%
                  </span>
                </div>
              {/if}
              {#if data.achievements.length > 0}
                <AchievementReward achievements={data.achievements} />
              {/if}
            </div>
            {#each rewardGroups as group (group.label)}
              {#if group.items.length > 0}
                <div class="pt-2 border-t space-y-2">
                  <span class="text-sm text-muted-foreground">
                    {group.label}
                  </span>
                  {#each group.items as item, i (i)}
                    <div class="flex items-center gap-2">
                      {#if item.class_specific}
                        <ClassPills classes={[item.class_specific]} />
                      {/if}
                      {#if item.withheld}
                        <RedactedEntry kind="item" />
                      {:else}
                        <ItemLink
                          variant="reference"
                          fallback="item"
                          itemId={item.item_id}
                          itemName={item.item_name}
                          quality={item.quality}
                          tooltipHtml={item.tooltip_html}
                          imageAvailable={data.itemIconPaths[item.item_id]}
                        />
                      {/if}
                      {#if item.amount && item.amount > 1}
                        <span class="text-muted-foreground">
                          ×{formatNumber(item.amount)}
                        </span>
                      {/if}
                    </div>
                  {/each}
                </div>
              {/if}
            {/each}
          </div>
        </PageSection>
      {/if}
    </Tabs.Content>

    <!-- Game Tooltip Tab -->
    <Tabs.Content value="tooltip" class="space-y-8">
      <!-- Class selector for class-specific rewards -->
      {#if hasClassSpecificTooltips}
        <div class="flex flex-wrap gap-2">
          {#each tooltipClasses as playerClass (playerClass)}
            <button
              class="px-3 py-1.5 text-sm rounded-md transition-colors {selectedTooltipClass ===
              playerClass
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted hover:bg-muted/80'}"
              onclick={() => (tooltipClassSelection = playerClass)}
            >
              {playerClass}
            </button>
          {/each}
        </div>
      {/if}

      {#if currentTooltipHtml()}
        <PageSection topic="dialogue" title="Quest Start">
          <div class="bg-[#1a1a2e] rounded-md border border-[#3a3a5a] p-4">
            <div
              class="text-sm whitespace-pre-wrap tooltip-content text-[#e0e0e0]"
            >
              <!-- eslint-disable-next-line svelte/no-at-html-tags -->
              {@html currentTooltipHtml()}
            </div>
          </div>
        </PageSection>
      {/if}

      {#if currentTooltipCompleteHtml() && currentTooltipCompleteHtml() !== currentTooltipHtml()}
        <PageSection topic="dialogue" title="Quest Complete">
          <div class="bg-[#1a1a2e] rounded-md border border-[#3a3a5a] p-4">
            <div
              class="text-sm whitespace-pre-wrap tooltip-content text-[#e0e0e0]"
            >
              <!-- eslint-disable-next-line svelte/no-at-html-tags -->
              {@html currentTooltipCompleteHtml()}
            </div>
          </div>
        </PageSection>
      {/if}

      {#if !currentTooltipHtml() && !currentTooltipCompleteHtml()}
        <div class="text-muted-foreground text-center py-8">
          This quest has no game tooltip.
        </div>
      {/if}
    </Tabs.Content>
  </Tabs.Root>
</PageFrame>
