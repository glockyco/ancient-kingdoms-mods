<script lang="ts">
  import {
    compareRecommendedLevels,
    formatRecommendedLevel,
  } from "#lib/utils/quests.ts";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import {
    DataTable,
    type Cell,
    type ColumnDef,
    type Row,
  } from "#lib/components/ui/data-table/index.ts";
  import PageFrame from "#lib/components/page/PageFrame.svelte";
  import PageHeader from "#lib/components/page/PageHeader.svelte";
  import PageSection from "#lib/components/page/PageSection.svelte";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import RedactedEntry from "#lib/components/RedactedEntry.svelte";
  import RoleBadges from "#lib/components/RoleBadges.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import {
    FACTION_ACCENTS,
    FACTION_ACCENT_FALLBACK,
  } from "#lib/constants/factions.ts";
  import type {
    FactionChestRow,
    FactionGatedItemRow,
    FactionHouseRow,
    FactionInvasionGrantRow,
    FactionMemberRow,
    FactionMonsterRow,
    FactionNpcKillRow,
    FactionQuestGrantRow,
    FactionQuestRequirementRow,
    FactionVendorRow,
  } from "#lib/queries/factions.server.ts";
  import {
    monsterKillReputation,
    npcKillReputation,
    type KillReputationDirection,
  } from "#lib/utils/killReputation.ts";
  import {
    FACTION_VENDOR_REPUTATION,
    reputationTierName,
  } from "#lib/utils/reputation.ts";
  import Box from "@lucide/svelte/icons/box";
  import Skull from "@lucide/svelte/icons/skull";
  import User from "@lucide/svelte/icons/user";
  import Package from "@lucide/svelte/icons/package";

  let { data } = $props();

  const accent = $derived(
    FACTION_ACCENTS[data.faction.id] ?? FACTION_ACCENT_FALLBACK,
  );
  const FactionIcon = $derived(accent.icon);

  // Chests have no names, so a chest is named by its zone.
  const chestName = (chest: FactionChestRow) =>
    chest.zone_name ? `Chest in ${chest.zone_name}` : "Chest";
  const GAIN_CLASS = "text-positive";
  const LOSS_CLASS = "text-negative";

  const hasUnlocks = $derived(
    data.faction.vendors.length > 0 ||
      data.faction.gatedItems.length > 0 ||
      data.faction.houses.length > 0 ||
      data.faction.questRequirements.length > 0 ||
      data.faction.redactedQuestRequirements > 0,
  );

  // Opening a chest helps The Forsaken and hurts every other faction.
  const chestsImprove = $derived(data.faction.id === "the_forsaken");
  const canGain = $derived(
    data.faction.monstersImprove.length > 0 ||
      data.faction.questGrants.length > 0 ||
      data.faction.invasionGrants.length > 0 ||
      data.faction.npcKillsImprove.length > 0 ||
      (chestsImprove && data.faction.chests.length > 0),
  );
  const canLose = $derived(
    data.faction.monstersDecrease.length > 0 ||
      data.faction.npcKillsDecrease.length > 0 ||
      (!chestsImprove && data.faction.chests.length > 0),
  );

  // One row stands for the redacted quests that need standing, without naming
  // any or saying how much they need.
  const questRequirementRows = $derived<FactionQuestRequirementRow[]>([
    ...data.faction.questRequirements,
    ...(data.faction.redactedQuestRequirements > 0
      ? [
          {
            id: "",
            name: "",
            required_value: 0,
            giver_id: null,
            giver_name: null,
            givers: [],
            redacted: data.faction.redactedQuestRequirements,
          },
        ]
      : []),
  ]);

  /**
   * Magnitude the kill applies to *this* faction. The shared helpers group
   * every faction of a kill into one effect per direction, so pick the effect
   * that both matches the direction and names this faction.
   */
  function monsterAmount(
    monster: FactionMonsterRow,
    direction: KillReputationDirection,
  ): string {
    const effect = monsterKillReputation(monster).find(
      (e) =>
        e.direction === direction && e.factions.includes(data.faction.name),
    );
    if (!effect) return "-";
    return effect.amount_min === effect.amount_max
      ? formatNumber(effect.amount_min, { decimals: 2 })
      : formatRange(
          formatNumber(effect.amount_min, { decimals: 2 }),
          formatNumber(effect.amount_max, { decimals: 2 }),
        );
  }

  function npcAmount(
    npc: FactionNpcKillRow,
    direction: KillReputationDirection,
  ): string {
    const effect = npcKillReputation(npc).find(
      (e) =>
        e.direction === direction && e.factions.includes(data.faction.name),
    );
    return effect ? formatNumber(effect.amount_max, { decimals: 2 }) : "-";
  }

  function monsterLevel(monster: FactionMonsterRow): string {
    return monster.level_min === monster.level_max
      ? `${monster.level_min}`
      : formatRange(monster.level_min, monster.level_max);
  }

  function monsterRank(monster: FactionMonsterRow): string {
    if (monster.is_boss) return "Boss";
    if (monster.is_fabled) return "Fabled";
    if (monster.is_elite) return "Elite";
    return "Normal";
  }

  function tierFor(value: number): string {
    return reputationTierName(data.tiers, value);
  }

  function monsterColumns(
    direction: KillReputationDirection,
  ): ColumnDef<FactionMonsterRow>[] {
    return [
      { accessorKey: "name", header: "Monster", minSize: 220 },
      {
        id: "level",
        header: "Level",
        size: 110,
        accessorFn: (row) => row.level_max,
      },
      {
        id: "rank",
        header: "Rank",
        size: 110,
        accessorFn: (row) => monsterRank(row),
      },
      {
        id: "amount",
        header: "On Kill",
        size: 130,
        accessorFn: (row) =>
          monsterKillReputation(row).find(
            (effect) =>
              effect.direction === direction &&
              effect.factions.includes(data.faction.name),
          )?.amount_max ?? 0,
      },
      { id: "map", header: "Map", size: 90, enableSorting: false },
    ];
  }

  function npcKillColumns(
    direction: KillReputationDirection,
  ): ColumnDef<FactionNpcKillRow>[] {
    return [
      { accessorKey: "name", header: "NPC", minSize: 220 },
      { accessorKey: "level", header: "Level", size: 110 },
      {
        id: "amount",
        header: "On Kill",
        size: 130,
        accessorFn: (row) =>
          npcKillReputation(row).find(
            (effect) =>
              effect.direction === direction &&
              effect.factions.includes(data.faction.name),
          )?.amount_max ?? 0,
      },
      { id: "map", header: "Map", size: 90, enableSorting: false },
    ];
  }

  const monsterImproveColumns = $derived(monsterColumns("improve"));
  const monsterDecreaseColumns = $derived(monsterColumns("decrease"));
  const npcKillImproveColumns = $derived(npcKillColumns("improve"));
  const npcKillDecreaseColumns = $derived(npcKillColumns("decrease"));

  const chestColumns: ColumnDef<FactionChestRow>[] = [
    { id: "name", header: "Chest", size: 80, enableSorting: false },
    {
      id: "zone",
      header: "Zone",
      minSize: 180,
      accessorFn: (row) => row.zone_name ?? "",
    },
    { id: "amount", header: "On Loot", size: 130, enableSorting: false },
    { id: "map", header: "Map", size: 90, enableSorting: false },
  ];

  const questGrantColumns: ColumnDef<FactionQuestGrantRow>[] = [
    { accessorKey: "name", header: "Quest", minSize: 260 },
    {
      accessorKey: "level_recommended",
      sortFn: (a, b) => compareRecommendedLevels(a.original, b.original),
      header: "Rec. Level",
      size: 180,
    },
    { accessorKey: "gain", header: "On Completion", size: 150 },
  ];

  const invasionGrantColumns: ColumnDef<FactionInvasionGrantRow>[] = [
    { accessorKey: "city_name", header: "City", minSize: 220 },
    { accessorKey: "zone_name", header: "Zone", minSize: 180 },
    { accessorKey: "gain", header: "On Defense", size: 150 },
  ];

  const memberColumns: ColumnDef<FactionMemberRow>[] = [
    { accessorKey: "name", header: "NPC", minSize: 220 },
    { accessorKey: "level", header: "Level", size: 110 },
    { id: "roles", header: "Roles", minSize: 220, enableSorting: false },
    { id: "map", header: "Map", size: 90, enableSorting: false },
  ];

  const vendorColumns: ColumnDef<FactionVendorRow>[] = [
    { accessorKey: "name", header: "NPC", minSize: 260 },
    { id: "requires", header: "Requires", minSize: 200, enableSorting: false },
    { id: "map", header: "Map", size: 90, enableSorting: false },
  ];

  const gatedItemColumns: ColumnDef<FactionGatedItemRow>[] = [
    { accessorKey: "name", header: "Item", minSize: 240 },
    {
      id: "vendor",
      header: "Vendor",
      minSize: 180,
      accessorFn: (row) => row.vendor_name,
    },
    { accessorKey: "faction_required_to_buy", header: "Requires", size: 200 },
  ];

  const houseColumns: ColumnDef<FactionHouseRow>[] = [
    { accessorKey: "name", header: "House", minSize: 220 },
    {
      id: "zone",
      header: "Zone",
      minSize: 180,
      accessorFn: (row) => row.zone_name ?? "",
    },
    { accessorKey: "base_price", header: "Price", size: 140 },
    { accessorKey: "faction_required", header: "Requires", size: 200 },
    { id: "map", header: "Map", size: 90, enableSorting: false },
  ];

  const questRequirementColumns: ColumnDef<FactionQuestRequirementRow>[] = [
    { accessorKey: "name", header: "Quest", minSize: 240 },
    {
      id: "giver",
      header: "Quest Giver",
      minSize: 180,
      accessorFn: (row) => row.giver_name ?? "",
    },
    { accessorKey: "required_value", header: "Requires", size: 200 },
  ];
