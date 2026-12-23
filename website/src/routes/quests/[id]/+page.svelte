<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { tick } from "svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import { Badge } from "#lib/components/ui/badge/index.ts";
  import { formatRecommendedLevel } from "#lib/utils/quests.ts";
  import { virtueHref } from "#lib/virtues/display.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import RedactedEntry from "#lib/components/RedactedEntry.svelte";
  import type {
    QuestItemTarget,
    RedactedQuestTarget,
  } from "#lib/types/quests.ts";
  import MapLink from "#lib/components/MapLink.svelte";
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
  import Scroll from "@lucide/svelte/icons/scroll";
  import Target from "@lucide/svelte/icons/target";
  import Gift from "@lucide/svelte/icons/gift";
  import User from "@lucide/svelte/icons/user";
  import GitBranch from "@lucide/svelte/icons/git-branch";
  import FileText from "@lucide/svelte/icons/file-text";
  import ListTree from "@lucide/svelte/icons/list-tree";
  import Package from "@lucide/svelte/icons/package";
  import Skull from "@lucide/svelte/icons/skull";

  let { data } = $props();

  // A label with its value in a column of its own, so a value that wraps on a
  // phone continues under its first line instead of under the label.
  const FACT_ROW = "grid grid-cols-[4rem_minmax(0,1fr)] items-baseline gap-x-2";
  const FACT_LABEL = "text-sm text-muted-foreground";
  const FACT_VALUE = "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1";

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
      data.quest.tracking_quest_location ||
      data.quest.discovered_location ||
      (data.quest.is_find_npc_quest && data.endNpc !== null),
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
  afterNavigate(({ to }) => {
    if (to?.url.hash === "#chain") {
      showDetails("chain");
      document.getElementById("chain")?.closest("details")?.scrollIntoView();
    }
  });
  function showDetails(id: string) {
    if (id === "chain") {
      const chain = document.getElementById(id)?.closest("details");
      if (chain) chain.open = true;
    }
    if (
      ["requirements", "contacts", "objectives", "rewards"].includes(id) &&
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
      fallback={Package}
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

<div class="container mx-auto p-8 space-y-6 max-w-5xl">
  <!-- Breadcrumb -->
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Quests", href: "/quests" },
      { label: data.quest.name },
    ]}
  />

  <!-- Header -->
  <div>
    <div class="flex items-center gap-3 flex-wrap">
      <h1 class="text-3xl font-bold">
        {data.quest.name}{#if data.nameContext}
          <span class="text-xl font-medium text-muted-foreground">
            {` (${data.nameContext})`}
          </span>{/if}
      </h1>
      <MapLink entityId={data.quest.id} entityType="quest" />
      <QuestTypeBadge type={data.quest.display_type} />
      <QuestFlagBadges quest={data.quest} />
      {#each data.seasons as season (season)}
        <SeasonLabel {season} variant="badge" />
      {/each}
    </div>

    <div class="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Utils.cs:607-619 — Adventurer offers require the recommended level and total veteran points. -->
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
    </div>
  </div>
  {#if data.seasons.length > 0}
    <div class="bg-muted/30 rounded-md border p-4">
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
    </div>
  {/if}

  <!-- Daily Quest Info -->
  {#if data.quest.is_adventurer_quest}
    <div class="bg-muted/30 rounded-md border p-4">
      <p class="text-sm">
        You can repeat this quest once every 24 hours. Daily quests appear in a
        random order, one at a time.
      </p>
    </div>
  {/if}

  {#if hasQuestChain}
    <PageSections
      onselect={showDetails}
      compact
      sections={[
        { id: "chain", label: "Quest chain" },
        ...(data.preparation.items.length
          ? [{ id: "supplies", label: "Items to bring" }]
          : []),
        ...(hasRequirements
          ? [{ id: "requirements", label: "Requirements" }]
          : []),
        ...(data.startNpc
          ? [{ id: "contacts", label: "Start and hand-in" }]
          : []),
        ...(hasObjectives ? [{ id: "objectives", label: "Objectives" }] : []),
        ...(hasRewards ? [{ id: "rewards", label: "Rewards" }] : []),
      ]}
    />
  {/if}
  {#if hasQuestChain && data.chainGraph}
    {#key data.quest.id}
      <section>
        <details class="rounded-md border bg-muted/30">
          <summary class="cursor-pointer px-4 py-3 font-medium">
            <GitBranch class="inline size-4 mx-1 text-muted-foreground" />
            Quest chain
            <span class="ml-1 text-sm text-muted-foreground">
              Step {data.chainGraph.currentDepth + 1} of {data.chainGraph
                .maxDepth + 1}
            </span>
          </summary>
          <div id="chain" class="p-4 border-t">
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
    <details id="supplies" class="rounded-xl border bg-card px-4">
      <summary class="cursor-pointer py-4 font-semibold">
        Items to bring ({data.preparation.steps} quests)
      </summary>
      <div class="space-y-3 pb-4 text-sm">
        <p class="text-muted-foreground">
          This list starts with the current quest. {#if data.preparation.items.some((i) => i.keep)}You
            can reuse items marked “Keep”. The number is the most you’ll need at
            once.{/if}
          {#if data.preparation.items.some((i) => i.amount)}“Hand in” adds up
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
    <Tabs.Content value="details" class="space-y-6">
      <!-- Requirements (start conditions) -->
      {#if hasRequirements}
        <section id="requirements">
          <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
            <Scroll class="h-5 w-5 text-amber-500" />
            Requirements
          </h2>
          <div class="bg-muted/30 rounded-md border p-4 space-y-3">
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
        </section>
      {/if}

      <!-- NPCs -->
      {#if data.startNpc}
        <section id="contacts">
          <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
            <User class="h-5 w-5 text-blue-500" />
            NPCs
          </h2>
          <div class="bg-muted/30 rounded-md border p-4 space-y-3">
            <div class={FACT_ROW}>
              <span class={FACT_LABEL}>
                {data.endNpc?.id === data.startNpc.id
                  ? "Start and hand in"
                  : "Start:"}
              </span>
              <span class={FACT_VALUE}>
                <EntityLink
                  href="/npcs/{data.startNpc.id}"
                  name={data.startNpc.name}
                  domain="npc"
                  entityId={data.startNpc.id}
                  imageKind="primary"
                  imageAvailable={data.npcImagePaths[data.startNpc.id]}
                  variant="reference"
                  fallback={User}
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
                    fallback={User}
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
        </section>
      {:else if data.adventurerNpcs.length > 0}
        <section>
          <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
            <User class="h-5 w-5 text-blue-500" />
            NPCs
          </h2>
          <div class="bg-muted/30 rounded-md border p-4 space-y-2">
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
                  fallback={User}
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
        </section>
      {/if}

      <!-- Given Item on Start -->
      {#if data.givenItemOnStart}
        <section>
          <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
            <Gift class="h-5 w-5 text-green-500" />
            Given on Start
          </h2>
          <div class="bg-muted/30 rounded-md border p-4">
            {@render objectiveItem(data.givenItemOnStart)}
          </div>
        </section>
      {/if}

      <!-- Objectives -->
      {#if hasObjectives}
        <section id="objectives">
          <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
            <Target class="h-5 w-5 text-red-500" />
            Objectives
          </h2>
          <div class="bg-muted/30 rounded-md border p-4 space-y-2">
            <!-- Kill targets -->
            {#each data.killTargets as target, i (i)}
              <div class="flex flex-wrap items-center gap-2">
                <Badge
                  class="rounded min-w-20 bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                >
                  Kill
                </Badge>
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
                    fallback={Skull}
                    size={28}
                  />
                {/if}
                <span class="text-muted-foreground">
                  ×{formatNumber(target.amount)}
                </span>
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
              <div class="flex flex-wrap items-center gap-2">
                <Badge
                  class="rounded min-w-20 bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                >
                  Gather
                </Badge>
                {@render objectiveItem(item)}
                <span class="text-muted-foreground">
                  x{formatNumber(item.amount)}
                </span>
              </div>
            {/each}

            {#if data.gatherInventoryItems.length || data.requiredItems.length}
              <p class="text-sm text-muted-foreground">
                {data.quest.remove_items_on_complete
                  ? "You hand these over when you finish the quest. If you’re short, equipped items can be taken too. Stored keys stay with you."
                  : "Have these with you when you turn in the quest. You keep them afterward."}
              </p>
            {/if}
            <!-- Gather inventory items (GatherInventoryQuest) -->
            <!-- Have = keep items, Deliver = items consumed -->
            {#each data.gatherInventoryItems as item, i (i)}
              <div class="flex flex-wrap items-center gap-2">
                {#if data.quest.remove_items_on_complete}
                  <Badge
                    class="rounded min-w-20 bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
                  >
                    Deliver
                  </Badge>
                {:else}
                  <Badge
                    class="rounded min-w-20 bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                  >
                    Have
                  </Badge>
                {/if}
                {@render objectiveItem(item)}
                <span class="text-muted-foreground">
                  x{formatNumber(item.amount)}
                </span>
              </div>
            {/each}

            <!-- Required items (GatherInventoryQuest) - also shown as Deliver since they're consumed -->
            {#each data.requiredItems as item, i (i)}
              <div class="flex flex-wrap items-center gap-2">
                <Badge
                  class="rounded min-w-20 bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
                >
                  {data.quest.remove_items_on_complete ? "Deliver" : "Have"}
                </Badge>
                {@render objectiveItem(item)}
                {#if item.amount > 1}
                  <span class="text-muted-foreground">
                    x{formatNumber(item.amount)}
                  </span>
                {/if}
              </div>
            {/each}

            {#if data.equipItems.length}<p
                class="text-sm text-muted-foreground"
              >
                Wear all of these at once. You keep them after the quest.
              </p>{/if}
            <!-- Equip items (EquipItemQuest) -->
            {#each data.equipItems as item, i (i)}
              <div class="flex flex-wrap items-center gap-2">
                <Badge
                  class="rounded min-w-20 bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
                >
                  Equip
                </Badge>
                {@render objectiveItem(item)}
              </div>
            {/each}

            <!-- Source: server-scripts/EpicGatherQuest.cs:MeetsAdditionalRequirements - books already read count toward completion. -->
            {#each data.quest.book_requirements as book (book.id)}
              <div class="flex flex-wrap items-center gap-2">
                <Badge
                  class="rounded min-w-20 bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200"
                >
                  Read
                </Badge>
                {#if book.withheld || !book.item_id}
                  <RedactedEntry kind="book" />
                {:else}
                  <ItemLink
                    variant="reference"
                    fallback={Package}
                    itemId={book.item_id}
                    itemName={book.name ?? book.item_id}
                    quality={book.quality}
                    tooltipHtml={book.tooltip_html}
                    imageAvailable={data.itemIconPaths[book.item_id]}
                  />
                {/if}
              </div>
            {/each}

            {#each data.quest.profession_requirements as profession (profession.profession_id)}
              <div class="flex flex-wrap items-center gap-2">
                <Badge
                  class="rounded min-w-20 bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200"
                >
                  Reach
                </Badge>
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
            {/each}

            <!-- Alchemy quest potion -->
            {#if data.potionItem}
              <p class="text-sm text-muted-foreground">
                Brew these after accepting the quest. You keep the potions.
              </p>
              <div class="flex flex-wrap items-center gap-2">
                <Badge
                  class="rounded min-w-20 bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200"
                >
                  Brew
                </Badge>
                {@render objectiveItem(data.potionItem)}
                <span class="text-muted-foreground">
                  x{formatNumber(data.potionItem.amount)}
                </span>
              </div>
            {/if}

            <!-- Location quest objectives -->
            {#if data.quest.is_find_npc_quest && data.endNpc}
              <div class="flex flex-wrap items-center gap-2">
                <Badge
                  class="rounded min-w-20 bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                >
                  Find
                </Badge>
                <EntityLink
                  href="/npcs/{data.endNpc.id}"
                  name={data.endNpc.name}
                  domain="npc"
                  entityId={data.endNpc.id}
                  imageKind="primary"
                  imageAvailable={data.npcImagePaths[data.endNpc.id]}
                  variant="reference"
                  fallback={User}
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
            {:else if data.quest.discovered_location}
              <div class="flex items-center gap-2 flex-wrap">
                <Badge
                  class="rounded min-w-20 bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200"
                >
                  Discover
                </Badge>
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
            {/if}
          </div>
        </section>
      {/if}

      <!-- How to Obtain Items -->
      {#if data.itemObtainabilityTrees.length > 0}
        <section>
          <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
            <ListTree class="h-5 w-5 text-muted-foreground" />
            How to Obtain Items
          </h2>
          <div class="bg-muted/30 rounded-md border p-4 mt-4">
            <div class="bg-background rounded-md p-4 border overflow-x-auto">
              <div class="w-fit pr-2 space-y-4">
                {#each data.itemObtainabilityTrees as tree (tree.item_id)}
                  <ObtainabilityTree node={tree} />
                {/each}
              </div>
            </div>
          </div>
        </section>
      {/if}

      <!-- Rewards -->
      {#if hasRewards}
        <section id="rewards">
          <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
            <Gift class="h-5 w-5 text-amber-500" />
            Rewards
          </h2>
          <div class="bg-muted/30 rounded-md border p-4 space-y-3">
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
                    <!-- Source: server-scripts/PlayerQuests.cs:773-776; Player.cs:ApplyVirtueFactionGain — the quest gain goes through the Honesty blessing. -->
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
                  <span class="font-medium text-cyan-600 dark:text-cyan-400">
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
                          fallback={Package}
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
        </section>
      {/if}
    </Tabs.Content>

    <!-- Game Tooltip Tab -->
    <Tabs.Content value="tooltip" class="space-y-6">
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
        <section>
          <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
            <FileText class="h-5 w-5 text-gray-500" />
            Quest Start
          </h2>
          <div class="bg-[#1a1a2e] rounded-md border border-[#3a3a5a] p-4">
            <div
              class="text-sm whitespace-pre-wrap tooltip-content text-[#e0e0e0]"
            >
              <!-- eslint-disable-next-line svelte/no-at-html-tags -->
              {@html currentTooltipHtml()}
            </div>
          </div>
        </section>
      {/if}

      {#if currentTooltipCompleteHtml() && currentTooltipCompleteHtml() !== currentTooltipHtml()}
        <section>
          <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
            <FileText class="h-5 w-5 text-green-500" />
            Quest Complete
          </h2>
          <div class="bg-[#1a1a2e] rounded-md border border-[#3a3a5a] p-4">
            <div
              class="text-sm whitespace-pre-wrap tooltip-content text-[#e0e0e0]"
            >
              <!-- eslint-disable-next-line svelte/no-at-html-tags -->
              {@html currentTooltipCompleteHtml()}
            </div>
          </div>
        </section>
      {/if}

      {#if !currentTooltipHtml() && !currentTooltipCompleteHtml()}
        <div class="text-muted-foreground text-center py-8">
          This quest has no game tooltip.
        </div>
      {/if}
    </Tabs.Content>
  </Tabs.Root>
</div>
