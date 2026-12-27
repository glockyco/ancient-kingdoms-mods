<script lang="ts">
  import QuestTypeIcon from "#lib/components/QuestTypeIcon.svelte";
  import { statName } from "#lib/stats.ts";
  import { trapMapName } from "#lib/constants/traps.ts";
  import { formatRecommendedLevel } from "#lib/utils/quests.ts";
  import { detailTitle } from "#lib/seo/title.ts";
  import RowMap, { mapColumn } from "#lib/components/RowMap.svelte";
  import { Badge } from "#lib/components/ui/badge/index.ts";
  import type {
    ZoneNpc,
    ZoneMonster,
    ZoneAltar,
    ZoneChest,
    ZoneTrap,
  } from "#lib/types/zones.ts";
  import {
    createRespawnColumns,
    isRespawnColumn,
    RespawnCells,
  } from "#lib/components/monster-table/index.ts";

  import {
    DataTable,
    DataTableFacetedFilter,
    type ColumnDef,
    type Cell,
    type Row,
    type Header,
  } from "#lib/components/ui/data-table/index.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ChambersZoneOverview from "#lib/components/chambers/ChambersZoneOverview.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import ZoneOverview from "#lib/components/ZoneOverview.svelte";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import RoleBadges from "#lib/components/RoleBadges.svelte";
  import SeasonIcons from "#lib/components/SeasonIcons.svelte";
  import {
    SEASONAL_EVENTS_HREF,
    SEASONS,
    seasonInSentence,
    type Season,
  } from "#lib/data/seasonal-events.ts";
  import { ROLE_CONFIG, getActiveRoles } from "#lib/utils/roles.ts";
  import Crown from "@lucide/svelte/icons/crown";
  import Shield from "@lucide/svelte/icons/shield";
  import Sword from "@lucide/svelte/icons/sword";
  import PawPrint from "@lucide/svelte/icons/paw-print";
  import Users from "@lucide/svelte/icons/users";
  import User from "@lucide/svelte/icons/user";
  import Skull from "@lucide/svelte/icons/skull";
  import Package from "@lucide/svelte/icons/package";
  import Leaf from "@lucide/svelte/icons/leaf";
  import Gem from "@lucide/svelte/icons/gem";
  import Pickaxe from "@lucide/svelte/icons/pickaxe";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import MapPin from "@lucide/svelte/icons/map-pin";
  import Fish from "@lucide/svelte/icons/fish";
  import Scroll from "@lucide/svelte/icons/scroll";
  import Flame from "@lucide/svelte/icons/flame";
  import Layers from "@lucide/svelte/icons/layers";
  import Castle from "@lucide/svelte/icons/castle";
  import Trees from "@lucide/svelte/icons/trees";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import Landmark from "@lucide/svelte/icons/landmark";
  import Box from "@lucide/svelte/icons/box";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import CircleHelp from "@lucide/svelte/icons/circle-help";
  import Megaphone from "@lucide/svelte/icons/megaphone";
  import CalendarDays from "@lucide/svelte/icons/calendar-days";
  import Store from "@lucide/svelte/icons/store";
  import { MARKET_PAGE } from "#lib/data/milldenn-market.ts";
  import {
    hostsHerbRequests,
    hostsOreRequests,
    huntPlayers,
    needsLevel35Player,
  } from "#lib/data/regional-events.ts";
  import {
    formatDuration,
    formatNumber,
    formatPercent as formatFraction,
    formatRange,
  } from "#lib/utils/format.ts";
  import { chestRewardChance } from "#lib/utils/chest-reward.ts";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import Seo from "#lib/components/Seo.svelte";
  import TrapMechanics from "#lib/components/TrapMechanics.svelte";
  import TrapEffect from "#lib/components/TrapEffect.svelte";
  import { virtueHref } from "#lib/virtues/display.ts";

  let { data } = $props();
  // Source: server-scripts/WeatherType.cs:1-10 — the zone weather kinds; None shows no weather line.
  const WEATHER_LABELS: Record<string, string | null> = {
    None: null,
    Rain: "Rain",
    Snow: "Snow",
    Ashes: "Ashes",
    SandStorm: "Sandstorm",
    FireEmber: "Fire embers",
    DiseaseMotes: "Disease motes",
  };
  function weatherLabel(type: string): string | null {
    if (!(type in WEATHER_LABELS)) throw new Error(`Unknown weather ${type}`);
    return WEATHER_LABELS[type];
  }
  const weather = $derived(
    data.zone.weather_type ? weatherLabel(data.zone.weather_type) : null,
  );
  const SEASON_ORDER_LIST = Object.keys(SEASONS) as Season[];

  // Split monsters by type
  function isCritter(m: ZoneMonster): boolean {
    return (
      m.type_name === "Critter" ||
      (m.level === 1 && m.gold_min === 0 && m.gold_max === 0)
    );
  }

  const bosses = $derived(data.monsters.filter((m) => m.is_boss));
  const elites = $derived(
    data.monsters.filter((m) => m.is_elite && !m.is_boss),
  );
  const critters = $derived(
    data.monsters.filter((m) => !m.is_boss && !m.is_elite && isCritter(m)),
  );
  const creatures = $derived(
    data.monsters.filter((m) => !m.is_boss && !m.is_elite && !isCritter(m)),
  );

  // Check if ANY monster in this zone has level variance (for consistent column alignment)
  const anyMonsterHasVariance = $derived(
    data.monsters.some(
      (m) => m.level_min !== m.level_max || m.health_min !== m.health_max,
    ),
  );

  // Monster column definitions
  const monsterColumns: ColumnDef<ZoneMonster>[] = [
    {
      accessorKey: "name",
      header: "Name",
      minSize: 220,
    },
    {
      accessorKey: "level",
      header: "Level",
      size: 100,
    },
    {
      id: "health",
      accessorFn: (row) => row.health_min,
      header: statName("health"),
      size: 120,
    },
    {
      accessorKey: "spawn_count",
      header: "Spawns",
      size: 110,
    },
    ...createRespawnColumns<ZoneMonster>(),
    mapColumn,
  ];

  // Altar column definitions
  const altarColumns: ColumnDef<ZoneAltar>[] = [
    { accessorKey: "name", header: "Name", size: 220 },
    {
      accessorKey: "required_activation_item_name",
      header: "Activation Item",
      minSize: 220,
    },
    {
      accessorKey: "min_level_required",
      header: "Level",
      size: 150,
    },
    {
      accessorKey: "total_waves",
      header: "Waves",
      size: 150,
    },
    mapColumn,
  ];

  // NPC column definitions
  const npcColumns: ColumnDef<ZoneNpc>[] = [
    { accessorKey: "name", header: "Name", size: 220 },
    {
      id: "roles",
      header: "Roles",
      accessorFn: (row) => getActiveRoles(row.roles).map((r) => r.key),
      enableSorting: false,
      minSize: 220,
      filterFn: (row, columnId, filterValue: string[]) => {
        const roleKeys = row.getValue(columnId) as string[];
        return filterValue.some((v) => roleKeys.includes(v));
      },
    },
    mapColumn,
  ];

  // Chest column definitions. A column that would be empty for every chest here is left out.
  const chestColumns = $derived<ColumnDef<ZoneChest>[]>([
    { id: "name", header: "Icon", size: 58 },
    ...(data.chests.some((chest) => chest.key_required_id)
      ? [
          {
            id: "key",
            header: "Key",
            meta: { wrap: true },
            minSize: 160,
            accessorFn: (row: ZoneChest) => row.key_required_name || "",
            sortFn: (rowA: Row<ZoneChest>, rowB: Row<ZoneChest>) => {
              const a = rowA.original.key_required_name;
              const b = rowB.original.key_required_name;
              if (a === null && b === null) return 0;
              if (a === null) return 1;
              if (b === null) return -1;
              return a.localeCompare(b);
            },
          },
        ]
      : []),
    ...(data.chests.some((chest) => chest.item_reward_id)
      ? [
          {
            id: "item",
            header: "Item",
            meta: { wrap: true },
            minSize: 150,
            accessorFn: (row: ZoneChest) => row.item_reward_name || "",
          },
        ]
      : []),
    {
      id: "gold",
      header: "Gold",
      minSize: 100,
      accessorFn: (row) => row.gold_max,
    },
    {
      id: "chance",
      header: "Reward Chance",
      size: 140,
      accessorFn: (row) => chestRewardChance(row),
      sortFn: "basic",
    },
    ...(data.chests.some((chest) => chest.drop_count > 0)
      ? [
          {
            id: "drops",
            header: "Random Drops",
            size: 130,
            accessorFn: (row: ZoneChest) => row.drop_count,
          },
        ]
      : []),
    {
      accessorKey: "respawn_time",
      header: "Respawn",
      size: 95,
    },
    { ...mapColumn, size: 88 },
  ]);

  const trapColumns: ColumnDef<ZoneTrap>[] = [
    {
      id: "effect",
      header: "Effect",
      size: 360,
      accessorFn: (row) =>
        row.effect_skill_name ?? row.teleport_zone_name ?? "Unknown effect",
    },
    {
      id: "mechanics",
      header: "Mechanics",
      minSize: 280,
      accessorFn: (row) => row.name,
    },
    mapColumn,
  ];

  // Derive unique roles from the NPCs in this zone for filtering
  const roleOptions = $derived.by(() => {
    const allRoleKeys: string[] = [];
    for (const npc of data.npcs) {
      for (const role of getActiveRoles(npc.roles)) {
        if (!allRoleKeys.includes(role.key)) {
          allRoleKeys.push(role.key);
        }
      }
    }
    return ROLE_CONFIG.filter((r) => allRoleKeys.includes(r.key))
      .map((r) => ({ value: r.key, label: r.label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  // Group gathering resources by type
  const plants = $derived(data.gatherResources.filter((r) => r.is_plant));
  const minerals = $derived(data.gatherResources.filter((r) => r.is_mineral));
  const radiantSparks = $derived(
    data.gatherResources.filter((r) => r.is_radiant_spark),
  );
  const fishingSpots = $derived(
    data.gatherResources.filter((r) => r.is_fishing_spot),
  );
  const otherResources = $derived(
    data.gatherResources.filter(
      (r) =>
        !r.is_plant &&
        !r.is_mineral &&
        !r.is_radiant_spark &&
        !r.is_fishing_spot,
    ),
  );
  function formatPercent(
    value: number,
    options: Parameters<typeof formatFraction>[1] = {
      decimals: 1,
      trailingZeros: true,
    },
  ): string {
    return formatFraction(value, options);
  }
  import { snapshot } from "$app/navigation";
  let query = $state("");
  let playerClass = $state("");
  let playerLevel = $state<number>();
  let starters = $state(false);
  let offersOpen = $state(false);
  snapshot({
    id: "zone-offers",
    capture: () => ({ query, offersOpen, playerClass, playerLevel, starters }),
    restore: (value) => {
      ({ query, offersOpen, playerClass, playerLevel, starters } = value);
    },
    reset: () => {
      query = "";
      playerClass = "";
      playerLevel = undefined;
      starters = false;
      offersOpen = false;
    },
  });
  const offers = $derived(
    data.offers.flatMap((offer) => {
      const npc = data.npcs.find((n) => n.id === offer.npc_id);
      return npc &&
        (!playerClass ||
          !offer.classes.length ||
          offer.classes.includes(playerClass)) &&
        (!playerLevel || playerLevel >= offer.level_required) &&
        (!starters || !offer.hasPrevious) &&
        [npc.name, offer.name].some((s) =>
          s.toLowerCase().includes(query.trim().toLowerCase()),
        )
        ? [{ ...offer, npc }]
        : [];
    }),
  );
  const areaList = new Intl.ListFormat("en-GB");
  const sections = $derived(
    [
      {
        id: "items",
        title: "Items",
        count: data.itemCount,
        href: `/items?items.zone_ids=${data.zone.id}`,
      },
      { id: "quests", title: "Quest Offers", count: data.offers.length },
      { id: "creatures", title: "Creatures", count: creatures.length },
      { id: "altars", title: "Altars", count: data.altars.length },
      { id: "chests", title: "Chests", count: data.chests.length },
      {
        id: "resources",
        title: "Resources",
        count: data.gatherResources.length,
      },
      { id: "npcs", title: "NPCs", count: data.npcs.length },
    ].filter((section) => section.count),
  );
</script>

{#snippet renderMonsterCell({
  cell,
  row,
}: {
  cell: Cell<ZoneMonster, unknown>;
  row: Row<ZoneMonster>;
})}
  {@const hasVariance = row.original.level_min !== row.original.level_max}
  {#if cell.column.id === "map"}
    <RowMap entityType="monster" row={row.original} />
  {:else if cell.column.id === "name"}
    <div class="flex min-w-0 items-center gap-1.5">
      <EntityLink
        href="/monsters/{row.original.id}"
        name={row.original.name}
        domain="monster"
        entityId={row.original.id}
        imageKind="primary"
        imageAvailable={row.original.visual_public_path}
        variant="reference"
        fallback={Skull}
        size={32}
        title={row.original.name}
        class="min-w-0 max-w-full"
        nameClass="truncate"
      />
      <SeasonIcons seasons={row.original.season ? [row.original.season] : []} />
    </div>
  {:else if cell.column.id === "level"}
    <span class="ml-auto">
      {row.original.level_min}<span
        class={anyMonsterHasVariance
          ? hasVariance
            ? ""
            : "invisible"
          : "hidden"}
      >
        +
      </span>
    </span>
  {:else if cell.column.id === "health"}
    <span class="ml-auto">
      {formatNumber(row.original.health_min)}<span
        class={anyMonsterHasVariance
          ? row.original.health_min < row.original.health_max
            ? ""
            : "invisible"
          : "hidden"}
      >
        +
      </span>
    </span>
  {:else if cell.column.id === "spawn_count"}
    <span class="ml-auto">{formatNumber(row.original.spawn_count)}</span>
  {:else if isRespawnColumn(cell.column.id)}
    <RespawnCells columnId={cell.column.id} row={row.original} />
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderMonsterHeader({
  header,
}: {
  header: Header<ZoneMonster, unknown>;
})}
  {#if header.id === "level" || header.id === "health" || header.id === "spawn_count" || header.id === "respawn_time" || header.id === "respawn_chance" || header.id === "special"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderAltarCell({
  cell,
  row,
}: {
  cell: Cell<ZoneAltar, unknown>;
  row: Row<ZoneAltar>;
})}
  {#if cell.column.id === "map"}
    <RowMap entityType="altar" row={row.original} />
  {:else if cell.column.id === "name"}
    <span>{row.original.name}</span>
  {:else if cell.column.id === "required_activation_item_name"}
    {#if row.original.required_activation_item_id && row.original.required_activation_item_name}
      {@const link = data.itemLinks[row.original.required_activation_item_id]}
      <ItemLink
        itemId={row.original.required_activation_item_id}
        itemName={row.original.required_activation_item_name}
        quality={link.quality}
        tooltipHtml={link.tooltipHtml}
        imageAvailable={link.imagePath}
        variant="reference"
        fallback={Package}
      />
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "min_level_required"}
    <span class="ml-auto">
      {#if row.original.min_level_required > 1}
        {row.original.min_level_required}
      {:else}
        <span class="text-muted-foreground">-</span>
      {/if}
    </span>
  {:else if cell.column.id === "total_waves"}
    <span class="ml-auto">{formatNumber(row.original.total_waves)}</span>
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderAltarHeader({ header }: { header: Header<ZoneAltar, unknown> })}
  {#if header.id === "min_level_required" || header.id === "total_waves"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderNpcCell({
  cell,
  row,
}: {
  cell: Cell<ZoneNpc, unknown>;
  row: Row<ZoneNpc>;
})}
  {#if cell.column.id === "map"}
    <RowMap entityType="npc" row={row.original} />
  {:else if cell.column.id === "name"}
    <div class="flex min-w-0 items-center gap-1.5">
      <EntityLink
        href="/npcs/{row.original.id}"
        name={row.original.name}
        domain="npc"
        entityId={row.original.id}
        imageKind="primary"
        imageAvailable={row.original.visual_public_path}
        variant="reference"
        fallback={User}
        size={32}
        title={row.original.name}
        class="min-w-0 max-w-full"
        nameClass="truncate"
      />
      <SeasonIcons seasons={row.original.season ? [row.original.season] : []} />
    </div>
  {:else if cell.column.id === "roles"}
    <RoleBadges roles={row.original.roles} />
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderNpcHeader({ header }: { header: Header<ZoneNpc, unknown> })}
  {#if header.column.id === "roles" && roleOptions.length > 0}
    <DataTableFacetedFilter
      column={header.column}
      title="Roles"
      options={roleOptions}
    />
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderChestCell({
  cell,
  row,
}: {
  cell: Cell<ZoneChest, unknown>;
  row: Row<ZoneChest>;
})}
  {#if cell.column.id === "map"}
    <RowMap
      entityType="chest"
      row={{ ...row.original, name: `Chest in ${data.zone.name}` }}
    />
  {:else if cell.column.id === "name"}
    <a
      href="/chests/{row.original.id}"
      aria-label={`Chest in ${data.zone.name}`}
      title={`Chest in ${data.zone.name}`}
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
  {:else if cell.column.id === "key"}
    {#if row.original.key_required_id && row.original.key_required_name}
      {@const link = data.itemLinks[row.original.key_required_id]}
      <ItemLink
        itemId={row.original.key_required_id}
        itemName={row.original.key_required_name}
        quality={link.quality}
        tooltipHtml={link.tooltipHtml}
        imageAvailable={link.imagePath}
        variant="reference"
        fallback={Package}
      />
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "item"}
    {#if row.original.item_reward_id && row.original.item_reward_name}
      {@const link = data.itemLinks[row.original.item_reward_id]}
      <div class="flex items-center gap-1">
        <ItemLink
          itemId={row.original.item_reward_id}
          itemName={row.original.item_reward_name}
          quality={link.quality}
          tooltipHtml={link.tooltipHtml}
          imageAvailable={link.imagePath}
          variant="reference"
          fallback={Package}
        />
        <span class="text-muted-foreground">
          ×{row.original.item_reward_amount > 1
            ? formatRange(1, row.original.item_reward_amount)
            : "1"}
        </span>
      </div>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "gold"}
    {#if row.original.gold_max > 0}
      <span class="text-currency">
        {row.original.gold_min === row.original.gold_max
          ? formatNumber(row.original.gold_min)
          : formatRange(row.original.gold_min, row.original.gold_max)}
      </span>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "chance"}
    {formatPercent(chestRewardChance(row.original))}
  {:else if cell.column.id === "drops"}
    {#if row.original.drop_count > 0}
      <span class="text-muted-foreground">
        {formatNumber(row.original.drop_count)} items
      </span>
    {:else}
      <span class="text-muted-foreground">-</span>
    {/if}
  {:else if cell.column.id === "respawn_time"}
    <span class="ml-auto">{formatDuration(row.original.respawn_time)}</span>
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderChestHeader({ header }: { header: Header<ZoneChest, unknown> })}
  {#if header.id === "respawn_time"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderTrapCell({
  cell,
  row,
}: {
  cell: Cell<ZoneTrap, unknown>;
  row: Row<ZoneTrap>;
})}
  {#if cell.column.id === "map"}
    <RowMap
      entityType="trap"
      row={{
        ...row.original,
        name: trapMapName(row.original, data.zone.name),
      }}
    />
  {:else if cell.column.id === "effect"}
    <TrapEffect
      effectSkillId={row.original.effect_skill_id}
      effectSkillName={row.original.effect_skill_name}
      teleportZoneId={row.original.teleport_zone_id}
      teleportZoneName={row.original.teleport_zone_name}
    />
  {:else if cell.column.id === "mechanics"}
    <TrapMechanics
      type={row.original.type}
      fireInterval={row.original.fire_interval}
    />
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderTrapHeader({ header }: { header: Header<ZoneTrap, unknown> })}
  {header.column.columnDef.header}
{/snippet}