</script>

{#snippet reputationValue(value: number, positive: boolean)}
  <span class={positive ? GAIN_CLASS : LOSS_CLASS}>
    {positive ? "+" : "−"}{formatNumber(Math.abs(value))}
  </span>
{/snippet}

{#snippet renderInvasionGrantCell({
  cell,
  row,
}: {
  cell: Cell<FactionInvasionGrantRow, unknown>;
  row: Row<FactionInvasionGrantRow>;
})}
  {#if cell.column.id === "city_name"}
    <a
      href="/mechanics/regional-events#invasion-{row.original.city}"
      class="reference-link"
    >
      {row.original.city_name}
    </a>
  {:else if cell.column.id === "zone_name"}
    <a href="/zones/{row.original.zone_id}" class="reference-link">
      {row.original.zone_name}
    </a>
  {:else if cell.column.id === "gain"}
    {@render reputationValue(row.original.gain, true)}
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet requirementValue(value: number)}
  <span>
    {tierFor(value)}
    <span class="text-muted-foreground">&nbsp;({formatNumber(value)})</span>
  </span>
{/snippet}

{#snippet monsterCell(
  direction: KillReputationDirection,
  cell: Cell<FactionMonsterRow, unknown>,
  row: Row<FactionMonsterRow>,
)}
  {#if cell.column.id === "name"}
    <EntityLink
      href="/monsters/{row.original.id}"
      name={row.original.name}
      variant="reference"
      domain="monster"
      entityId={row.original.id}
      imageKind="primary"
      imageAvailable={row.original.visual_public_path}
      fallback={Skull}
      size={28}
    />
  {:else if cell.column.id === "level"}
    {monsterLevel(row.original)}
  {:else if cell.column.id === "rank"}
    {monsterRank(row.original)}
  {:else if cell.column.id === "amount"}
    <span class={direction === "improve" ? GAIN_CLASS : LOSS_CLASS}>
      {direction === "improve" ? "+" : "−"}{monsterAmount(
        row.original,
        direction,
      )}
    </span>
  {:else if cell.column.id === "map"}
    <MapLink
      entityId={row.original.id}
      entityType="monster"
      name={row.original.name}
      compact
    />
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderMonsterImproveCell({
  cell,
  row,
}: {
  cell: Cell<FactionMonsterRow, unknown>;
  row: Row<FactionMonsterRow>;
})}
  {@render monsterCell("improve", cell, row)}
{/snippet}

