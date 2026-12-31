<script lang="ts">
  import SectionHeading from "#lib/components/page/SectionHeading.svelte";
  import RowMap, { mapColumn } from "#lib/components/RowMap.svelte";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import { formatNumber } from "#lib/utils/format.ts";
  import {
    DataTable,
    DataTableFacetedFilter,
    DataTableRangeFilter,
    type ColumnDef,
    type Cell,
    type Row,
    type Header,
    type TanstackTable,
  } from "#lib/components/ui/data-table/index.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import { buildCollectionPage } from "#lib/seo/jsonld.ts";
  import ClassPills from "#lib/components/ClassPills.svelte";
  import { formatClassName } from "#lib/utils/classes.ts";
  import QuestTypeBadge from "#lib/components/QuestTypeBadge.svelte";
  import QuestFlagBadges from "#lib/components/QuestFlagBadges.svelte";
  import {
    compareRecommendedLevels,
    formatRecommendedLevel,
    QUEST_FLAG_CONFIG,
  } from "#lib/utils/quests.ts";
  import SeasonIcons from "#lib/components/SeasonIcons.svelte";
  import { SEASONS } from "#lib/data/seasonal-events.ts";

  let { data } = $props();

  const collectionNode = $derived(
    buildCollectionPage({
      path: "/quests",
      name: "Quests — Ancient Kingdoms Compendium",
      description: `Searchable database of ${formatNumber(data.quests.length)} quests in Ancient Kingdoms.`,
      items: data.quests.map((quest) => ({
        name: quest.name,
        path: `/quests/${quest.id}`,
      })),
    }),
  );

  const PAGE_SIZE = 20;

  // Get unique display types from data for filter options
  const uniqueDisplayTypes = $derived(
    Array.from(new Set(data.quests.map((q) => q.display_type))).sort(),
  );

  const zones = $derived(
    [...new Set(data.quests.flatMap((q) => q.offerZones))].sort(),
  );
  // Get unique classes for filter
  const uniqueClasses = $derived(
    Array.from(
      new Set(data.quests.flatMap((q) => q.class_requirements)),
    ).sort(),
  );

  // Add virtual columns for filtering
  const isRegularQuest = (q: (typeof data.quests)[number]) =>
    !q.is_main_quest &&
    !q.is_epic_quest &&
    !q.is_adventurer_quest &&
    q.seasons.length === 0;

  const dataWithVirtual = $derived(
    data.quests.map((q) => ({
      ...q,
      display_type_filter: q.display_type,
      flags_filter: [
        q.is_main_quest ? "main" : null,
        q.is_epic_quest ? "epic" : null,
        q.is_adventurer_quest ? "daily" : null,
        q.is_repeatable ? "repeatable" : null,
        isRegularQuest(q) ? "regular" : null,
      ].filter(Boolean) as string[],
    })),
  );

  type QuestRow = (typeof dataWithVirtual)[number];

  const columns: ColumnDef<QuestRow>[] = [
    {
      accessorKey: "name",
      meta: { wrap: true },
      enableHiding: false,
      minSize: 240,
    },
    {
      accessorKey: "display_type",
      size: 122,
    },
    {
      id: "flags",
      size: 130,
      enableSorting: false,
      accessorFn: (row) => {
        const flags: string[] = [];
        if (row.is_main_quest) flags.push("Main");
        if (row.is_epic_quest) flags.push("Epic");
        if (row.is_adventurer_quest) flags.push("Adventurer");
        if (row.is_repeatable) flags.push("Repeatable");
        return flags.join(" ");
      },
    },
    {
      id: "quest_giver",
      meta: { wrap: true },
      size: 196,
      accessorFn: (row) => row.quest_giver_name || "",
    },
    {
      id: "class",
      size: 180,
      enableSorting: false,
      accessorFn: (row) => row.class_requirements.join(", "),
      getUniqueValues: (row) =>
        row.class_requirements.length ? row.class_requirements : uniqueClasses,
      filterFn: (row, _columnId, filterValue: string[]) => {
        const classes = row.original.class_requirements;
        if (!filterValue || filterValue.length === 0) return true;
        return !classes.length || classes.some((c) => filterValue.includes(c));
      },
    },
    {
      accessorKey: "level_required",
      size: 122,
      filterFn: (
        row,
        _columnId,
        filterValue: [number | null, number | null],
      ) => {
        // Filter matches if quest level range overlaps with filter range
        const reqLevel = row.original.level_required || 0;
        const recLevel = row.original.level_recommended || reqLevel;
        if (!filterValue) return true;
        const [filterMin, filterMax] = filterValue;
        if (filterMin === null && filterMax === null) return true;

        // Quest range: [reqLevel, recLevel]
        // Filter range: [filterMin, filterMax]
        // Ranges overlap if: questMin <= filterMax AND questMax >= filterMin
        const questMin = Math.min(reqLevel, recLevel);
        const questMax = Math.max(reqLevel, recLevel);

        if (filterMax !== null && questMin > filterMax) return false;
        if (filterMin !== null && questMax < filterMin) return false;
        return true;
      },
    },
    {
      accessorKey: "level_recommended",
      sortFn: (a, b) => compareRecommendedLevels(a.original, b.original),
      size: 122,
    },
    {
      id: "display_type_filter",
      accessorKey: "display_type_filter",
      enableHiding: false,
      filterFn: (row, columnId, filterValue: string[]) => {
        const type = row.getValue(columnId) as string;
        if (!filterValue || filterValue.length === 0) return true;
        return filterValue.includes(type);
      },
    },
    {
      id: "flags_filter",
      accessorKey: "flags_filter",
      enableHiding: false,
      getUniqueValues: (row) => row.flags_filter,
      filterFn: (row, columnId, filterValue: string[]) => {
        const flags = row.getValue(columnId) as string[];
        if (!filterValue || filterValue.length === 0) return true;
        return flags.some((f) => filterValue.includes(f));
      },
    },
    {
      id: "zone",
      accessorFn: (row) => row.offerZones,
      enableHiding: false,
      getUniqueValues: (row) => row.offerZones,
      filterFn: (row, _, values: string[]) =>
        !values?.length ||
        row.original.offerZones.some((z) => values.includes(z)),
    },
    {
      id: "season",
      accessorFn: (row) => row.seasons,
      enableHiding: false,
      getUniqueValues: (row) => [...row.seasons],
      filterFn: (row, _columnId, values: string[]) =>
        !values?.length ||
        row.original.seasons.some((season) => values.includes(season)),
    },
    mapColumn,
  ];

  const columnLabels: Record<string, string> = {
    map: "Map",
    name: "Name",
    display_type: "Type",
    level_required: "Req. Level",
    level_recommended: "Rec. Level",
    flags: "Categories",
    class: "Class",
    quest_giver: "Quest Giver",
    display_type_filter: "Type Filter",
    flags_filter: "Categories Filter",
    zone: "Starting zone",
    season: "Season",
  };