<Seo
  title={detailTitle(data.zone.name, { family: "Zone" })}
  description={data.description}
  path={`/zones/${data.zone.id}`}
/>

<div class="container mx-auto p-4 md:p-8 space-y-6 max-w-6xl">
  <!-- Breadcrumb -->
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Zones", href: "/zones" },
      { label: data.zone.name },
    ]}
  />

  <!-- Header -->
  <div>
    <div class="flex items-center gap-3 flex-wrap">
      <h1 class="text-3xl font-bold">{data.zone.name}</h1>
      {#if data.zone.has_map_bounds}
        <MapLink entityId={data.zone.id} entityType="zone" />
      {/if}
      {#if data.zone.is_dungeon}
        <Badge
          class="bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
        >
          Dungeon
        </Badge>
      {:else}
        <Badge
          class="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
        >
          Overworld
        </Badge>
      {/if}
    </div>

    <div
      class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"
    >
      {#if data.zone.level_min !== null || data.zone.level_max !== null}
        <span>
          Level: {#if data.zone.level_min === data.zone.level_max}
            {data.zone.level_min}
          {:else}
            {formatRange(
              data.zone.level_min ?? "?",
              data.zone.level_max ?? "?",
            )}
            {#if data.zone.level_median !== null}
              (median {data.zone.level_median})
            {/if}
          {/if}
        </span>
      {/if}
      {#if data.zone.discovery_exp > 0 && !data.chambers}
        <span>
          Discovery XP: <MechanicsLink section="experience">
            {formatNumber(data.zone.discovery_exp)}
          </MechanicsLink>
        </span>
      {/if}
      {#if weather}
        <span>Weather: {weather}</span>
      {/if}
    </div>
  </div>
  {#if data.chambers}
    <ChambersZoneOverview overview={data.chambers} />
  {:else if !data.zone.has_map_bounds}
    <p
      class="rounded-md border bg-muted/30 p-4 text-pretty text-muted-foreground"
    >
      At the developers' request, nothing in {data.zone.name} is shown on the map.
    </p>
  {/if}

  {#if !data.chambers}
    <ZoneOverview
      zoneName={data.zone.name}
      picture={data.picture}
      monsters={[...bosses, ...elites]}
      connections={data.connectedZones}
      {sections}
    />
  {/if}
  {#each data.hazards as hazard (hazard.skillId)}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Flame class="h-5 w-5 text-orange-500" />
        Zone Hazard
      </h2>
      <div class="bg-muted/30 rounded-md border p-4 space-y-2">
        <!-- Source: server-scripts/ZoneTrigger.cs:ActiveEnviromentHazard — each player and mercenary is checked against their own resist, on entry and every 5 seconds. -->
        <!-- Source: server-scripts/Skills.cs:GetFinalDamageDoT — the matching resist reduces each tick. -->
        <p class="text-pretty">
          <a href="/skills/{hazard.skillId}" class="reference-link">
            {hazard.skillName}
          </a>
          deals {formatNumber(hazard.damagePerSecond)}
          {hazard.damageType} damage each second, before {hazard.resistName}
          reduces it. It affects you and your mercenaries in {areaList.format(
            hazard.areas,
          )}.
        </p>
        <p class="text-pretty">
          Anyone with at least {formatNumber(hazard.resistNeeded)}
          {hazard.resistName} is not affected. Each mercenary needs that much too.
        </p>
      </div>
    </section>
  {/each}
  {#if data.offers.length}
    <details
      bind:open={offersOpen}
      id="quests"
      class="reference-disclosure px-4"
    >
      <summary>
        Quest Offers ({data.offers.length})
      </summary>
      <div class="pb-4 space-y-3">
        <p class="text-sm text-muted-foreground">
          Sorted by recommended level. Check each quest for other requirements.
        </p>
        <div
          class="js-only grid grid-cols-2 items-end gap-3 text-sm sm:grid-cols-[1fr_7rem_1fr] lg:grid-cols-[12rem_7rem_auto_1fr]"
        >
          <label class="grid gap-1">
            Class <select
              class="min-h-11 w-full rounded-lg border bg-background px-2 text-base"
              bind:value={playerClass}
            >
              <option value="">
                All Classes
              </option>{#each data.playerClasses as name (name)}<option
                  value={name}
                >
                  {name}
                </option>{/each}
            </select>
          </label>
          <label class="grid gap-1">
            Your Level <input
              class="min-h-11 w-full rounded-lg border bg-background px-3 text-base"
              type="number"
              min="1"
              placeholder="Any"
              bind:value={playerLevel}
            />
          </label>
          <label
            class="col-span-full sm:col-span-1 flex items-center gap-2 min-h-11"
          >
            <input class="size-4" type="checkbox" bind:checked={starters} />No
            Prior Quest
          </label>
          <input
            type="search"
            class="col-span-full lg:col-span-1 min-h-11 w-full rounded-lg border bg-background px-3 text-base"
            placeholder="Find a quest or NPC"
            aria-label="Find a quest or NPC"
            bind:value={query}
          />
        </div>
        {#if offers.length !== data.offers.length}
          <div
            class="flex justify-between items-center text-sm text-muted-foreground"
          >
            <span>{offers.length} of {data.offers.length} offers</span><button
              type="button"
              class="reference-link min-h-10"
              onclick={() => {
                query = "";
                playerClass = "";
                playerLevel = undefined;
                starters = false;
              }}
            >
              Reset Filters
            </button>
          </div>
        {/if}
        <ul class="divide-y border-t">
          {#each offers as offer (offer.id + ":" + offer.npc_id)}
            <li
              class="grid grid-cols-[4rem_1fr] items-start gap-x-3 gap-y-1 py-3 text-sm sm:grid-cols-[4rem_1fr_1fr]"
            >
              <span class="tabular-nums text-muted-foreground">
                Lv. {formatRecommendedLevel(
                  offer.level_recommended,
                  offer.veteran_level_recommended,
                )}
              </span>
              <span class="flex items-start gap-2">
                <span class="flex h-lh items-center">
                  <QuestTypeIcon type={offer.quest_type} />
                </span>
                <span>
                  <a href="/quests/{offer.id}" class="reference-link">
                    {offer.name}
                  </a><span class="block text-muted-foreground text-sm">
                    {[
                      offer.level_required > 1
                        ? "Requires Lv. " + offer.level_required
                        : null,
                      ...offer.classes,
                      offer.hasPrevious ? "Prior quest" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              </span>
              <span
                class="col-start-2 flex items-center gap-2 pl-6 sm:col-start-3 sm:pl-0"
              >
                <a class="reference-link" href="/npcs/{offer.npc.id}">
                  {offer.npc.name}
                </a><SeasonIcons
                  seasons={offer.npc.season ? [offer.npc.season] : []}
                />
              </span>
            </li>
          {:else}<li class="py-4 text-sm">
              No matching quests or NPCs.
            </li>{/each}
        </ul>
      </div>
    </details>
  {/if}
  <!-- Bosses Section -->
  {#if bosses.length > 0}
    <section id="bosses">
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Crown class="h-5 w-5 text-cyan-500" />
        Bosses ({formatNumber(bosses.length)})
      </h2>
      <DataTable
        data={bosses}
        columns={monsterColumns}
        renderCell={renderMonsterCell}
        renderHeader={renderMonsterHeader}
        initialSorting={[
          { id: "level", desc: true },
          { id: "health", desc: true },
          { id: "name", desc: false },
        ]}
        urlKey="zone-{data.zone.id}-bosses"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- Elites Section -->
  {#if elites.length > 0}
    <section id="elites">
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Shield class="h-5 w-5 text-purple-500" />
        Elites ({formatNumber(elites.length)})
      </h2>
      <DataTable
        data={elites}
        columns={monsterColumns}
        renderCell={renderMonsterCell}
        renderHeader={renderMonsterHeader}
        initialSorting={[
          { id: "level", desc: true },
          { id: "health", desc: true },
          { id: "name", desc: false },
        ]}
        urlKey="zone-{data.zone.id}-elites"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- Creatures Section -->
  {#if creatures.length > 0}
    <section id="creatures">
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Sword class="h-5 w-5 text-red-500" />
        Creatures ({formatNumber(creatures.length)})
      </h2>
      <DataTable
        data={creatures}
        columns={monsterColumns}
        renderCell={renderMonsterCell}
        renderHeader={renderMonsterHeader}
        initialSorting={[
          { id: "level", desc: true },
          { id: "health", desc: true },
          { id: "name", desc: false },
        ]}
        urlKey="zone-{data.zone.id}-creatures"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- Altars Section -->
  {#if data.altars.length > 0}
    <section id="altars">
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Flame class="h-5 w-5 text-orange-500" />
        Altars ({formatNumber(data.altars.length)})
      </h2>
      <DataTable
        data={data.altars}
        columns={altarColumns}
        renderCell={renderAltarCell}
        renderHeader={renderAltarHeader}
        urlKey="zone-{data.zone.id}-altars"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- Renewal Sage Section -->
  {#if data.renewalSage}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <RefreshCw class="h-5 w-5 text-emerald-500" />
        Renewal Sage
      </h2>
      <div class="bg-muted/30 rounded-md border p-4">
        <!-- Source: server-scripts/Npc.cs:1769-1775; server-scripts/Player.cs:17026-17053 — renewal uses gold when priced and resets respawn timers for monsters that can return. -->
        <!-- Source: server-scripts/UINpcTrading.cs:1037-1045 — Charisma can reduce the ordinary dungeon fee by up to 25%. -->
        <p class="flex flex-wrap items-center gap-x-1 gap-y-2">
          <EntityLink
            href="/npcs/{data.renewalSage.id}"
            name={data.renewalSage.name}
            domain="npc"
            entityId={data.renewalSage.id}
            imageKind="primary"
            imageAvailable={data.renewalSage.visual_public_path}
            variant="reference"
            fallback={User}
            size={32}
          />
          <span>in</span>
          <a href="/zones/{data.renewalSage.zone_id}" class="reference-link">
            {data.renewalSage.zone_name}
          </a>
          <span>
            can reset respawn timers for monsters in this dungeon.
            {#if data.renewalSage.gold_cost > 0}
              The base fee is <span class="whitespace-nowrap text-currency">
                {formatNumber(data.renewalSage.gold_cost)} gold
              </span> before your Charisma discount (up to 25%).
            {/if}
          </span>
        </p>
      </div>
    </section>
  {/if}

  <!-- Critters Section -->
  {#if critters.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <PawPrint class="h-5 w-5 text-green-500" />
        Critters ({formatNumber(critters.length)})
      </h2>
      <DataTable
        data={critters}
        columns={monsterColumns}
        renderCell={renderMonsterCell}
        renderHeader={renderMonsterHeader}
        initialSorting={[
          { id: "level", desc: true },
          { id: "health", desc: true },
          { id: "name", desc: false },
        ]}
        urlKey="zone-{data.zone.id}-critters"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- NPCs Section -->
  {#if data.npcs.length > 0}
    <section id="npcs">
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Users class="h-5 w-5 text-blue-500" />
        NPCs ({formatNumber(data.npcs.length)})
      </h2>
      <DataTable
        data={data.npcs}
        columns={npcColumns}
        renderCell={renderNpcCell}
        renderHeader={renderNpcHeader}
        initialSorting={[{ id: "name", desc: false }]}
        urlKey="zone-{data.zone.id}-npcs"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  {#if data.escort}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Landmark class="h-5 w-5 text-pink-500" />
        Stranded Adventurer
      </h2>
      <div class="bg-muted/30 rounded-md border p-4 space-y-2">
        <!-- Source: server-scripts/VirtueEncounters.cs:TrySpawnEscort,TryEscortPosition — a random safe spot at least 24 yd from where you came in. -->
        <p class="text-pretty">
          If your <a href={virtueHref("compassion")} class="reference-link">
            Compassion
          </a>
          blessing is active when you enter {data.zone.name}, an adventurer may
          be stranded somewhere inside, at least 24&nbsp;yd from where you came
          in. They are level {data.escort.level} with {formatNumber(
            data.escort.health,
          )} Health.
        </p>
        <!-- Source: server-scripts/VirtueEscort.cs:OnInteractServer,ServerTick — 15 minutes from talking to them, and a 35 yd leash. -->
        <p class="text-pretty">
          Talk to them to start the escort. From then on, monsters can attack
          them, and you have 15&nbsp;minutes to lead them out. The escort ends
          if they die or you get more than 35&nbsp;yd away from them.
        </p>
        <a href={virtueHref("compassion")} class="inline-block reference-link">
          How Escorts Work
        </a>
      </div>
    </section>
  {/if}

  <!-- Chests Section -->
  {#if data.chests.length > 0}
    <section id="chests">
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Box class="h-5 w-5 text-sky-500" />
        Chests ({formatNumber(data.chests.length)})
      </h2>
      <DataTable
        data={data.chests}
        columns={chestColumns}
        renderCell={renderChestCell}
        renderHeader={renderChestHeader}
        initialSorting={[{ id: "gold", desc: true }]}
        urlKey="zone-{data.zone.id}-chests"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- Traps Section -->
  {#if data.traps.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <TriangleAlert class="h-5 w-5 text-rose-600" />
        Traps ({formatNumber(data.traps.length)})
      </h2>
      <DataTable
        data={data.traps}
        columns={trapColumns}
        renderCell={renderTrapCell}
        renderHeader={renderTrapHeader}
        initialSorting={[{ id: "effect", desc: false }]}
        urlKey="zone-{data.zone.id}-traps"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- Gathering Resources Section -->
  {#if data.gatherResources.length > 0}
    <section id="resources" class="mb-8">
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Gem class="h-5 w-5 text-amber-500" />
        Resources ({formatNumber(data.gatherResources.length)})
      </h2>

      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {#if plants.length > 0}
          <div class="rounded-md border bg-muted/30 p-4">
            <h3
              class="mb-3 font-medium text-green-700 dark:text-green-400 flex items-center gap-2"
            >
              <Leaf class="h-4 w-4" />
              Plants ({formatNumber(plants.length)})
            </h3>
            <ul class="space-y-1">
              {#each plants as resource (resource.id)}
                <li class="flex justify-between">
                  <a href="/gather-items/{resource.id}" class="reference-link">
                    {resource.name}
                  </a>
                  <span class="text-muted-foreground">
                    x{resource.spawn_count}
                  </span>
                </li>
              {/each}
            </ul>
          </div>
        {/if}

        {#if minerals.length > 0}
          <div class="rounded-md border bg-muted/30 p-4">
            <h3
              class="mb-3 font-medium text-amber-800 dark:text-amber-300 flex items-center gap-2"
            >
              <Pickaxe class="h-4 w-4" />
              Minerals ({formatNumber(minerals.length)})
            </h3>
            <ul class="space-y-1">
              {#each minerals as resource (resource.id)}
                <li class="flex justify-between">
                  <a href="/gather-items/{resource.id}" class="reference-link">
                    {resource.name}
                  </a>
                  <span class="text-muted-foreground">
                    x{resource.spawn_count}
                  </span>
                </li>
              {/each}
            </ul>
          </div>
        {/if}

        {#if radiantSparks.length > 0}
          <div class="rounded-md border bg-muted/30 p-4">
            <h3
              class="mb-3 font-medium text-purple-800 dark:text-purple-300 flex items-center gap-2"
            >
              <Sparkles class="h-4 w-4" />
              Radiant Sparks ({formatNumber(radiantSparks.length)})
            </h3>
            <ul class="space-y-1">
              {#each radiantSparks as resource (resource.id)}
                <li class="flex justify-between">
                  <a href="/gather-items/{resource.id}" class="reference-link">
                    {resource.name}
                  </a>
                  <span class="text-muted-foreground">
                    x{resource.spawn_count}
                  </span>
                </li>
              {/each}
            </ul>
          </div>
        {/if}

        {#if fishingSpots.length > 0}
          <div class="rounded-md border bg-muted/30 p-4">
            <h3
              class="mb-3 font-medium text-cyan-800 dark:text-cyan-300 flex items-center gap-2"
            >
              <Fish class="h-4 w-4" />
              Fishing Spots ({formatNumber(fishingSpots.length)})
            </h3>
            <ul class="space-y-1">
              {#each fishingSpots as resource (resource.id)}
                <li class="flex justify-between">
                  <a
                    href="/gather-items/{resource.id.replace(
                      /_[0-9a-f]{8}$/u,
                      '',
                    )}"
                    class="reference-link"
                  >
                    {resource.name}
                  </a>
                  <span class="text-muted-foreground">
                    x{resource.spawn_count}
                  </span>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
        {#if otherResources.length > 0}
          <div class="rounded-md border bg-muted/30 p-4">
            <h3
              class="mb-3 font-medium text-slate-600 dark:text-slate-400 flex items-center gap-2"
            >
              <Scroll class="h-4 w-4" />
              Other ({formatNumber(otherResources.length)})
            </h3>
            <ul class="space-y-1">
              {#each otherResources as resource (resource.id)}
                <li class="flex justify-between">
                  <a href="/gather-items/{resource.id}" class="reference-link">
                    {resource.name}
                  </a>
                  <span class="text-muted-foreground">
                    x{resource.spawn_count}
                  </span>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      </div>
    </section>
  {/if}

  {#if data.market}
    <section id="milldenn-market">
      <div class="mb-4 flex items-center gap-2">
        <h2 class="flex items-center gap-2 text-xl font-semibold">
          <Store class="h-5 w-5 text-emerald-500" />
          Milldenn Market
        </h2>
        <a
          href={MARKET_PAGE}
          class="ml-auto inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          <CircleHelp class="h-4 w-4" />
          How the Market Works
        </a>
      </div>
      <div class="space-y-3 rounded-md border bg-muted/30 p-4">
        <!-- Source: server-scripts/MilldennMarketGoods.cs:TryOffer,MakeLot — ordinary price band and special offers. -->
        <p class="text-muted-foreground">
          Traders around the fountain in Milldenn sell ordinary goods at {formatNumber(
            data.market.priceMultiplier.min,
          )} to {formatNumber(data.market.priceMultiplier.max)} times their normal
          price. Rare materials, boss equipment and market exclusives can cost more.
        </p>
        <MapLink entityId={data.market.stallId} entityType="market_stall" />
      </div>
    </section>
  {/if}

  {#if data.eventRegion || data.prosperityRegion}
    <section>
      <div class="mb-4 flex items-center gap-2">
        <h2 class="flex items-center gap-2 text-xl font-semibold">
          <Megaphone class="h-5 w-5 text-amber-500" />
          Regional Events
        </h2>
        <a
          href="/mechanics/regional-events"
          class="ml-auto inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          <CircleHelp class="h-4 w-4" />
          How Regional Events Work
        </a>
      </div>
      <div class="space-y-3 rounded-md border bg-muted/30 p-4">
        {#if data.eventRegion}
          {@const region = data.eventRegion}
          <!-- Source: server-scripts/RegionalEvents.cs:TryStart; server-scripts/RegionalEventActivities.cs:Discover,AddAvailableKinds — herb, ore and invasion requests follow code rules, and fishing, hunting and cooking follow the region's discovered activities. -->
          <p class="text-muted-foreground">
            {#if needsLevel35Player(region.zoneNumber)}
              While a level 35 or higher player is online, this region can host:
            {:else}
              This region can host:
            {/if}
          </p>
          <ul class="list-disc space-y-1 pl-5">
            {#if hostsHerbRequests(region.zoneNumber)}
              <li>The Apothecaries' Call: gather plants</li>
            {/if}
            {#if hostsOreRequests(region.zoneNumber)}
              <li>Fires of the Forge: mine ore</li>
            {/if}
            {#if region.fishing}
              <li>The Fishers' Request: catch fish</li>
            {/if}
            {#if region.huntTargets.length > 0}
              <li>
                A Regional Hunt:
                {#each region.huntTargets as target, i (target.id)}{i > 0
                    ? ", "
                    : ""}<a href="/monsters/{target.id}" class="reference-link">
                    {target.name}
                  </a>{#if huntPlayers(target.maxPlayers)}<span
                      class="ml-1 text-sm text-muted-foreground"
                    >
                      ({huntPlayers(target.maxPlayers)})
                    </span>{/if}{/each}
              </li>
            {/if}
            {#if region.city && region.cityName}
              <li>
                Cook for {region.cityName} and Defend {region.cityName}: see the
                <a
                  href="/mechanics/regional-events#invasion-{region.city}"
                  class="reference-link"
                >
                  dishes and invaders
                </a>
              </li>
            {/if}
          </ul>
          {#if region.dungeons.length > 0}
            <!-- Source: server-scripts/RegionalEvents.cs:CombatRegion — kills in a dungeon count for the region it leads out to. -->
            <p class="text-muted-foreground">
              Its <a
                href="/mechanics/regional-events#prosperity"
                class="reference-link"
              >
                Prosperity
              </a>
              bonus also applies to monsters in
              {#each region.dungeons as dungeon, i (dungeon.id)}{i > 0
                  ? i === region.dungeons.length - 1
                    ? ", and "
                    : ", "
                  : ""}<a href="/zones/{dungeon.id}" class="reference-link">
                  {dungeon.name}
                </a>{/each}.
            </p>
          {/if}
        {:else if data.prosperityRegion}
          <!-- Source: server-scripts/RegionalEvents.cs:CombatRegion; server-scripts/RegionalEventProgress.cs:157-164 — kills in a dungeon use its region's 15% Prosperity multiplier. -->
          <p class="text-muted-foreground">
            While <a
              href="/zones/{data.prosperityRegion.id}"
              class="reference-link"
            >
              {data.prosperityRegion.name}
            </a>
            <a
              href="/mechanics/regional-events#prosperity"
              class="reference-link"
            >
              prospers
            </a> after a regional event, monsters here give 15% more XP.
          </p>
        {/if}
      </div>
    </section>
  {/if}

  <!-- Seasonal actors follow regional events because they exist only during their season. -->
  {#if data.monsters.some((monster) => monster.season) || data.npcs.some((npc) => npc.season)}
    <section>
      <div class="mb-4 flex items-center gap-2">
        <h2 class="flex items-center gap-2 text-xl font-semibold">
          <CalendarDays class="h-5 w-5 text-violet-500" />
          Seasonal Events
        </h2>
        <a
          href={SEASONAL_EVENTS_HREF}
          class="ml-auto inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          <CircleHelp class="h-4 w-4" />
          How Seasonal Events Work
        </a>
      </div>
      <div class="space-y-3 rounded-md border bg-muted/30 p-4">
        {#each SEASON_ORDER_LIST.filter((season) => data.monsters.some((m) => m.season === season) || data.npcs.some((n) => n.season === season)) as season (season)}
          <!-- Source: server-scripts/Monster.cs:UpdateServer_DEAD; server-scripts/Npc.cs:Start,UpdateServer_IDLE — seasonal monsters and NPCs are present only during their season. -->
          <p class="text-muted-foreground">
            Only during {seasonInSentence(season)}:
          </p>
          <ul class="space-y-1">
            {#each data.monsters.filter((m) => m.season === season) as monster (monster.id)}
              <li class="flex flex-wrap items-center gap-x-2 gap-y-1">
                <EntityLink
                  href="/monsters/{monster.id}"
                  name={monster.name}
                  domain="monster"
                  entityId={monster.id}
                  imageKind="primary"
                  imageAvailable={monster.visual_public_path}
                  variant="reference"
                  fallback={Skull}
                  size={28}
                />
                <span class="text-muted-foreground">
                  Level {monster.level_min}{monster.level_max !==
                  monster.level_min
                    ? ` to ${monster.level_max}`
                    : ""}, {monster.spawn_count}
                  {monster.spawn_count === 1 ? "spawn" : "spawns"}
                </span>
              </li>
            {/each}
            {#each data.npcs.filter((n) => n.season === season) as npc (npc.id)}
              {@const roles = getActiveRoles(npc.roles)}
              <li class="flex flex-wrap items-center gap-x-2 gap-y-1">
                <EntityLink
                  href="/npcs/{npc.id}"
                  name={npc.name}
                  domain="npc"
                  entityId={npc.id}
                  imageKind="primary"
                  imageAvailable={npc.visual_public_path}
                  variant="reference"
                  fallback={User}
                  size={28}
                />
                {#if roles.length}
                  <span class="text-muted-foreground">
                    {roles.map((role) => role.label.toLowerCase()).join(", ")}
                  </span>
                {/if}
              </li>
            {/each}
          </ul>
        {/each}
      </div>
    </section>
  {/if}

  <!-- Lore Section -->
  {#if data.zone.description}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <BookOpen class="h-5 w-5 text-cyan-500" />
        Lore
      </h2>
      <div class="bg-muted/30 rounded-md border p-4">
        <p class="whitespace-pre-wrap">{data.zone.description}</p>
      </div>
    </section>
  {/if}

  <!-- Sub-Zones Section -->
  <!-- A single area named after the zone says nothing new. -->
  {#if data.subZones.some((area) => area.name !== data.zone.name)}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Layers class="h-5 w-5 text-slate-500" />
        Areas ({formatNumber(data.subZones.length)})
      </h2>
      <div class="flex flex-wrap gap-2">
        {#each data.subZones as subZone (subZone.id)}
          <span
            class="inline-flex items-center gap-1.5 rounded-md bg-muted/40 px-3 py-1.5 text-sm"
          >
            {#if subZone.is_outdoor}
              <Trees class="h-3.5 w-3.5 text-green-500" />
            {:else}
              <Castle class="h-3.5 w-3.5 text-purple-500" />
            {/if}
            {subZone.name}
          </span>
        {/each}
      </div>
    </section>
  {/if}

  <!-- Zone Connections Section. Everywhere else the overview shows them. -->
  {#if data.chambers && data.connectedZones.length > 0}
    <section id="connections" class="mb-8">
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <MapPin class="h-5 w-5 text-emerald-500" />
        Connected Zones ({formatNumber(data.connectedZones.length)})
      </h2>
      <div class="flex flex-wrap gap-2">
        {#each data.connectedZones as zone (zone.id)}
          <a
            href="/zones/{zone.id}"
            class="inline-flex items-center gap-1.5 rounded-md border bg-muted/50 px-3 py-1.5 text-sm transition-colors hover:bg-muted"
          >
            {#if zone.is_dungeon}
              <Castle class="h-3.5 w-3.5 text-purple-500" />
            {:else}
              <Trees class="h-3.5 w-3.5 text-green-500" />
            {/if}
            {zone.name}
          </a>
        {/each}
      </div>
    </section>
  {/if}
</div>