{#snippet renderMonsterDecreaseCell({
  cell,
  row,
}: {
  cell: Cell<FactionMonsterRow, unknown>;
  row: Row<FactionMonsterRow>;
})}
  {@render monsterCell("decrease", cell, row)}
{/snippet}

{#snippet npcKillCell(
  direction: KillReputationDirection,
  cell: Cell<FactionNpcKillRow, unknown>,
  row: Row<FactionNpcKillRow>,
)}
  {#if cell.column.id === "name"}
    <EntityLink
      href="/npcs/{row.original.id}"
      name={row.original.name}
      variant="reference"
      domain="npc"
      entityId={row.original.id}
      imageKind="primary"
      imageAvailable={row.original.visual_public_path}
      fallback={User}
      size={28}
    />
  {:else if cell.column.id === "amount"}
    <span class={direction === "improve" ? GAIN_CLASS : LOSS_CLASS}>
      {direction === "improve" ? "+" : "−"}{npcAmount(row.original, direction)}
    </span>
  {:else if cell.column.id === "map"}
    <MapLink
      entityId={row.original.id}
      entityType="npc"
      name={row.original.name}
      compact
    />
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderNpcKillImproveCell({
  cell,
  row,
}: {
  cell: Cell<FactionNpcKillRow, unknown>;
  row: Row<FactionNpcKillRow>;
})}
  {@render npcKillCell("improve", cell, row)}
{/snippet}

