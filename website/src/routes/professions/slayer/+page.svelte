<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import SlayerCalculator from "./SlayerCalculator.svelte";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import MonsterTypeIcon from "#lib/components/MonsterTypeIcon.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import {
    DataTable,
    DataTableFacetedFilter,
    DataTableRangeFilter,
    type Cell,
    type ColumnDef,
    type Header,
    type Row,
    type TanstackTable,
  } from "#lib/components/ui/data-table/index.ts";
  import {
    createRespawnColumns,
    isRespawnColumn,
    RespawnCells,
  } from "#lib/components/monster-table/index.ts";

  import type { SlayerTarget } from "./slayer-page-data.server";
  import Skull from "@lucide/svelte/icons/skull";

  let { data } = $props();

  const PAGE_SIZE = 20;

  const sections = [
    { id: "how-it-works", label: "Kill credit" },
    { id: "mastery", label: "Mastery calculator" },
    { id: "payoff", label: "Damage reduction" },
    { id: "targets", label: "Slayer Targets" },
  ];

  function getClassification(target: SlayerTarget): string {
    if (target.is_world_boss) return "world_boss";
    if (target.is_fabled) return "fabled";
    if (target.is_boss) return "boss";
    return "elite";
  }

  const dataWithVirtual = $derived(
    data.targets.map((target) => ({
      ...target,
      classification: getClassification(target),
      zone_ids: target.zone_id ? [target.zone_id] : [],
      requirement: requirementText(target),
    })),
  );

  type TargetRow = (typeof dataWithVirtual)[number];

  const uniqueZones = $derived(
    Array.from(
      new Map(
        data.targets
          .filter((target) => target.zone_id !== null)
          .map((target) => [target.zone_id!, target]),
      ).values(),
    ).sort((a, b) => a.zone_name.localeCompare(b.zone_name)),
  );

  // Source: server-scripts/EventAltar.cs:205-217; server-scripts/DefaultEvent.cs:200-213 — altar activation starts the event that spawns each wave.
  // Source: server-scripts/Monster.cs:854-865,2421-2441 — summonable monsters start hidden and wait for readiness.
  // Source: server-scripts/Monster.cs:3222-3231 — a slain monster can spawn its configured placeholder.
  function requirementText(target: SlayerTarget): string {
    if (target.spawn_type === "altar") {
      const wave =
        target.source_altar_wave !== null
          ? `, wave ${target.source_altar_wave + 1}`
          : "";
      return `${target.source_altar_name ?? "Altar"}${wave}`;
    }
    if (target.spawn_type === "summon") {
      if (
        !target.source_summon_kill_monster_id ||
        !target.source_summon_kill_count
      )
        return "-";
      const count = target.source_summon_kill_count ?? 1;
      const plural = count > 1 ? "s" : "";
      return `Blocked while ${formatNumber(count)} ${target.source_summon_kill_monster_name}${plural} alive`;
    }
    if (target.spawn_type === "placeholder") {
      const chance =
        target.source_spawn_probability !== null &&
        target.source_spawn_probability < 1
          ? ` (${(target.source_spawn_probability * 100).toFixed(0)}% chance)`
          : "";
      return `Appears after killing ${target.source_monster_name}${chance}`;
    }
    return "";
  }

  const columns: ColumnDef<TargetRow>[] = [
    {
      id: "icon",
      header: "",
      size: 50,
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "name",
      meta: { wrap: true },
      header: "Name",
      enableHiding: false,
      minSize: 170,
    },
    {
      accessorKey: "level_min",
      header: "Level",
      size: 90,
      filterFn: (
        row,
        _columnId,
        filterValue: [number | null, number | null],
      ) => {
        const value = row.getValue("level_min") as number;
        if (!filterValue) return true;
        const [min, max] = filterValue;
        if (min !== null && value < min) return false;
        if (max !== null && value > max) return false;
        return true;
      },
    },
    {
      id: "map",
      header: "Map",
      size: 80,
      enableSorting: false,
      enableGlobalFilter: false,
    },
    {
      id: "zones",
      meta: { wrap: true },
      header: "Zone",
      minSize: 170,
      enableSorting: false,
      accessorFn: (row) => row.zone_name,
    },
    ...createRespawnColumns<TargetRow>().filter(
      (column) => column.id !== "special",
    ),
    {
      accessorKey: "requirement",
      meta: { wrap: true },
      header: "Requirement",
      minSize: 190,
      enableSorting: false,
    },
    {
      id: "classification",
      accessorKey: "classification",
      header: "Classification",
      enableHiding: false,
      filterFn: (row, columnId, filterValue: string[]) => {
        const value = row.getValue(columnId) as string;
        return !filterValue?.length || filterValue.includes(value);
      },
    },
    {
      id: "zone_ids",
      accessorKey: "zone_ids",
      header: "Zone Filter",
      enableHiding: false,
      getUniqueValues: (row) => row.zone_ids,
      filterFn: (row, columnId, filterValue: string[]) => {
        const zoneIds = row.getValue(columnId) as string[];
        return (
          !filterValue?.length || zoneIds.some((z) => filterValue.includes(z))
        );
      },
    },
  ];

  const columnLabels: Record<string, string> = {
    icon: "",
    name: "Name",
    level_min: "Level",
    map: "Map",
    zones: "Zone",
    respawn_time: "Respawn",
    respawn_chance: "Chance",
    requirement: "Requirement",
    classification: "Classification",
    zone_ids: "Zone Filter",
  };
