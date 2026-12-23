<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import { compareRecommendedLevels } from "#lib/utils/quests.ts";
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import { onMount } from "svelte";
  import { SvelteMap } from "svelte/reactivity";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import Skull from "@lucide/svelte/icons/skull";
  import User from "@lucide/svelte/icons/user";
  import MapLink from "#lib/components/MapLink.svelte";
  import QuestTypeBadge from "#lib/components/QuestTypeBadge.svelte";
  import {
    ALL_CLASS_IDS,
    CLASS_CONFIG,
    type ClassName,
  } from "#lib/utils/classes.ts";
  import Backpack from "@lucide/svelte/icons/backpack";
  import Scroll from "@lucide/svelte/icons/scroll";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import Users from "@lucide/svelte/icons/users";
  import Store from "@lucide/svelte/icons/store";

  let { data } = $props();

  type SortMode = "queue" | "level" | "name" | "adventuring";

  const msPerDay = 24 * 60 * 60 * 1000;

  let selectedClass = $state<ClassName>(ALL_CLASS_IDS[0]);
  let selectedDate = $state(toUtcDateInput(new Date()));
  let selectedSort = $state<SortMode>("queue");
  let selectedType = $state("All");
  let selectedUnlockRequirement = $state("All");
  let currentTime = $state(new Date());
  let fullQueue = $state(false);
  const previewSize = 8;
  let mounted = $state(false);

  // Source: server-scripts/Utils.cs:GetDailyAdventurerQuest — adventurer quest selection is seeded by DateTime.UtcNow.DayOfYear, so UTC midnight starts a new queue day.
  const queueResetTime = "00:00 UTC";

  onMount(() => {
    selectedDate = toUtcDateInput(new Date());
    currentTime = new Date();
    mounted = true;

    const interval = window.setInterval(() => {
      currentTime = new Date();
    }, 30_000);

    return () => window.clearInterval(interval);
  });

  class DotNetRandom {
    private static readonly mbig = 2_147_483_647;
    private static readonly mseed = 161_803_398;
    private seedArray = new Array<number>(56).fill(0);
    private inext = 0;
    private inextp = 21;

    constructor(seed: number) {
      const subtraction = Math.abs(seed);
      let mj = DotNetRandom.mseed - subtraction;

      if (mj < 0) mj += DotNetRandom.mbig;

      this.seedArray[55] = mj;

      let mk = 1;
      for (let i = 1; i < 55; i++) {
        const ii = (21 * i) % 55;
        this.seedArray[ii] = mk;
        mk = mj - mk;
        if (mk < 0) mk += DotNetRandom.mbig;
        mj = this.seedArray[ii];
      }

      for (let k = 1; k < 5; k++) {
        for (let i = 1; i < 56; i++) {
          this.seedArray[i] -= this.seedArray[1 + ((i + 30) % 55)];
          if (this.seedArray[i] < 0) this.seedArray[i] += DotNetRandom.mbig;
        }
      }
    }

    next(maxExclusive: number): number {
      return Math.floor(this.sample() * maxExclusive);
    }

    private sample(): number {
      return this.internalSample() * (1.0 / DotNetRandom.mbig);
    }

    private internalSample(): number {
      let locInext = this.inext + 1;
      let locInextp = this.inextp + 1;

      if (locInext >= 56) locInext = 1;
      if (locInextp >= 56) locInextp = 1;

      let retVal = this.seedArray[locInext] - this.seedArray[locInextp];

      if (retVal === DotNetRandom.mbig) retVal--;
      if (retVal < 0) retVal += DotNetRandom.mbig;

      this.seedArray[locInext] = retVal;
      this.inext = locInext;
      this.inextp = locInextp;

      return retVal;
    }
  }

  const questLevelRange = $derived.by(() => {
    const levels = data.quests.map((quest) => quest.level_recommended);
    const min = Math.min(...levels);
    const max = Math.max(...levels);

    return min === max ? String(min) : formatRange(min, max);
  });

  const typeOptions = $derived([
    "All",
    ...Array.from(
      new Set(data.quests.map((quest) => quest.display_type)),
    ).sort(),
  ]);

  const unlockRequirementOptions = $derived([
    "All",
    ...Array.from(
      new Set(
        data.vendorUnlocks.map((unlock) =>
          formatPercent(unlock.adventuring_level_needed),
        ),
      ),
    ).sort((a, b) => Number.parseFloat(a) - Number.parseFloat(b)),
  ]);

  const selectedQueueOrder = $derived(
    shuffleWithDotNetRandom(data.questPoolOrder, utcDayOfYear(selectedDate)),
  );

  const queueRank = $derived(
    new SvelteMap(
      selectedQueueOrder.map((questId, index) => [questId, index + 1]),
    ),
  );

  const displayedQuests = $derived.by(() => {
    const quests = data.quests.filter(
      (quest) => selectedType === "All" || quest.display_type === selectedType,
    );

    return [...quests].sort((a, b) => {
      if (selectedSort === "queue") {
        return (
          (queueRank.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
          (queueRank.get(b.id) ?? Number.MAX_SAFE_INTEGER)
        );
      }

      if (selectedSort === "level") {
        return compareRecommendedLevels(a, b) || a.name.localeCompare(b.name);
      }

      if (selectedSort === "adventuring") {
        return (
          b.reward_adventuring_skill - a.reward_adventuring_skill ||
          a.name.localeCompare(b.name)
        );
      }

      return a.name.localeCompare(b.name);
    });
  });

  const hasClassRewards = $derived(
    displayedQuests.some((quest) =>
      quest.reward_items.some((item) => item.class_specific !== null),
    ),
  );

  const filteredVendorUnlocks = $derived(
    selectedUnlockRequirement === "All"
      ? data.vendorUnlocks
      : data.vendorUnlocks.filter(
          (unlock) =>
            formatPercent(unlock.adventuring_level_needed) ===
            selectedUnlockRequirement,
        ),
  );

  const vendorUnlockGroups = $derived.by(() => {
    const groups = new SvelteMap<string, typeof data.vendorUnlocks>();

    for (const unlock of filteredVendorUnlocks) {
      const requirement = formatPercent(unlock.adventuring_level_needed);
      groups.set(requirement, [...(groups.get(requirement) ?? []), unlock]);
    }

    return Array.from(groups, ([requirement, unlocks]) => ({
      requirement,
      unlocks,
    })).sort(
      (a, b) =>
        Number.parseFloat(a.requirement) - Number.parseFloat(b.requirement),
    );
  });

  const nextQueueReset = $derived(nextUtcMidnight(currentTime));
  const timeUntilReset = $derived(formatDuration(nextQueueReset, currentTime));
  const localResetTime = $derived(formatLocalTime(nextQueueReset));

  function setDateOffset(days: number) {
    selectedDate = toUtcDateInput(new Date(Date.now() + days * msPerDay));
    selectedSort = "queue";
  }

  function toUtcDateInput(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  function utcDayOfYear(dateInput: string): number {
    const [year, month, day] = dateInput.split("-").map(Number);
    const date = Date.UTC(year, month - 1, day);
    const start = Date.UTC(year, 0, 1);

    return Math.floor((date - start) / msPerDay) + 1;
  }

  function nextUtcMidnight(date: Date): Date {
    return new Date(
      Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate() + 1,
      ),
    );
  }

  function formatDuration(target: Date, from: Date): string {
    const remainingMs = Math.max(0, target.getTime() - from.getTime());
    const totalMinutes = Math.floor(remainingMs / 60_000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    return `${hours}h ${minutes}m`;
  }

  function formatLocalTime(date: Date): string {
    return new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(date);
  }

  function formatPercent(value: number): string {
    return `${(value * 100).toFixed(0)}%`;
  }

  function sellerLabel(sellerCount: number): string | null {
    return sellerCount === data.merchants.length
      ? "All Adventurer Vendors"
      : null;
  }

  // Source: server-scripts/Utils.cs:622-638 — adventurer quest order uses Unity/Mono's seeded System.Random with a Fisher-Yates shuffle.
  function shuffleWithDotNetRandom<T>(items: T[], seed: number): T[] {
    const shuffled = [...items];
    const random = new DotNetRandom(seed);

    for (let index = shuffled.length - 1; index > 0; index--) {
      const swapIndex = random.next(index + 1);
      const current = shuffled[swapIndex];
      shuffled[swapIndex] = shuffled[index];
      shuffled[index] = current;
    }

    return shuffled;
  }
</script>

<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description="Check the UTC Adventurer quest queue, 24-hour cooldowns, gold, XP, Adventure Essence, runes and vendor prices."
  path="/professions/adventuring"
/>

<div class="container mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Professions", href: "/professions" },
      { label: data.profession.name },
    ]}
  />

  <!-- Source: server-scripts/PlayerQuests.cs:709-710,722-737,759-775 — completing an Adventurer quest grants XP, gold, skill and both shared and class-slot items. -->
  <!-- Source: server-scripts/PlayerNpcTrading.cs:357-361 — the player's Adventuring skill gates purchases. -->
  <ProfessionHeader
    profession={data.profession}
    icon={Backpack}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[
      { id: "how-it-works", label: "Timing" },
      { id: "adventurer-quests", label: "Quests" },
      { id: "adventurer-vendor-unlocks", label: "Unlocks" },
      { id: "adventurer-taskgivers", label: "Taskgivers" },
      { id: "adventurer-vendors", label: "Vendors" },
    ]}
  >
    Each Adventurer quest awards gold, XP, one Adventure Essence and one rune.
    Higher Adventuring lets you buy more items from vendors. For animal drops
    see <a class="reference-link" href="/professions/hunter"> Hunter </a>. For
    protection against bosses and elites see
    <a class="reference-link" href="/professions/slayer">Slayer</a>.
  </ProfessionHeader>
  <!-- Source: server-scripts/Utils.cs:GetDailyAdventurerQuest — daily Adventurer quest selection reads the shared npcAdventurerReference quest list. -->
  <!-- Source: server-scripts/PlayerQuests.cs:62-64,240,778-779 — completed adventurer quests use DateTime.UtcNow ticks and remain completed for 24 hours. -->
  <!-- Source: server-scripts/Utils.cs:GetDailyAdventurerQuest — the daily offer requires recommendedLevel <= level.current, recommendedVeteranLevel <= GetTotalVeteranPoints(), and !HasCompletedToday. -->
  <section id="how-it-works" class="space-y-3">
    <h2 class="text-xl font-semibold">Which quest comes next?</h2>
    <p class="text-sm max-w-2xl leading-relaxed">
      All taskgivers offer the first quest in the queue that matches your level
      and total Veteran Points and is off cooldown. Recommended levels range
      from {questLevelRange}.
    </p>
    <dl
      class="grid divide-y rounded-xl border bg-muted/20 md:grid-cols-2 md:divide-x md:divide-y-0"
    >
      <div class="space-y-2 p-5">
        <dt class="text-sm text-muted-foreground">Daily shuffle</dt>
        <dd class="text-2xl font-semibold tabular-nums">{queueResetTime}</dd>
        <dd class="text-sm">
          {#if mounted}Next shuffle in {timeUntilReset} ({localResetTime} local).{:else}The
            order changes at midnight UTC.{/if}
        </dd>
      </div>
      <div class="space-y-2 p-5">
        <dt class="text-sm text-muted-foreground">Per character, per quest</dt>
        <dd
          class="text-2xl font-semibold tabular-nums text-amber-800 dark:text-amber-300"
        >
          24 hours
        </dd>
        <dd class="text-sm">
          Finish at 23:00 UTC and that quest stays on cooldown until 23:00 UTC
          the next day.
        </dd>
      </div>
    </dl>
  </section>
  <section id="adventurer-quests" class="space-y-4">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 class="flex items-center gap-2 text-xl font-semibold">
          <Scroll class="h-5 w-5 text-orange-500" />
          Adventurer Quests ({formatNumber(data.quests.length)})
        </h2>
      </div>
      {#if hasClassRewards}
        <div class="js-only flex flex-wrap gap-1">
          <!-- Source: server-scripts/ScriptableQuest.cs:144-177 — quest rewards cover all eight playable classes -->
          {#each ALL_CLASS_IDS as playerClass (playerClass)}
            {@const config = CLASS_CONFIG[playerClass]}
            <button
              type="button"
              class="min-h-11 rounded px-2 py-1 text-sm aria-pressed:bg-muted aria-pressed:ring-1"
              aria-pressed={selectedClass === playerClass}
              title={`Show ${config.name} class rewards`}
              onclick={() => (selectedClass = playerClass)}
            >
              {config.abbrev}
            </button>
          {/each}
        </div>
      {/if}
    </div>

    <div class="js-only rounded-lg border bg-muted/15 p-4">
      <div
        class="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_auto] 2xl:items-center"
      >
        <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-sm">Queue Date</span>
            <button
              type="button"
              class="rounded-md border bg-background px-3 py-1.5 text-sm transition-colors hover:bg-muted"
              onclick={() => setDateOffset(0)}
            >
              Today
            </button>
            <button
              type="button"
              class="rounded-md border bg-background px-3 py-1.5 text-sm transition-colors hover:bg-muted"
              onclick={() => setDateOffset(1)}
            >
              Tomorrow
            </button>
            <input
              type="date"
              aria-label="Queue date"
              bind:value={selectedDate}
              onchange={() => (selectedSort = "queue")}
              class="field-text rounded-md border bg-background px-3 py-1.5"
            />
          </div>

          <label class="flex items-center gap-2 text-sm">
            <span class="text-muted-foreground">Sort</span>
            <select
              bind:value={selectedSort}
              class="field-text rounded-md border bg-background px-2 py-1"
            >
              <option value="queue">Selected Queue Order</option>
              <option value="level">Level</option>
              <option value="name">Name</option>
              <option value="adventuring">Adventuring Gain</option>
            </select>
          </label>

          <label class="flex items-center gap-2 text-sm">
            <span class="text-muted-foreground">Type</span>
            <select
              bind:value={selectedType}
              class="field-text rounded-md border bg-background px-2 py-1"
            >
              {#each typeOptions as type (type)}
                <option value={type}>{type}</option>
              {/each}
            </select>
          </label>
        </div>
      </div>
    </div>
    <div class="overflow-hidden rounded-lg border">
      <noscript>
        <p class="p-3 text-sm">
          Queue order for {selectedDate} UTC.
        </p>
      </noscript>
      <ScrollRegion label="Quest queue">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="p-3 text-right font-medium">#</th>
              <th class="p-3 text-left font-medium">Type</th>
              <th class="p-3 text-left font-medium">Quest</th>
              <th class="p-3 text-left font-medium">Objective</th>
              <th class="p-3 text-left font-medium">Rewards</th>
              {#if hasClassRewards}
                <th class="p-3 text-left font-medium">Class Reward</th>
              {/if}
              <th class="p-3 text-right font-medium">Adventuring</th>
              <th class="p-3 text-right font-medium">Rec. Level</th>
              <th class="p-3 text-right font-medium">
                Veteran Points Required
              </th>
            </tr>
          </thead>
          <tbody>
            {#each !mounted || fullQueue ? displayedQuests : displayedQuests.slice(0, previewSize) as quest (quest.id)}
              <tr class="border-t hover:bg-muted/25">
                <td class="p-3 text-right text-muted-foreground">
                  {queueRank.get(quest.id) ?? "—"}
                </td>
                <td class="p-3">
                  <QuestTypeBadge type={quest.display_type} />
                </td>
                <td class="p-3">
                  <a href="/quests/{quest.id}" class="reference-link">
                    {quest.name}
                  </a>
                </td>
                <td class="p-3">
                  {#if quest.objectives.length > 0}
                    {#each quest.objectives as objective (objective.target_id)}
                      <div class="flex items-center gap-1">
                        {#if objective.type === "kill"}
                          <EntityLink
                            href="/monsters/{objective.target_id}"
                            name={objective.target_name}
                            domain="monster"
                            entityId={objective.target_id}
                            imageKind="primary"
                            imageAvailable={data.monsterImagePaths[
                              objective.target_id
                            ]}
                            variant="reference"
                            size={28}
                            fallback={Skull}
                          />
                        {:else}
                          {@const link = data.itemLinkData[objective.target_id]}
                          <ItemLink
                            itemId={objective.target_id}
                            itemName={objective.target_name}
                            quality={link.quality}
                            tooltipHtml={link.tooltipHtml}
                            imageAvailable={link.imagePath}
                            variant="reference"
                            fallback={Package}
                          />
                        {/if}
                        <span class="text-muted-foreground">
                          ×{formatNumber(objective.amount)}
                        </span>
                      </div>
                    {/each}
                  {:else}
                    <span class="text-muted-foreground">—</span>
                  {/if}
                </td>
                <td class="p-3">
                  <div class="mb-1 text-sm tabular-nums">
                    <span class="text-amber-800 dark:text-amber-300">
                      {formatNumber(quest.reward_gold)} gold
                    </span>
                    · {formatNumber(quest.reward_experience)} XP
                  </div>
                  {#each quest.reward_items.filter((i) => i.class_specific === null) as item (item.item_id + ":" + item.class_specific)}
                    {@const link = data.itemLinkData[item.item_id]}
                    <div>
                      <ItemLink
                        itemId={item.item_id}
                        itemName={item.item_name}
                        quality={link.quality}
                        tooltipHtml={link.tooltipHtml}
                        imageAvailable={link.imagePath}
                        variant="reference"
                        fallback={Package}
                      />{#if item.amount > 1}
                        ×{item.amount}{/if}
                    </div>
                  {:else}
                    <span class="text-muted-foreground">—</span>
                  {/each}
                </td>
                {#if hasClassRewards}
                  <td class="p-3">
                    {#each quest.reward_items.filter((i) => i.class_specific && (!mounted || i.class_specific.toLowerCase() === selectedClass)) as item (item.item_id + ":" + item.class_specific)}
                      {@const link = data.itemLinkData[item.item_id]}
                      <div>
                        {#if !mounted}{item.class_specific} ·
                        {/if}<ItemLink
                          itemId={item.item_id}
                          itemName={item.item_name}
                          quality={link.quality}
                          tooltipHtml={link.tooltipHtml}
                          imageAvailable={link.imagePath}
                          variant="reference"
                          fallback={Package}
                        />{#if item.amount > 1}
                          ×{item.amount}{/if}
                      </div>
                    {:else}
                      <span class="text-muted-foreground">—</span>
                    {/each}
                  </td>
                {/if}
                <td class="p-3 text-right">
                  {#if quest.reward_adventuring_skill > 0}
                    <span
                      class="rounded-full bg-emerald-500/10 px-2 py-0.5 text-sm text-emerald-800 dark:text-emerald-300"
                    >
                      +{(quest.reward_adventuring_skill * 100).toFixed(2)}%
                    </span>
                  {:else}
                    <span class="text-muted-foreground">—</span>
                  {/if}
                </td>
                <td class="p-3 text-right">{quest.level_recommended}</td>
                <td class="p-3 text-right">
                  {quest.veteran_level_recommended || "None"}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ScrollRegion>
      {#if mounted && displayedQuests.length > previewSize}<button
          type="button"
          class="min-h-11 w-full border-t text-sm font-medium hover:bg-muted"
          aria-expanded={fullQueue}
          onclick={() => (fullQueue = !fullQueue)}
        >
          {fullQueue
            ? "Show first " + previewSize + " quests"
            : "Show all " + displayedQuests.length + " quests"}
        </button>{/if}
    </div>
  </section>

  <section id="adventurer-vendor-unlocks" class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="flex items-center gap-2 text-xl font-semibold">
          <Store class="h-5 w-5 text-amber-500" />
          Adventurer Vendor Unlocks ({formatNumber(data.vendorUnlocks.length)})
        </h2>
      </div>

      <label class="flex items-center gap-2 text-sm">
        <span class="text-muted-foreground">Requirement</span>
        <select
          bind:value={selectedUnlockRequirement}
          class="field-text rounded-md border bg-background px-2 py-1"
        >
          {#each unlockRequirementOptions as requirement (requirement)}
            <option value={requirement}>{requirement}</option>
          {/each}
        </select>
      </label>
    </div>

    <div class="divide-y border-y">
      {#each vendorUnlockGroups as group (group.requirement)}
        <details open={selectedUnlockRequirement !== "All"}>
          <summary class="cursor-pointer py-4 font-medium">
            {group.requirement} Adventuring · {group.unlocks.length}
            {group.unlocks.length === 1 ? "item" : "items"}
          </summary>
          <div class="grid gap-4 pb-5 sm:grid-cols-2 lg:grid-cols-3">
            {#each group.unlocks as unlock (unlock.item_id)}
              <div class="rounded-md border bg-muted/10 p-3">
                <ItemLink
                  variant="reference"
                  fallback={Package}
                  itemId={unlock.item_id}
                  itemName={unlock.item_name}
                  quality={unlock.quality}
                  tooltipHtml={unlock.tooltip_html}
                  imageAvailable={unlock.visual_public_path}
                />
                {#if unlock.standing > 0 || !sellerLabel(unlock.sold_by.length)}
                  <div class="mt-1 text-sm text-muted-foreground">
                    Sold by
                    {#each unlock.sold_by as seller, index (seller.npc_id)}
                      <a href="/npcs/{seller.npc_id}" class="reference-link">
                        {seller.npc_name}
                      </a>{#if unlock.standing > 0}
                        · {seller.faction}
                        {unlock.standingLabel ??
                          formatNumber(unlock.standing)}{/if}{index <
                      unlock.sold_by.length - 1
                        ? ", "
                        : ""}
                    {/each}
                  </div>
                {/if}
                <div class="mt-2 flex flex-wrap gap-1.5">
                  {#each unlock.currencies as currency (currency.item_id ?? currency.item_name)}
                    {#if currency.item_id}
                      <a
                        href="/items/{currency.item_id}"
                        class="rounded-full border bg-muted/40 px-2 py-0.5 text-sm reference-link transition-colors hover:bg-muted"
                      >
                        {formatNumber(currency.price)}
                        {currency.item_name}
                      </a>
                    {:else}
                      <span
                        class="rounded-full border bg-muted/40 px-2 py-0.5 text-sm text-muted-foreground"
                      >
                        {formatNumber(currency.price)}
                        {currency.item_name}
                      </span>
                    {/if}
                  {/each}
                </div>
              </div>
            {/each}
          </div>
        </details>
      {/each}
    </div>
  </section>

  <section class="grid gap-6 lg:grid-cols-2">
    {#if data.questGivers.length > 0}
      <details id="adventurer-taskgivers" class="space-y-4">
        <summary class="cursor-pointer py-3 text-lg font-semibold">
          <Users class="inline h-5 w-5 text-blue-500" />
          Adventurer Taskgivers ({formatNumber(data.questGivers.length)})
        </summary>
        <div class="grid gap-3">
          {#each data.questGivers as giver (giver.npc_id)}
            <article
              class="rounded-lg border p-4 transition-colors hover:bg-muted/15"
            >
              <div class="flex items-start justify-between gap-3">
                <div>
                  <EntityLink
                    href="/npcs/{giver.npc_id}"
                    name={giver.npc_name}
                    domain="npc"
                    entityId={giver.npc_id}
                    imageKind="primary"
                    imageAvailable={data.npcImagePaths[giver.npc_id]}
                    variant="reference"
                    size={28}
                    fallback={User}
                  />
                  <div class="mt-1 text-sm text-muted-foreground">
                    <a href="/zones/{giver.zone_id}" class="reference-link">
                      {giver.zone_name}
                    </a>
                    <span> / {giver.sub_zone_name ?? "Unknown area"}</span>
                  </div>
                </div>
                <MapLink entityId={giver.npc_id} entityType="npc" compact />
              </div>
            </article>
          {/each}
        </div>
      </details>
    {/if}

    {#if data.merchants.length > 0}
      <details id="adventurer-vendors" class="space-y-4">
        <summary class="cursor-pointer py-3 text-lg font-semibold">
          <Store class="inline h-5 w-5 text-amber-500" />
          Adventurer Vendors ({formatNumber(data.merchants.length)})
        </summary>
        <div class="grid gap-3">
          {#each data.merchants as merchant (merchant.npc_id)}
            <article
              class="rounded-lg border p-4 transition-colors hover:bg-muted/15"
            >
              <div class="flex items-start justify-between gap-3">
                <div>
                  <EntityLink
                    href="/npcs/{merchant.npc_id}"
                    name={merchant.npc_name}
                    domain="npc"
                    entityId={merchant.npc_id}
                    imageKind="primary"
                    imageAvailable={data.npcImagePaths[merchant.npc_id]}
                    variant="reference"
                    size={28}
                    fallback={User}
                  />
                  <div class="mt-1 text-sm text-muted-foreground">
                    <a href="/zones/{merchant.zone_id}" class="reference-link">
                      {merchant.zone_name}
                    </a>
                    <span> / {merchant.sub_zone_name ?? "Unknown area"}</span>
                  </div>
                </div>
                <MapLink entityId={merchant.npc_id} entityType="npc" compact />
              </div>
            </article>
          {/each}
        </div>
      </details>
    {/if}
  </section>
</div>