{#snippet renderNpcKillDecreaseCell({
  cell,
  row,
}: {
  cell: Cell<FactionNpcKillRow, unknown>;
  row: Row<FactionNpcKillRow>;
})}
  {@render npcKillCell("decrease", cell, row)}
{/snippet}

{#snippet renderChestCell({
  cell,
  row,
}: {
  cell: Cell<FactionChestRow, unknown>;
  row: Row<FactionChestRow>;
})}
  {#if cell.column.id === "name"}
    <a
      href="/chests/{row.original.id}"
      aria-label={chestName(row.original)}
      title={chestName(row.original)}
      class="inline-flex"
    >
      <EntityIcon
        src={row.original.visual_public_path
          ? generatedImageAsset(row.original.visual_public_path)
          : null}
        alt=""
        fallback={Box}
        size={32}
      />
    </a>
  {:else if cell.column.id === "zone"}
    {#if row.original.zone_id && row.original.zone_name}
      <a href="/zones/{row.original.zone_id}" class="reference-link">
        {row.original.zone_name}
      </a>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "amount"}
    {@render reputationValue(200, chestsImprove)}
  {:else if cell.column.id === "map"}
    <MapLink
      entityId={row.original.id}
      entityType="chest"
      name={chestName(row.original)}
      compact
    />
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderQuestGrantCell({
  cell,
  row,
}: {
  cell: Cell<FactionQuestGrantRow, unknown>;
  row: Row<FactionQuestGrantRow>;
})}
  {#if cell.column.id === "name"}
    <a href="/quests/{row.original.id}" class="reference-link">
      {row.original.name}
    </a>
  {:else if cell.column.id === "gain"}
    {@render reputationValue(row.original.gain, true)}
  {:else if cell.column.id === "level_recommended"}
    {formatRecommendedLevel(
      row.original.level_recommended,
      row.original.veteran_level_recommended,
    )}
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderMemberCell({
  cell,
  row,
}: {
  cell: Cell<FactionMemberRow, unknown>;
  row: Row<FactionMemberRow>;
})}
  {#if cell.column.id === "name"}
    <EntityLink
      href="/npcs/{row.original.id}"
      name={row.original.name}
      variant="reference"
      domain="npc"
      entityId={row.original.id}
      imageKind="primary"
      imageAvailable={row.original.visual_public_path}
      fallback={User}
      size={28}
    />
  {:else if cell.column.id === "roles"}
    <RoleBadges roles={row.original.roles} />
  {:else if cell.column.id === "map"}
    <MapLink
      entityId={row.original.id}
      entityType="npc"
      name={row.original.name}
      compact
    />
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderVendorCell({
  cell,
  row,
}: {
  cell: Cell<FactionVendorRow, unknown>;
  row: Row<FactionVendorRow>;
})}
  {#if cell.column.id === "name"}
    <EntityLink
      href="/npcs/{row.original.id}"
      name={row.original.name}
      variant="reference"
      domain="npc"
      entityId={row.original.id}
      imageKind="primary"
      imageAvailable={row.original.visual_public_path}
      fallback={User}
      size={28}
    />
  {:else if cell.column.id === "requires"}
    {formatNumber(FACTION_VENDOR_REPUTATION)} reputation
  {:else if cell.column.id === "map"}
    <MapLink
      entityId={row.original.id}
      entityType="npc"
      name={row.original.name}
      compact
    />
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderGatedItemCell({
  cell,
  row,
}: {
  cell: Cell<FactionGatedItemRow, unknown>;
  row: Row<FactionGatedItemRow>;
})}
  {#if cell.column.id === "name"}
    <ItemLink
      itemId={row.original.id}
      itemName={row.original.name}
      quality={row.original.quality}
      tooltipHtml={row.original.tooltip_html}
      imageAvailable={row.original.visual_public_path}
      variant="reference"
      fallback={Package}
    />
  {:else if cell.column.id === "vendor"}
    <EntityLink
      href="/npcs/{row.original.vendor_id}"
      name={row.original.vendor_name}
      variant="reference"
      domain="npc"
      entityId={row.original.vendor_id}
      imageKind="primary"
      imageAvailable={row.original.vendor_visual_public_path}
      fallback={User}
      size={28}
    />
  {:else if cell.column.id === "faction_required_to_buy"}
    <span>
      {row.original.faction_required_tier_name ??
        tierFor(row.original.faction_required_to_buy)}
      <span class="text-muted-foreground">
        &nbsp;({formatNumber(row.original.faction_required_to_buy)})
      </span>
    </span>
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderHouseCell({
  cell,
  row,
}: {
  cell: Cell<FactionHouseRow, unknown>;
  row: Row<FactionHouseRow>;
})}
  {#if cell.column.id === "name"}
    {row.original.name}
  {:else if cell.column.id === "zone"}
    {#if row.original.zone_id && row.original.zone_name}
      <a href="/zones/{row.original.zone_id}" class="reference-link">
        {row.original.zone_name}
      </a>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "base_price"}
    {formatNumber(row.original.base_price)} gold
  {:else if cell.column.id === "faction_required"}
    {@render requirementValue(row.original.faction_required)}
  {:else if cell.column.id === "map"}
    <MapLink
      entityId={row.original.id}
      entityType="house"
      name={row.original.name}
      compact
    />
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderQuestRequirementCell({
  cell,
  row,
}: {
  cell: Cell<FactionQuestRequirementRow, unknown>;
  row: Row<FactionQuestRequirementRow>;
})}
  {#if row.original.redacted}
    {#if cell.column.id === "name"}
      <RedactedEntry kind="quest" slot={false} count={row.original.redacted} />
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "name"}
    <a href="/quests/{row.original.id}" class="reference-link">
      {row.original.name}
    </a>
  {:else if cell.column.id === "giver"}
    {#if row.original.giver_id && row.original.giver_name}
      <EntityLink
        href="/npcs/{row.original.giver_id}"
        name={row.original.giver_name}
        domain="npc"
        entityId={row.original.giver_id}
        imageKind="primary"
        imageAvailable={data.npcImagePaths[row.original.giver_id]}
        variant="reference"
        fallback={User}
        size={28}
      />
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "required_value"}
    {@render requirementValue(row.original.required_value)}
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet openingChests()}
  <PageSection
    level={3}
    title="Opening Chests ({formatNumber(data.faction.chests.length)})"
  >
    {#snippet description()}
      <!-- Source: server-scripts/GatherItem.cs:OnInteractServer — faction changes happen on opening, even if the reward roll fails. -->
      Each opening {chestsImprove ? "gives" : "costs"} 200 reputation with this faction,
      even when the chest gives no reward.
    {/snippet}
    <DataTable
      reflow
      data={data.faction.chests}
      columns={chestColumns}
      renderCell={renderChestCell}
      initialSorting={[{ id: "zone", desc: false }]}
      urlKey="faction-{data.faction.id}-chests"
      pageSize={10}
      zebraStripe={true}
      class="bg-muted/30"
    />
  </PageSection>
{/snippet}

<Seo
  title="{data.faction.name} - Factions - Ancient Kingdoms"
  description={data.description}
  path="/factions/{data.faction.id}"
/>

<PageFrame
  breadcrumb={[
    { label: "Home", href: "/" },
    { label: "Factions", href: "/factions" },
    { label: data.faction.name },
  ]}
>
  <PageHeader title={data.faction.name}>
    {#snippet picture()}
      <div class="shrink-0 rounded-lg p-2 {accent.bg}">
        <FactionIcon class="size-8 {accent.color}" />
      </div>
    {/snippet}
    {#snippet facts()}
      <span>
        {formatNumber(data.faction.members.length)}
        {data.faction.members.length === 1 ? "member" : "members"}
      </span>
      <a href="/mechanics/reputation" class="reference-link">
        Reputation Tiers and Formulas
      </a>
    {/snippet}
  </PageHeader>

  <nav class="flex flex-wrap gap-2" aria-label="Faction navigation">
    {#each data.factions as faction (faction.id)}
      {#if faction.id === data.faction.id}
        <span
          class="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground"
          aria-current="page"
        >
          {faction.name}
        </span>
      {:else}
        <a
          href="/factions/{faction.id}"
          class="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {faction.name}
        </a>
      {/if}
    {/each}
  </nav>

  {#if hasUnlocks}
    <PageSection topic="requirement" title="Unlocks" grouped>
      {#if data.faction.vendors.length > 0}
        <PageSection
          level={3}
          title="Faction Vendors ({formatNumber(data.faction.vendors.length)})"
        >
          <DataTable
            reflow
            data={data.faction.vendors}
            columns={vendorColumns}
            renderCell={renderVendorCell}
            initialSorting={[{ id: "name", desc: false }]}
            urlKey="faction-{data.faction.id}-vendors"
            pageSize={10}
            zebraStripe={true}
            class="bg-muted/30"
          />
        </PageSection>
      {/if}

      {#if data.faction.gatedItems.length > 0}
        <PageSection
          level={3}
          title="Items ({formatNumber(data.faction.gatedItems.length)})"
        >
          <DataTable
            reflow
            data={data.faction.gatedItems}
            columns={gatedItemColumns}
            renderCell={renderGatedItemCell}
            initialSorting={[
              { id: "faction_required_to_buy", desc: true },
              { id: "name", desc: false },
            ]}
            urlKey="faction-{data.faction.id}-gated-items"
            pageSize={10}
            zebraStripe={true}
            class="bg-muted/30"
          />
        </PageSection>
      {/if}

      {#if data.faction.houses.length > 0}
        <PageSection
          level={3}
          title="Houses ({formatNumber(data.faction.houses.length)})"
        >
          <DataTable
            reflow
            data={data.faction.houses}
            columns={houseColumns}
            renderCell={renderHouseCell}
            initialSorting={[{ id: "base_price", desc: false }]}
            urlKey="faction-{data.faction.id}-houses"
            pageSize={10}
            zebraStripe={true}
            class="bg-muted/30"
          />
        </PageSection>
      {/if}

      {#if questRequirementRows.length > 0}
        <PageSection
          level={3}
          title="Quests ({formatNumber(
            data.faction.questRequirements.length +
              data.faction.redactedQuestRequirements,
          )})"
        >
          <DataTable
            reflow
            data={questRequirementRows}
            columns={questRequirementColumns}
            renderCell={renderQuestRequirementCell}
            initialSorting={[
              { id: "required_value", desc: true },
              { id: "name", desc: false },
            ]}
            urlKey="faction-{data.faction.id}-quest-requirements"
            pageSize={10}
            zebraStripe={true}
            class="bg-muted/30"
          />
        </PageSection>
      {/if}
    </PageSection>
  {/if}

  {#if canGain}
    <PageSection topic="gain" title="Gain Reputation" grouped>
      {#if data.faction.monstersImprove.length > 0}
        <PageSection
          level={3}
          title="Killing Monsters ({formatNumber(
            data.faction.monstersImprove.length,
          )})"
        >
          <DataTable
            reflow
            data={data.faction.monstersImprove}
            columns={monsterImproveColumns}
            renderCell={renderMonsterImproveCell}
            initialSorting={[
              { id: "amount", desc: true },
              { id: "name", desc: false },
            ]}
            urlKey="faction-{data.faction.id}-monsters-improve"
            pageSize={10}
            zebraStripe={true}
            class="bg-muted/30"
          />
        </PageSection>
      {/if}

      {#if data.faction.questGrants.length > 0}
        <PageSection
          level={3}
          title="Completing Quests ({formatNumber(
            data.faction.questGrants.length,
          )})"
        >
          <DataTable
            reflow
            data={data.faction.questGrants}
            columns={questGrantColumns}
            renderCell={renderQuestGrantCell}
            initialSorting={[
              { id: "level_recommended", desc: false },
              { id: "name", desc: false },
            ]}
            urlKey="faction-{data.faction.id}-quest-grants"
            pageSize={10}
            zebraStripe={true}
            class="bg-muted/30"
          />
        </PageSection>
      {/if}

      {#if data.faction.invasionGrants.length > 0}
        <PageSection
          level={3}
          title="Defending Cities ({formatNumber(
            data.faction.invasionGrants.length,
          )})"
        >
          <DataTable
            reflow
            data={data.faction.invasionGrants}
            columns={invasionGrantColumns}
            renderCell={renderInvasionGrantCell}
            initialSorting={[{ id: "city_name", desc: false }]}
            urlKey="faction-{data.faction.id}-invasions"
            pageSize={10}
            zebraStripe={true}
            class="bg-muted/30"
          />
        </PageSection>
      {/if}

      {#if data.faction.npcKillsImprove.length > 0}
        <PageSection
          level={3}
          title="Killing NPCs ({formatNumber(
            data.faction.npcKillsImprove.length,
          )})"
        >
          <DataTable
            reflow
            data={data.faction.npcKillsImprove}
            columns={npcKillImproveColumns}
            renderCell={renderNpcKillImproveCell}
            initialSorting={[
              { id: "amount", desc: true },
              { id: "name", desc: false },
            ]}
            urlKey="faction-{data.faction.id}-npc-kills-improve"
            pageSize={10}
            zebraStripe={true}
            class="bg-muted/30"
          />
        </PageSection>
      {/if}

      {#if chestsImprove && data.faction.chests.length > 0}
        {@render openingChests()}
      {/if}
    </PageSection>
  {/if}

  {#if canLose}
    <PageSection topic="lose" title="Lose Reputation" grouped>
      {#if data.faction.monstersDecrease.length > 0}
        <PageSection
          level={3}
          title="Killing Monsters ({formatNumber(
            data.faction.monstersDecrease.length,
          )})"
        >
          <DataTable
            reflow
            data={data.faction.monstersDecrease}
            columns={monsterDecreaseColumns}
            renderCell={renderMonsterDecreaseCell}
            initialSorting={[
              { id: "amount", desc: true },
              { id: "name", desc: false },
            ]}
            urlKey="faction-{data.faction.id}-monsters-decrease"
            pageSize={10}
            zebraStripe={true}
            class="bg-muted/30"
          />
        </PageSection>
      {/if}

      {#if data.faction.npcKillsDecrease.length > 0}
        <PageSection
          level={3}
          title="Killing NPCs ({formatNumber(
            data.faction.npcKillsDecrease.length,
          )})"
        >
          <DataTable
            reflow
            data={data.faction.npcKillsDecrease}
            columns={npcKillDecreaseColumns}
            renderCell={renderNpcKillDecreaseCell}
            initialSorting={[
              { id: "amount", desc: true },
              { id: "name", desc: false },
            ]}
            urlKey="faction-{data.faction.id}-npc-kills-decrease"
            pageSize={10}
            zebraStripe={true}
            class="bg-muted/30"
          />
        </PageSection>
      {/if}

      {#if !chestsImprove && data.faction.chests.length > 0}
        {@render openingChests()}
      {/if}
    </PageSection>
  {/if}

  {#if data.faction.members.length > 0}
    <PageSection
      topic="people"
      title="Members ({formatNumber(data.faction.members.length)})"
    >
      <DataTable
        reflow
        data={data.faction.members}
        columns={memberColumns}
        renderCell={renderMemberCell}
        initialSorting={[{ id: "name", desc: false }]}
        urlKey="faction-{data.faction.id}-members"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </PageSection>
  {/if}
</PageFrame>