</script>

{#snippet renderHeader({ header }: { header: Header<QuestRow, unknown> })}
  {#if header.id === "display_type_filter" || header.id === "flags_filter"}
    <span></span>
  {:else if header.id === "level_required" || header.id === "level_recommended"}
    <span class="ml-auto">{columnLabels[header.id] ?? header.id}</span>
  {:else}
    {columnLabels[header.id] ?? header.id}
  {/if}
{/snippet}

{#snippet renderCell({
  cell,
  row,
}: {
  cell: Cell<QuestRow, unknown>;
  row: Row<QuestRow>;
})}
  {#if cell.column.id === "map"}
    <RowMap entityType="quest" row={row.original} />
  {:else if cell.column.id === "name"}
    <div class="flex items-center gap-1.5">
      <a href="/quests/{row.original.id}" class="reference-link">
        {row.original.name}
      </a>
      <SeasonIcons seasons={row.original.seasons} />
    </div>
    <div class="mt-1 whitespace-normal text-sm text-muted-foreground md:hidden">
      {[
        row.original.level_required
          ? "Requires Lv. " + row.original.level_required
          : null,
        ...row.original.class_requirements,
        row.original.quest_giver_name,
      ]
        .filter(Boolean)
        .join(" · ")}
    </div>
  {:else if cell.column.id === "display_type"}
    <QuestTypeBadge type={row.original.display_type} />
  {:else if cell.column.id === "level_required"}
    <span class="ml-auto">
      {row.original.level_required > 0 ? row.original.level_required : "-"}
    </span>
  {:else if cell.column.id === "level_recommended"}
    <span class="ml-auto">
      {row.original.level_recommended > 0
        ? formatRecommendedLevel(
            row.original.level_recommended,
            row.original.veteran_level_recommended,
          )
        : "-"}
    </span>
  {:else if cell.column.id === "flags"}
    <QuestFlagBadges quest={row.original} />
  {:else if cell.column.id === "class"}
    <ClassPills
      classes={row.original.class_requirements.map((c) => c.toLowerCase())}
    />
  {:else if cell.column.id === "quest_giver"}
    {#if row.original.quest_giver_id && row.original.quest_giver_name}
      <div class="flex items-center gap-1">
        <EntityLink
          href="/npcs/{row.original.quest_giver_id}"
          name={row.original.quest_giver_name}
          domain="npc"
          entityId={row.original.quest_giver_id}
          imageKind="primary"
          imageAvailable={data.giverImagePaths[row.original.quest_giver_id]}
          variant="reference"
          fallback="npc"
          size={28}
        />
        {#if row.original.quest_giver_count > 1}
          <span class="text-muted-foreground">
            +{formatNumber(row.original.quest_giver_count - 1)}
          </span>
        {/if}
      </div>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "display_type_filter" || cell.column.id === "flags_filter"}
    <!-- Hidden filter columns -->
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderToolbar({ table }: { table: TanstackTable<QuestRow> })}
  {@const typeCol = table.getColumn("display_type_filter")}
  {@const flagsCol = table.getColumn("flags_filter")}
  {@const classCol = table.getColumn("class")}
  {@const levelCol = table.getColumn("level_required")}
  {@const seasonCol = table.getColumn("season")}
  {@const zoneCol = table.getColumn("zone")}
  {#if zoneCol}<DataTableFacetedFilter
      column={zoneCol}
      title="Starting Zone"
      options={zones.map((value) => ({ value, label: value }))}
    />{/if}
  {#if typeCol}
    <DataTableFacetedFilter
      column={typeCol}
      title="Type"
      options={uniqueDisplayTypes.map((t) => ({
        label: t,
        value: t,
      }))}
    />
  {/if}
  {#if flagsCol}
    <DataTableFacetedFilter
      column={flagsCol}
      title="Categories"
      options={[
        ...QUEST_FLAG_CONFIG.map((f) => ({ label: f.label, value: f.key })),
        { label: "Regular", value: "regular" },
      ]}
    />
  {/if}
  {#if classCol}
    <DataTableFacetedFilter
      column={classCol}
      title="Class"
      options={uniqueClasses.map((c) => ({
        label: formatClassName(c),
        value: c,
      }))}
    />
  {/if}
  {#if levelCol}
    <DataTableRangeFilter column={levelCol} title="Level" />
  {/if}
  {#if seasonCol}
    <DataTableFacetedFilter
      column={seasonCol}
      title="Season"
      options={Object.entries(SEASONS)
        .filter(([value]) =>
          data.quests.some((quest) =>
            quest.seasons.some((season) => season === value),
          ),
        )
        .map(([value, season]) => ({ value, label: season.name }))}
    />
  {/if}
{/snippet}

<Seo
  title="Quests - Ancient Kingdoms"
  pagination={data.crawlable}
  description={`${formatNumber(data.quests.length)} quests — main story, epic, adventurer, and repeatable. Browse objectives, level gates, rewards, and prerequisite chains.`}
  path="/quests"
/>

{#if data.crawlable.page === 1}
  <JsonLd node={collectionNode} />
{/if}

<div class="container mx-auto px-4 py-6 sm:px-8 sm:py-8 space-y-6">
  <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Quests" }]} />

  <h1 class="text-3xl font-bold">Quests</h1>
  <DataTable
    crawlable={data.crawlable}
    data={dataWithVirtual}
    {columns}
    {columnLabels}
    {renderCell}
    {renderHeader}
    {renderToolbar}
    pageSize={PAGE_SIZE}
    initialSorting={[{ id: "name", desc: false }]}
    initialColumnVisibility={{
      display_type_filter: false,
      flags_filter: false,
      zone: false,
      season: false,
    }}
    urlKey="quests"
    showPagination={true}
    showSearch={true}
    showColumnToggle={true}
    zebraStripe={true}
    paginateStaticHtml={true}
    searchPlaceholder="Search quests..."
    class="bg-muted/30"
  />

  <section id="how-quests-work" class="space-y-4">
    <SectionHeading topic="mechanics">How Quests Work</SectionHeading>
    <div
      class="self-start overflow-hidden rounded-md border bg-muted/30 text-sm"
    >
      <ol class="divide-y [&>li:nth-child(even)]:bg-muted/30">
        <!-- Source: server-scripts/PlayerQuests.cs:CanAcceptInternal,UserCode_CmdShareQuest__Int32; server-scripts/UIQuestSlot.cs:Awake — any one completed predecessor meets the prerequisite, and the quest log's share button offers an active quest to party members. -->
        <li class="grid grid-cols-[1.5rem_1fr] gap-3 px-4 py-2.5">
          <span class="text-sm tabular-nums text-muted-foreground">1</span>
          <div>
            <p class="font-medium">Accept the quest.</p>
            <p class="mt-0.5 text-pretty text-sm text-muted-foreground">
              If it lists several prerequisite quests, completing any one of
              them is enough. A party member who has the quest can also share it
              with you from their quest log.
            </p>
          </div>
        </li>
        <!-- Source: server-scripts/PlayerQuests.cs:CanStartQuest; server-scripts/UIQuests.cs:activeQuestLimit; server-scripts/Player.cs:questsTracking — the quest log permits 30 active quests; tracking a fourth removes the oldest from tracking only. -->
        <li class="grid grid-cols-[1.5rem_1fr] gap-3 px-4 py-2.5">
          <span class="text-sm tabular-nums text-muted-foreground">2</span>
          <div>
            <p class="font-medium">Track up to 3 quests.</p>
            <p class="mt-0.5 text-pretty text-sm text-muted-foreground">
              You can have 30 active quests. Tracking a fourth untracks the
              oldest one, which stays active.
            </p>
          </div>
        </li>
        <!-- Source: server-scripts/PlayerQuests.cs:UserCode_CmdAbandon__String — abandoning removes the quest record, including its progress. -->
        <li class="grid grid-cols-[1.5rem_1fr] gap-3 px-4 py-2.5">
          <span class="text-sm tabular-nums text-muted-foreground">3</span>
          <div>
            <p class="font-medium">Complete the objective.</p>
            <p class="mt-0.5 text-pretty text-sm text-muted-foreground">
              If you abandon a quest, you lose all progress on it.
            </p>
          </div>
        </li>
        <!-- Source: server-scripts/Player.cs:UserCode_TargetCompletedQuest__Int32__Int64; server-scripts/PlayerQuests.cs:CountComplete,TryStartQuest — each turn-in checks the completed quests in the log against 10, 20, 30 and 50. Accepting a daily quest again replaces its old entry, so it counts once. -->
        <li class="grid grid-cols-[1.5rem_1fr] gap-3 px-4 py-2.5">
          <span class="text-sm tabular-nums text-muted-foreground">4</span>
          <div>
            <p class="font-medium">Turn in the quest.</p>
            <p class="mt-0.5 text-pretty text-sm text-muted-foreground">
              Your 10th, 20th, 30th, and 50th finished quests unlock the
              <a href="/achievements#quests" class="reference-link">
                quest achievements
              </a>. A daily quest counts once, however often you repeat it.
            </p>
          </div>
        </li>
      </ol>
    </div>
  </section>

  <section id="quest-types" class="space-y-4">
    <SectionHeading topic="objective">Quest Types</SectionHeading>
    <ScrollRegion
      label="Quest Objectives and Turn-In Rules"
      class=" rounded-md border bg-muted/30"
    >
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b">
            <th class="h-10 whitespace-nowrap px-4 text-left font-medium">
              Type
            </th>
            <th class="h-10 whitespace-nowrap px-4 text-left font-medium">
              What Counts
            </th>
            <th class="h-10 whitespace-nowrap px-4 text-left font-medium">
              At Turn-In
            </th>
          </tr>
        </thead>
        <tbody class="[&>tr:nth-child(even)>*]:bg-muted/30">
          <!-- Source: server-scripts/PlayerQuests.cs:UserCode_CmdAbandon__String,TryStartQuest,TargetQuestStarted,UserCode_CmdAccept__NetworkIdentity__Int32; server-scripts/KillQuest.cs:OnKilled — kill and location progress advances only for accepted quests. -->
          <tr class="border-b last:border-0">
            <td class="px-4 py-2"><QuestTypeBadge type="Kill" /></td>
            <td class="px-4 py-2">Kills after you accept</td>
            <td class="px-4 py-2 text-muted-foreground">Nothing is taken</td>
          </tr>
          <tr class="border-b last:border-0">
            <td class="px-4 py-2"><QuestTypeBadge type="Discover" /></td>
            <td class="px-4 py-2">Reaching the place after you accept</td>
            <td class="px-4 py-2 text-muted-foreground">Nothing is taken</td>
          </tr>
          <!-- Source: server-scripts/PlayerQuests.cs:TryStartQuest; server-scripts/LocationQuest.cs:OnLocation,IsFulfilled — Find quests start fulfilled on acceptance. -->
          <tr class="border-b last:border-0">
            <td class="px-4 py-2"><QuestTypeBadge type="Find" /></td>
            <td class="px-4 py-2">Done as soon as you accept</td>
            <td class="px-4 py-2 text-muted-foreground">
              Talk to the completion NPC
            </td>
          </tr>
          <!-- Source: server-scripts/GatherInventoryQuest.cs:IsFulfilled; server-scripts/EpicGatherQuest.cs:IsFulfilled,MeetsAdditionalRequirements — a quest without items is fulfilled once its books are read and its profession levels reached. -->
          <tr class="border-b last:border-0">
            <td class="px-4 py-2"><QuestTypeBadge type="Talk" /></td>
            <td class="px-4 py-2">
              Done as soon as you accept, unless the quest also asks for a book
              or a profession level. Those count even from before.
            </td>
            <td class="px-4 py-2 text-muted-foreground">
              Talk to the completion NPC
            </td>
          </tr>
          <!-- Source: server-scripts/GatherQuest.cs:OnGatherQuestItem,IsFulfilled; server-scripts/PlayerQuests.cs:isGatherQuestNeededItem — Gather quests record items collected after acceptance. -->
          <tr class="border-b last:border-0">
            <td class="px-4 py-2"><QuestTypeBadge type="Gather" /></td>
            <td class="px-4 py-2">Items you gather after you accept</td>
            <td class="px-4 py-2 text-muted-foreground">
              You need not keep the items
            </td>
          </tr>
          <!-- Source: server-scripts/GatherInventoryQuest.cs:IsFulfilled,OnCompleted — Have checks current items without removal; Deliver removes them, taking an equipped required item when inventory has too few, and keeps stored keys. -->
          <tr class="border-b last:border-0">
            <td class="px-4 py-2"><QuestTypeBadge type="Have" /></td>
            <td class="px-4 py-2">
              Items, keys, or equipped items you hold, even from before
            </td>
            <td class="px-4 py-2 text-muted-foreground">You keep the items</td>
          </tr>
          <tr class="border-b last:border-0">
            <td class="px-4 py-2"><QuestTypeBadge type="Deliver" /></td>
            <td class="px-4 py-2">Items you hold, even from before</td>
            <td class="px-4 py-2 text-muted-foreground">
              The items are taken. An equipped required item is taken if
              inventory has too few. Keys stay.
            </td>
          </tr>
          <!-- Source: server-scripts/EquipItemQuest.cs:IsFulfilled — fulfilled while every listed item is equipped. -->
          <tr class="border-b last:border-0">
            <td class="px-4 py-2"><QuestTypeBadge type="Equip" /></td>
            <td class="px-4 py-2">Every listed item equipped at once</td>
            <td class="px-4 py-2 text-muted-foreground">You keep the items</td>
          </tr>
          <!-- Source: server-scripts/AlchemyQuest.cs:IsFulfilled; server-scripts/Player.cs:UserCode_CmdMakePotion__Int32 — brewing a matching potion advances only active, incomplete quests, and the quest is fulfilled at the target count. -->
          <tr class="border-b last:border-0">
            <td class="px-4 py-2"><QuestTypeBadge type="Brew" /></td>
            <td class="px-4 py-2">Potions you brew after you accept</td>
            <td class="px-4 py-2 text-muted-foreground">Nothing is taken</td>
          </tr>
        </tbody>
      </table>
    </ScrollRegion>
  </section>
</div>