</script>

{#snippet renderHeader({ header }: { header: Header<TargetRow, unknown> })}
  {#if header.id === "icon" || header.id === "classification" || header.id === "zone_ids"}
    <span></span>
  {:else if header.id === "level_min" || isRespawnColumn(header.id)}
    <span class="ml-auto">{columnLabels[header.id] ?? header.id}</span>
  {:else}
    {columnLabels[header.id] ?? header.id}
  {/if}
{/snippet}

{#snippet renderCell({
  cell,
  row,
}: {
  cell: Cell<TargetRow, unknown>;
  row: Row<TargetRow>;
})}
  {@const target = row.original}
  {#if cell.column.id === "icon"}
    <div class="flex justify-center">
      <MonsterTypeIcon
        isBoss={target.is_boss}
        isFabled={target.is_fabled}
        isElite={target.is_elite}
      />
    </div>
  {:else if cell.column.id === "name"}
    <EntityLink
      href="/monsters/{target.id}"
      name={target.name}
      variant="reference"
      domain="monster"
      entityId={target.id}
      imageKind="primary"
      imageAvailable={target.visual_public_path}
      size={32}
      fallback={Skull}
      title={target.name}
      class="flex min-w-0 max-w-full"
    />
  {:else if cell.column.id === "level_min"}
    {@const hasVariance = target.level_min !== target.level_max}
    <span class="ml-auto">
      {target.level_min}<span class={hasVariance ? "" : "invisible"}>+</span>
    </span>
  {:else if cell.column.id === "map"}
    {#if target.position_x !== null && target.position_y !== null}
      <MapLink entityId={target.id} entityType="monster" compact />
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "zones"}
    {#if target.zone_id}
      <a
        href="/zones/{target.zone_id}"
        class="block reference-link"
        title={target.zone_name}
      >
        {target.zone_name}
      </a>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "requirement"}
    <span class="block" title={target.requirement}>
      {#if target.spawn_type === "altar"}
        <a href="/altars/{target.source_altar_id}" class="reference-link">
          {target.source_altar_name}
        </a>{#if target.source_altar_wave !== null}, wave {target.source_altar_wave +
            1}{/if}
      {:else if target.spawn_type === "summon" && target.source_summon_kill_monster_id && (target.source_summon_kill_count ?? 0) > 0}
        Blocked while {formatNumber(target.source_summon_kill_count ?? 0)}
        <a
          href="/monsters/{target.source_summon_kill_monster_id}"
          class="reference-link"
        >
          {target.source_summon_kill_monster_name}{(target.source_summon_kill_count ??
            1) > 1
            ? "s"
            : ""}
        </a> alive
      {:else if target.spawn_type === "placeholder"}
        Appears after killing
        <a href="/monsters/{target.source_monster_id}" class="reference-link">
          {target.source_monster_name}
        </a>{#if target.source_spawn_probability !== null && target.source_spawn_probability < 1}
          ({(target.source_spawn_probability * 100).toFixed(0)}% chance){/if}
      {:else}
        <span class="text-muted-foreground">-</span>
      {/if}
    </span>
  {:else if isRespawnColumn(cell.column.id)}
    <RespawnCells columnId={cell.column.id} row={target} />
  {:else if cell.column.id === "classification" || cell.column.id === "zone_ids"}
    <!-- Hidden filter columns -->
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderToolbar({ table }: { table: TanstackTable<TargetRow> })}
  {@const classificationCol = table.getColumn("classification")}
  {@const zoneIdsCol = table.getColumn("zone_ids")}
  {@const levelCol = table.getColumn("level_min")}
  {#if classificationCol}
    <DataTableFacetedFilter
      column={classificationCol}
      title="Classification"
      options={[
        { label: "World Boss", value: "world_boss" },
        { label: "Boss", value: "boss" },
        { label: "Fabled", value: "fabled" },
        { label: "Elite", value: "elite" },
      ]}
    />
  {/if}
  {#if zoneIdsCol}
    <DataTableFacetedFilter
      column={zoneIdsCol}
      title="Zone"
      options={uniqueZones.flatMap((zone) =>
        zone.zone_id === null
          ? []
          : [{ label: zone.zone_name, value: zone.zone_id }],
      )}
    />
  {/if}
  {#if levelCol}
    <DataTableRangeFilter column={levelCol} title="Level" />
  {/if}
{/snippet}

<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description={`Slayer reduces the damage that bosses and elites deal to you, up to 10% at full mastery. All ${formatNumber(data.targets.length)} Slayer targets with levels, zones, spawn requirements, and respawn times.`}
  path="/professions/slayer"
/>

<div class="container mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Professions", href: "/professions" },
      { label: data.profession.name },
    ]}
  />

  <ProfessionHeader
    profession={data.profession}
    icon={Skull}
    iconClass="text-red-500 dark:text-red-400"
    iconBackgroundClass="bg-red-500/10"
    {sections}
  >
    <!-- Source: server-scripts/Combat.cs:DealDamageAt -->
    <p>
      Defeat bosses and elites to raise Slayer mastery across your account.
      <strong class="font-semibold text-foreground">
        At 10% mastery, their attacks start dealing less damage to you, your
        mercenaries and your summons. The reduction reaches 10% at full mastery.
      </strong>
    </p>
  </ProfessionHeader>

  <section id="how-it-works" class="space-y-4">
    <h2 class="text-xl font-semibold">Kill credit</h2>
    <!-- Source: server-scripts/Player.cs:UserCode_TargetRpcBossEliteApproach__NetworkIdentity -->
    <!-- Source: server-scripts/Player.cs:UserCode_TargetRpcBossEliteApproach__NetworkIdentity; server-scripts/Player.cs:16574-16581; server-scripts/UIBestiaryDetail.cs:161,181 — approach discovery and loot discovery are separate records. -->
    <!-- Source: server-scripts/Monster.cs:OnDeath -->
    <!-- Source: server-scripts/Player.cs:UserCode_TargetRpcUpdateKillsBestiary__String -->
    <p class="max-w-3xl text-pretty leading-relaxed">
      Approach a <a href="#targets" class="reference-link">boss or elite</a>
      to add it to your character’s Bestiary with zero kills. Loot is discovered separately.
      A kill counts for the player who drew the most attention, or the owner of the
      mercenary or summon that did. Nearby party members also get credit.
    </p>
  </section>

  <SlayerCalculator />

  <section
    id="targets"
    data-target-count={data.targets.length}
    class="space-y-4"
  >
    <h2 class="text-xl font-semibold">Slayer Targets</h2>
    <p class="max-w-2xl text-balance text-sm text-muted-foreground">
      Only bosses and elites grant Slayer mastery. Regular monsters and hunt
      targets do not.
    </p>

    <DataTable
      data={dataWithVirtual}
      {columns}
      {columnLabels}
      {renderCell}
      {renderHeader}
      {renderToolbar}
      pageSize={PAGE_SIZE}
      initialSorting={[
        { id: "level_min", desc: false },
        { id: "name", desc: false },
      ]}
      initialColumnVisibility={{
        classification: false,
        zone_ids: false,
      }}
      urlKey="slayer-targets"
      showPagination={true}
      showSearch={true}
      showColumnToggle={true}
      zebraStripe={true}
      searchPlaceholder="Search targets..."
      class="bg-muted/30"
    />
  </section>
</div>
