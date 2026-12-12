<script lang="ts">
  import {
    compareRecommendedLevels,
    formatRecommendedLevel,
  } from "#lib/utils/quests.ts";
  import { statName } from "#lib/stats.ts";
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import {
    DataTable,
    type ColumnDef,
    type Cell,
    type Row,
    type Header,
  } from "#lib/components/ui/data-table/index.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import SeasonLabel from "#lib/components/SeasonLabel.svelte";
  import SeasonIcons from "#lib/components/SeasonIcons.svelte";
  import {
    SEASON_ORDER,
    SEASONAL_EVENTS_HREF,
    seasonInSentence,
    type Season,
  } from "#lib/data/seasonal-events.ts";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import EntityCombatSummary from "#lib/components/EntityCombatSummary.svelte";
  import RoleBadges from "#lib/components/RoleBadges.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import OnKillFactions from "#lib/components/OnKillFactions.svelte";
  import FactionLink from "#lib/components/FactionLink.svelte";
  import { npcKillReputation } from "#lib/utils/killReputation.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import RedactedEntry from "#lib/components/RedactedEntry.svelte";
  import type {
    NpcQuestOffered,
    NpcItemSold,
    NpcDrop,
    NpcSpawnLocation,
  } from "#lib/types/npcs.ts";
  import {
    getActiveRoles,
    ROLE_DESCRIPTIONS,
    ROLE_RULES,
    type RoleConfig,
    type RoleCategory,
  } from "#lib/utils/roles.ts";
  import ClassPills from "#lib/components/ClassPills.svelte";
  import QuestTypeBadge from "#lib/components/QuestTypeBadge.svelte";
  import QuestFlagBadges from "#lib/components/QuestFlagBadges.svelte";
  import MapPin from "@lucide/svelte/icons/map-pin";
  import { ICON_BADGE } from "#lib/styles/badge.ts";
  import Scroll from "@lucide/svelte/icons/scroll";
  import ShoppingBag from "@lucide/svelte/icons/shopping-bag";
  import Gem from "@lucide/svelte/icons/gem";
  import MessageCircle from "@lucide/svelte/icons/message-circle";
  import Package from "@lucide/svelte/icons/package";
  import Sword from "@lucide/svelte/icons/sword";
  import User from "@lucide/svelte/icons/user";
  import Skull from "@lucide/svelte/icons/skull";
  import Wrench from "@lucide/svelte/icons/wrench";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import Shield from "@lucide/svelte/icons/shield";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import Compass from "@lucide/svelte/icons/compass";
  import { WORLD_BOSS_DUNGEON_ID } from "#lib/constants/constants.ts";
  import SpecialMechanicText from "#lib/components/SpecialMechanicText.svelte";
  import { getNpcSpecialMechanics } from "#lib/special-mechanics.ts";
  import Cog from "@lucide/svelte/icons/cog";
  import CircleHelp from "@lucide/svelte/icons/circle-help";
  import {
    effectiveBlockChance,
    statAtLevel,
  } from "#lib/utils/monster-stats.ts";

  const categoryColors: Record<RoleCategory, string> = {
    quest: "text-orange-500",
    merchant: "text-green-500",
    service: "text-blue-500",
    special: "text-purple-500",
    combat: "text-red-500",
    renewal: "text-teal-500",
    travel: "text-cyan-500",
  };

  let { data } = $props();

  const npcImageSrc = $derived(
    data.visualAsset ? generatedImageAsset(data.visualAsset.public_path) : null,
  );

  // Get active roles for this NPC
  const activeRoles = $derived(getActiveRoles(data.npc.roles));
  const specialMechanics = $derived(getNpcSpecialMechanics(data.npc.id));

  // Source: server-scripts/Npc.cs:1769-1775; server-scripts/Player.cs:17084-17111 — renewal uses gold when priced and resets respawn timers for monsters in the target zone.
  // Source: server-scripts/UINpcTrading.cs:1027-1035 — Charisma can reduce the fee for ordinary dungeons by up to 25%.
  function getRoleDescription(role: RoleConfig): string {
    if (role.key === "is_renewal_sage") {
      const isWorldBoss = data.npc.respawn_dungeon_id === WORLD_BOSS_DUNGEON_ID;

      if (isWorldBoss) {
        return data.npc.gold_required_respawn_dungeon > 0
          ? `Resets World Boss respawn timers for <span class="text-yellow-600 dark:text-yellow-400">${formatNumber(data.npc.gold_required_respawn_dungeon)}</span> gold.`
          : `Resets World Boss respawn timers.`;
      }

      const target = `<a href="/zones/${data.respawnDungeonZoneId}" class="text-blue-600 dark:text-blue-400 hover:underline">${data.respawnDungeonName}</a>`;

      return data.npc.gold_required_respawn_dungeon > 0
        ? `Resets respawn timers for monsters in ${target}. The base fee is <span class="text-yellow-600 dark:text-yellow-400">${formatNumber(data.npc.gold_required_respawn_dungeon)}</span> gold before your Charisma discount (up to 25%).`
        : `Resets respawn timers for monsters in ${target}.`;
    }

    if (role.key === "is_teleporter") {
      if (data.teleportRoutes.length === 0) {
        return "Teleports players to another location.";
      }

      return data.teleportRoutes
        .map((route) => {
          const from = `<a href="/zones/${route.fromZoneId}" class="text-blue-600 dark:text-blue-400 hover:underline">${route.fromZoneName}</a>`;
          const to = `<a href="/zones/${route.toZoneId}" class="text-blue-600 dark:text-blue-400 hover:underline">${route.toZoneName}</a>`;
          return route.price > 0
            ? `Teleports players from ${from} to ${to} for <span class="text-yellow-600 dark:text-yellow-400">${formatNumber(route.price)}</span> gold.`
            : `Teleports players from ${from} to ${to}.`;
        })
        .join("<br>");
    }

    return ROLE_DESCRIPTIONS[role.key]?.description ?? "";
  }

  // Get details for a role
  function getRoleDetails(role: RoleConfig): string[] | undefined {
    return ROLE_DESCRIPTIONS[role.key]?.details;
  }

  // Check if NPC has any messages
  const hasMessages = $derived(
    data.npc.welcome_messages.length > 0 || data.npc.shout_messages.length > 0,
  );

  // A copy of a rolled NPC has its own level, so its stats are read at a chosen level.
  let rolledLevel = $state((() => data.rolled?.levelMax ?? data.npc.level)());
  const stats = $derived.by(() => {
    const npc = data.npc;
    if (!data.rolled)
      return {
        level: npc.level,
        health: npc.health,
        mana: npc.mana,
        damage: npc.damage,
        magic_damage: npc.magic_damage,
        defense: npc.defense,
        magic_resist: npc.magic_resist,
        poison_resist: npc.poison_resist,
        fire_resist: npc.fire_resist,
        cold_resist: npc.cold_resist,
        disease_resist: npc.disease_resist,
        block_chance: npc.block_chance,
        critical_chance: npc.critical_chance,
        accuracy: npc.accuracy,
      };
    const level = rolledLevel;
    const at = (base: number, perLevel: number) =>
      statAtLevel(base, perLevel, level);
    const defense = at(npc.defense_base, npc.defense_per_level);
    return {
      level,
      health: at(npc.health_base, npc.health_per_level),
      mana: at(npc.mana_base, npc.mana_per_level),
      damage: at(npc.damage_base, npc.damage_per_level),
      magic_damage: at(npc.magic_damage_base, npc.magic_damage_per_level),
      defense,
      magic_resist: at(npc.magic_resist_base, npc.magic_resist_per_level),
      poison_resist: at(npc.poison_resist_base, npc.poison_resist_per_level),
      fire_resist: at(npc.fire_resist_base, npc.fire_resist_per_level),
      cold_resist: at(npc.cold_resist_base, npc.cold_resist_per_level),
      disease_resist: at(npc.disease_resist_base, npc.disease_resist_per_level),
      // Source: server-scripts/Combat.cs:blockChance,criticalChance,accuracy — the chances follow the level curves, and Armor Class adds to block.
      block_chance: effectiveBlockChance({
        base: npc.block_chance_base,
        perLevel: npc.block_chance_per_level,
        level,
        defense,
      }),
      critical_chance: at(
        npc.critical_chance_base,
        npc.critical_chance_per_level,
      ),
      accuracy: at(npc.accuracy_base, npc.accuracy_per_level),
    };
  });
  const rolledLevelText = $derived(
    data.rolled
      ? data.rolled.playerLevelOffset !== null
        ? `Level within ${data.rolled.playerLevelOffset} of yours`
        : `Level ${formatRange(data.rolled.levelMin, data.rolled.levelMax)}`
      : null,
  );

  // Check if NPC has combat stats (health > 0 indicates a combatant)
  const hasCombatStats = $derived(data.npc.health > 0);

  // Build resistances array for display (only non-zero values)
  const resistances = $derived.by(() => {
    const resists: { name: string; value: number }[] = [];
    if (stats.magic_resist !== 0)
      resists.push({ name: "Magic", value: stats.magic_resist });
    if (stats.poison_resist !== 0)
      resists.push({ name: "Poison", value: stats.poison_resist });
    if (stats.fire_resist !== 0)
      resists.push({ name: "Fire", value: stats.fire_resist });
    if (stats.cold_resist !== 0)
      resists.push({ name: "Cold", value: stats.cold_resist });
    if (stats.disease_resist !== 0)
      resists.push({ name: "Disease", value: stats.disease_resist });
    return resists;
  });

  // Build abilities array for display
  const abilities = $derived.by(() => {
    const abs: { label: string }[] = [];
    if (data.npc.invincible) abs.push({ label: "Invincible" });
    if (data.npc.see_invisibility) abs.push({ label: "Sees Invisibility" });
    if (data.npc.flee_on_low_hp) abs.push({ label: "Flees on Low HP" });
    if (data.npc.is_summonable) abs.push({ label: "Summonable" });
    return abs;
  });

  // Check which spawn columns to show
  const showRespawnColumn = $derived(data.npc.respawn_time > 0);
  const showChanceColumn = $derived(data.npc.respawn_probability < 1);

  // Check if any items have faction requirements
  const hasItemFactionRequirements = $derived(
    data.itemsSold.some((item) => item.faction_required > 0),
  );

  // Check if any quests have class requirements (for conditional column)
  const hasClassRequirements = $derived(
    [...data.questsOffered, ...data.questsCompletedHere].some(
      (q) => q.class_requirements && q.class_requirements.length > 0,
    ),
  );

  // Check if any quests have flags (for conditional column)
  const hasQuestFlags = $derived(
    [...data.questsOffered, ...data.questsCompletedHere].some(
      (q) =>
        q.is_main_quest ||
        q.is_epic_quest ||
        q.is_adventurer_quest ||
        q.is_repeatable,
    ),
  );

  // One row stands for the NPC's redacted quests, without naming any.
  function withRedactedQuests(
    quests: NpcQuestOffered[],
    count: number,
  ): NpcQuestOffered[] {
    if (count === 0) return quests;
    return [
      ...quests,
      {
        id: "",
        name: "",
        level_required: 0,
        level_recommended: 0,
        veteran_level_recommended: 0,
        is_adventurer_quest: false,
        is_main_quest: false,
        is_epic_quest: false,
        is_repeatable: false,
        display_type: "",
        redacted: count,
      },
    ];
  }
  const questsOfferedRows = $derived(
    withRedactedQuests(data.questsOffered, data.redactedQuests.offer),
  );
  const questsCompletedRows = $derived(
    withRedactedQuests(data.questsCompletedHere, data.redactedQuests.complete),
  );

  // Quest columns
  const questColumns = $derived.by(() => {
    const cols: ColumnDef<NpcQuestOffered>[] = [
      {
        id: "type",
        header: "Type",
        size: 100,
        accessorFn: (row) => row.display_type,
      },
    ];

    if (hasQuestFlags) {
      cols.push({
        id: "flags",
        header: "Categories",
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
      });
    }

    cols.push({
      accessorKey: "name",
      header: "Name",
      minSize: 200,
    });

    if (hasClassRequirements) {
      cols.push({
        id: "class",
        header: "Class",
        size: 180,
        enableSorting: false,
        accessorFn: (row) => (row.class_requirements || []).join(", "),
      });
    }

    cols.push(
      {
        accessorKey: "level_required",
        header: "Req. Level",
        size: 130,
      },
      {
        accessorKey: "level_recommended",
        sortingFn: (a, b) => compareRecommendedLevels(a.original, b.original),
        header: "Rec. Level",
        size: 130,
      },
    );

    return cols;
  });

  // Items sold columns - dynamic based on faction requirements
  const itemsSoldColumns = $derived.by(() => {
    const cols: ColumnDef<NpcItemSold>[] = [
      {
        accessorKey: "item_name",
        header: "Item",
        minSize: 250,
      },
    ];

    if (hasItemFactionRequirements) {
      cols.push({
        id: "reputation",
        header: "Reputation",
        size: 180,
        accessorFn: (row) => row.faction_required,
      });
    }

    cols.push(
      {
        accessorKey: "price",
        header: "Price",
        size: 100,
      },
      {
        id: "currency",
        header: "Currency",
        size: 220,
        minSize: 220,
        accessorFn: (row) => row.currency_item_name ?? "Gold",
      },
    );

    return cols;
  });

  // Seasonal offers use the sale table's columns, with the season's icon beside
  // the item name. One item sold in both seasons stays two rows, because each
  // season is a separate offer. Rows come ordered by season, then by name.
  type SeasonalItemSold = NpcItemSold & { season: Season };
  const seasonalRows: SeasonalItemSold[] = $derived(
    data.seasonalStock
      .flatMap((group) =>
        group.items.map((item) => ({ ...item, season: group.season })),
      )
      .sort(
        (a, b) =>
          SEASON_ORDER[a.season] - SEASON_ORDER[b.season] ||
          a.item_name.localeCompare(b.item_name),
      ),
  );
  const seasonalColumns: ColumnDef<SeasonalItemSold>[] = [
    { accessorKey: "item_name", header: "Item", minSize: 250 },
    { accessorKey: "price", header: "Price", size: 100 },
    {
      id: "currency",
      header: "Currency",
      size: 220,
      minSize: 220,
      accessorFn: (row) => row.currency_item_name ?? "Gold",
    },
  ];

  // Drop columns
  const dropColumns: ColumnDef<NpcDrop>[] = [
    {
      accessorKey: "item_name",
      header: "Item",
      minSize: 300,
    },
    {
      accessorKey: "rate",
      header: "Drop Chance",
      size: 120,
    },
  ];

  // Spawn columns (dynamic based on NPC properties)
  const spawnColumns = $derived.by(() => {
    const cols: ColumnDef<NpcSpawnLocation>[] = [
      {
        accessorKey: "zone_name",
        header: "Zone",
        minSize: 180,
      },
    ];

    if (showRespawnColumn) {
      cols.push({
        id: "respawn",
        header: "Respawn",
        size: 150,
      });
    }

    if (showChanceColumn) {
      cols.push({
        id: "chance",
        header: "Chance",
        size: 150,
      });
    }

    if (data.npc.season) {
      cols.push({ id: "active", header: "Active", size: 180 });
    }
    return cols;
  });

  function formatPercent(value: number): string {
    return `${(value * 100).toFixed(1)}%`;
  }

  function formatTime(seconds: number): string {
    if (seconds < 60) return `${formatNumber(seconds, { decimals: 20 })}s`;
    if (seconds < 3600) return `${formatNumber(Math.floor(seconds / 60))}m`;
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return mins > 0
      ? `${formatNumber(hours)}h ${formatNumber(mins)}m`
      : `${formatNumber(hours)}h`;
  }
</script>

{#snippet renderQuestCell({
  cell,
  row,
}: {
  cell: Cell<NpcQuestOffered, unknown>;
  row: Row<NpcQuestOffered>;
})}
  {#if row.original.redacted}
    {#if cell.column.id === "name"}
      <RedactedEntry kind="quest" slot={false} count={row.original.redacted} />
    {:else if cell.column.id === "level_required" || cell.column.id === "level_recommended"}
      <span class="ml-auto">-</span>
    {/if}
  {:else if cell.column.id === "type"}
    <QuestTypeBadge type={row.original.display_type} />
  {:else if cell.column.id === "flags"}
    <QuestFlagBadges quest={row.original} />
  {:else if cell.column.id === "name"}
    <div class="min-w-0">
      <a
        href="/quests/{row.original.id}"
        class="text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
      >
        {row.original.name}
      </a>
      {#if row.original.seasons?.length}
        <div class="mt-0.5 flex flex-wrap gap-x-3">
          {#each row.original.seasons as season (season)}
            <SeasonLabel {season} />
          {/each}
        </div>
      {/if}
    </div>
  {:else if cell.column.id === "class"}
    <ClassPills
      classes={(row.original.class_requirements || []).map((c) =>
        c.toLowerCase(),
      )}
    />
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
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderQuestHeader({
  header,
}: {
  header: Header<NpcQuestOffered, unknown>;
})}
  {#if header.id === "level_required" || header.id === "level_recommended"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderItemSoldCell({
  cell,
  row,
}: {
  cell: Cell<NpcItemSold, unknown> | Cell<SeasonalItemSold, unknown>;
  row: Row<NpcItemSold> | Row<SeasonalItemSold>;
})}
  {#if cell.column.id === "item_name"}
    <div class="flex min-w-0 items-center gap-1.5">
      <ItemLink
        itemId={row.original.item_id}
        itemName={row.original.item_name}
        quality={row.original.quality}
        tooltipHtml={row.original.tooltip_html}
        imageAvailable={row.original.visual_public_path}
        variant="reference"
        fallback={Package}
      />
      <SeasonIcons
        seasons={"season" in row.original ? [row.original.season] : []}
      />
    </div>
  {:else if cell.column.id === "price"}
    <span class="ml-auto">{formatNumber(row.original.price)}</span>
  {:else if cell.column.id === "currency"}
    {#if row.original.currency_item_id}
      <a
        href="/items/{row.original.currency_item_id}"
        class="text-blue-600 dark:text-blue-400 hover:underline"
      >
        {row.original.currency_item_name}
      </a>
    {:else if row.original.currency_item_name}
      <RedactedEntry kind="item" />
    {:else}
      <span class="text-yellow-600 dark:text-yellow-400">Gold</span>
    {/if}
  {:else if cell.column.id === "reputation"}
    {#if row.original.faction_required > 0}
      <span class="text-purple-600 dark:text-purple-400">
        {row.original.faction_tier_name ?? "Required"}
        <span class="text-muted-foreground font-normal">
          ({formatNumber(row.original.faction_required)})
        </span>
      </span>
    {:else}
      <span class="text-muted-foreground">—</span>
    {/if}
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderItemSoldHeader({
  header,
}: {
  header: Header<NpcItemSold, unknown> | Header<SeasonalItemSold, unknown>;
})}
  {#if header.id === "price"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderDropCell({
  cell,
  row,
}: {
  cell: Cell<NpcDrop, unknown>;
  row: Row<NpcDrop>;
})}
  {#if cell.column.id === "item_name"}
    <ItemLink
      itemId={row.original.item_id}
      itemName={row.original.item_name}
      quality={row.original.quality}
      tooltipHtml={row.original.tooltip_html}
      imageAvailable={row.original.visual_public_path}
      variant="reference"
      fallback={Package}
    />
  {:else if cell.column.id === "rate"}
    <span class="ml-auto">{formatPercent(row.original.rate)}</span>
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderDropHeader({ header }: { header: Header<NpcDrop, unknown> })}
  {#if header.id === "rate"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderSpawnCell({
  cell,
  row,
}: {
  cell: Cell<NpcSpawnLocation, unknown>;
  row: Row<NpcSpawnLocation>;
})}
  {#if cell.column.id === "zone_name"}
    <a
      href="/zones/{row.original.zone_id}"
      class="text-blue-600 dark:text-blue-400 hover:underline"
    >
      {row.original.zone_name}
    </a>{#if row.original.sub_zone_name}<span class="text-muted-foreground">
        &nbsp;({row.original.sub_zone_name})
      </span>{/if}
  {:else if cell.column.id === "respawn"}
    <span class="ml-auto">{formatTime(data.npc.respawn_time)}</span>
  {:else if cell.column.id === "chance"}
    <span class="ml-auto">{formatPercent(data.npc.respawn_probability)}</span>
  {:else if cell.column.id === "active" && data.npc.season}
    <SeasonLabel season={data.npc.season} />
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderSpawnHeader({
  header,
}: {
  header: Header<NpcSpawnLocation, unknown>;
})}
  {#if header.id === "respawn" || header.id === "chance"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

<Seo
  title={`${data.npc.name} - Ancient Kingdoms`}
  description={data.description}
  path={`/npcs/${data.npc.id}`}
/>

<div class="container mx-auto p-8 space-y-6 max-w-5xl">
  <!-- Breadcrumb -->
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "NPCs", href: "/npcs" },
      { label: data.npc.name },
    ]}
  />

  <!-- Header -->
  <div>
    <div class="flex items-center gap-3 flex-wrap">
      <h1 class="text-3xl font-bold">{data.npc.name}</h1>
      {#if data.spawns.length > 0}
        <MapLink entityId={data.npc.id} entityType="npc" />
      {/if}
      {#if data.npc.is_notable}
        <span class="{ICON_BADGE.base} {ICON_BADGE.static}">
          <Sparkles class="{ICON_BADGE.iconSize} text-amber-500" />
          Notable
        </span>
      {/if}
      <RoleBadges roles={data.npc.roles} linked />
      {#if data.npc.season}
        <SeasonLabel season={data.npc.season} variant="badge" />
      {/if}
    </div>

    <div class="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
      <span>{rolledLevelText ?? `Level ${data.npc.level}`}</span>
      <OnKillFactions
        effects={npcKillReputation(data.npc)}
        factionIds={data.factionIds}
      />
    </div>
    {#if data.npc.season}
      <!-- Source: server-scripts/Npc.cs:Start,UpdateServer_IDLE,UpdateServer_DEAD — seasonal NPCs are hidden outside the Winter Festival. -->
      <p class="mt-3 text-sm text-muted-foreground">
        Found in
        {#each data.spawns as spawn, index (spawn.zone_id)}
          {index > 0 ? ", " : ""}<a
            href="/zones/{spawn.zone_id}"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            {spawn.zone_name}
          </a>
        {/each}
        only during {seasonInSentence(data.npc.season)}.
      </p>
    {/if}
  </div>

  <!-- Header Summary Card -->
  <EntityCombatSummary
    titleId="npc-summary-title"
    title="NPC Summary"
    imageSrc={npcImageSrc}
    imageAlt={`${data.npc.name} NPC sprite`}
    imageWidth={data.visualAsset?.width}
    imageHeight={data.visualAsset?.height}
    health={stats.health}
    damage={stats.damage}
    magicDamage={stats.magic_damage}
    defense={stats.defense}
    magicResist={stats.magic_resist}
    poisonResist={stats.poison_resist}
    fireResist={stats.fire_resist}
    coldResist={stats.cold_resist}
    diseaseResist={stats.disease_resist}
  >
    {#snippet metadata()}
      {#if data.npc.race && !data.rolled}
        <div
          class="flex min-w-0 flex-row-reverse items-center gap-3 text-right"
          title="Race"
        >
          <span
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-800 text-slate-100 shadow-sm"
            aria-hidden="true"
          >
            <User class="h-5 w-5" />
          </span>
          <span class="sr-only">Race: </span>
          <span class="min-w-0 text-lg font-semibold break-words">
            {data.npc.race}
          </span>
        </div>
      {/if}
      {#if data.npc.faction}
        <div
          class="flex min-w-0 flex-row-reverse items-center gap-3 text-right"
          title="Faction"
        >
          <span
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-amber-700 text-amber-50 shadow-sm"
            aria-hidden="true"
          >
            <Shield class="h-5 w-5" />
          </span>
          <span class="sr-only">Faction: </span>
          <span class="min-w-0 text-lg font-semibold break-words">
            <FactionLink
              name={data.npc.faction}
              id={data.factionIds[data.npc.faction]}
            />
          </span>
        </div>
      {/if}
    {/snippet}
  </EntityCombatSummary>

  {#if data.rolled}
    <!-- Source: server-scripts/AmbientAdventurer.cs:Initialize — each copy gets a generated name and the look of one appearance template, picked at random. -->
    <section>
      <h2 class="mb-4 flex items-center gap-2 text-xl font-semibold">
        <User class="h-5 w-5 text-slate-500" />
        Name and Look
      </h2>
      <div class="space-y-4 rounded-md border bg-muted/30 p-4">
        <p class="text-sm text-muted-foreground">
          Each {data.npc.name} has a random name and the look of one of these NPCs.
        </p>
        <ul class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {#each data.rolled.looks as look (look.id)}
            <li>
              <a
                href="/npcs/{look.id}"
                class="flex h-full items-center gap-3 rounded-lg border bg-card py-1.5 pl-2 pr-3 hover:bg-muted/50"
              >
                <span class="flex h-10 w-6 shrink-0 justify-center">
                  {#if look.image}
                    <img
                      src={generatedImageAsset(look.image.public_path)}
                      alt=""
                      width={look.image.width}
                      height={look.image.height}
                      class="h-10 w-auto max-w-none [image-rendering:pixelated]"
                      loading="lazy"
                    />
                  {/if}
                </span>
                <span class="flex flex-col leading-tight">
                  <span
                    class="text-sm whitespace-nowrap text-blue-600 dark:text-blue-400"
                  >
                    {look.name}
                  </span>
                  {#if look.race}
                    <span
                      class="text-xs whitespace-nowrap text-muted-foreground"
                    >
                      {look.race}
                    </span>
                  {/if}
                </span>
              </a>
            </li>
          {/each}
        </ul>
      </div>
    </section>
  {/if}

  {#if specialMechanics.length > 0}
    <section>
      <h2 class="mb-4 flex items-center gap-2 text-xl font-semibold">
        <Cog class="h-5 w-5 text-slate-500" />
        Mechanics
      </h2>
      <div class="space-y-4 rounded-md border bg-muted/30 p-4">
        {#each specialMechanics as mechanic (mechanic.title)}
          <div class="space-y-2">
            <p>
              <span class="font-medium">{mechanic.title}: </span>
              <SpecialMechanicText parts={mechanic.summary} />
            </p>
            {#if mechanic.details.length > 0}
              <ul class="ml-4 list-disc space-y-1">
                {#each mechanic.details as detail, index (index)}
                  <li><SpecialMechanicText parts={detail} /></li>
                {/each}
              </ul>
            {/if}
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <!-- Spawns Section (at top, like monsters) -->
  {#if data.spawns.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <MapPin class="h-5 w-5 text-emerald-500" />
        Spawns
      </h2>

      <div class="space-y-4">
        <DataTable
          data={data.spawns}
          columns={spawnColumns}
          renderCell={renderSpawnCell}
          renderHeader={renderSpawnHeader}
          initialSorting={[{ id: "zone_name", desc: false }]}
          urlKey="npc-{data.npc.id}-spawns"
          pageSize={10}
          zebraStripe={true}
          class="bg-muted/30"
        />
      </div>
    </section>
  {/if}

  <!-- Combat Stats Section -->
  {#if hasCombatStats}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Sword class="h-5 w-5 text-red-500" />
        Combat Stats
      </h2>
      <div class="bg-muted/30 rounded-md border p-4">
        {#if data.rolled}
          <div class="mb-4 js-only">
            <div class="flex flex-wrap items-center gap-4">
              <label for="npc-level" class="text-sm text-muted-foreground">
                {data.npc.name} Level
              </label>
              <input
                id="npc-level"
                type="range"
                min={data.rolled.levelMin}
                max={data.rolled.levelMax}
                bind:value={rolledLevel}
                class="flex-1 max-w-xs"
              />
              <span class="text-sm font-medium w-8">{rolledLevel}</span>
            </div>
          </div>
        {/if}
        <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <div>
            <div class="text-sm text-muted-foreground">Level</div>
            <div class="font-medium">{stats.level}</div>
          </div>
          <div>
            <div class="text-sm text-muted-foreground">
              {statName("health")}
            </div>
            <div class="font-medium">{formatNumber(stats.health)}</div>
          </div>
          {#if stats.mana > 0}
            <div>
              <div class="text-sm text-muted-foreground">Mana</div>
              <div class="font-medium">{formatNumber(stats.mana)}</div>
            </div>
          {/if}
          <div>
            <div class="text-sm text-muted-foreground">Attack Power</div>
            <div class="font-medium">{formatNumber(stats.damage)}</div>
          </div>
          {#if stats.magic_damage > 0}
            <div>
              <div class="text-sm text-muted-foreground">Spell Power</div>
              <div class="font-medium">
                {formatNumber(stats.magic_damage)}
              </div>
            </div>
          {/if}
          <div>
            <div class="text-sm text-muted-foreground">Armor Class</div>
            <div class="font-medium">{formatNumber(stats.defense)}</div>
          </div>
          {#if stats.block_chance > 0}
            <div>
              <div class="text-sm text-muted-foreground">Block Chance</div>
              <div class="font-medium">
                {formatPercent(stats.block_chance)}
              </div>
            </div>
          {/if}
          {#if stats.critical_chance > 0}
            <div>
              <div class="text-sm text-muted-foreground">Critical Strike</div>
              <div class="font-medium">
                {formatPercent(stats.critical_chance)}
              </div>
            </div>
          {/if}
          {#if stats.accuracy > 0}
            <div>
              <div class="text-sm text-muted-foreground">
                {statName("accuracy")}
              </div>
              <div class="font-medium">
                {formatPercent(stats.accuracy)}
              </div>
            </div>
          {/if}
        </div>

        {#if resistances.length > 0 || abilities.length > 0}
          <div class="mt-4 pt-4 border-t flex flex-col md:flex-row gap-4">
            {#if resistances.length > 0}
              <div class="md:w-[500px] shrink-0">
                <div class="text-sm text-muted-foreground mb-2">
                  Resistances
                </div>
                <div class="flex flex-wrap gap-2">
                  {#each resistances as resist (resist.name)}
                    <span
                      class="inline-flex items-center rounded-md px-2 py-1 text-sm
                        {resist.value > 0
                        ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                        : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'}"
                    >
                      {resist.name}: {formatNumber(resist.value)}
                    </span>
                  {/each}
                </div>
              </div>
            {/if}
            {#if abilities.length > 0}
              <div class="flex-1">
                <div class="text-sm text-muted-foreground mb-2">Special</div>
                <div class="flex flex-wrap gap-2">
                  {#each abilities as ability (ability.label)}
                    <span
                      class="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-sm text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {ability.label}
                    </span>
                  {/each}
                </div>
              </div>
            {/if}
          </div>
        {/if}

        <!-- Gold Drop (if any) -->
        {#if data.npc.gold_max > 0}
          <div class="mt-4 pt-4 border-t">
            <div class="text-sm text-muted-foreground mb-1">Gold Drop</div>
            <div class="font-medium text-yellow-600 dark:text-yellow-400">
              {formatRange(data.npc.gold_min, data.npc.gold_max)}
              gold
              {#if data.npc.probability_drop_gold < 1}
                <span class="text-muted-foreground font-normal">
                  ({formatPercent(data.npc.probability_drop_gold)} chance)
                </span>
              {/if}
            </div>
          </div>
        {/if}
      </div>
    </section>
  {/if}

  <!-- Roles Section -->
  {#if activeRoles.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <User class="h-5 w-5 text-blue-500" />
        Services
      </h2>
      <div class="bg-muted/30 rounded-md border p-4 space-y-4">
        {#each activeRoles as role (role.key)}
          {@const description = getRoleDescription(role)}
          {@const details = getRoleDetails(role)}
          <div>
            <span class="{ICON_BADGE.base} {ICON_BADGE.static}">
              {#if role.category === "quest"}
                <Scroll
                  class="{ICON_BADGE.iconSize} {categoryColors[role.category]}"
                />
              {:else if role.category === "merchant"}
                <ShoppingBag
                  class="{ICON_BADGE.iconSize} {categoryColors[role.category]}"
                />
              {:else if role.category === "service"}
                <Wrench
                  class="{ICON_BADGE.iconSize} {categoryColors[role.category]}"
                />
              {:else if role.category === "special"}
                <Sparkles
                  class="{ICON_BADGE.iconSize} {categoryColors[role.category]}"
                />
              {:else if role.category === "combat"}
                <Shield
                  class="{ICON_BADGE.iconSize} {categoryColors[role.category]}"
                />
              {:else if role.category === "renewal"}
                <RefreshCw
                  class="{ICON_BADGE.iconSize} {categoryColors[role.category]}"
                />
              {:else if role.category === "travel"}
                <Compass
                  class="{ICON_BADGE.iconSize} {categoryColors[role.category]}"
                />
              {/if}
              {role.label}
            </span>
            <!-- eslint-disable-next-line svelte/no-at-html-tags -- trusted static content -->
            <p class="mt-1">{@html description}</p>
            {#if details && details.length > 0}
              <ul class="mt-1 space-y-0.5">
                {#each details as detail, i (i)}
                  <li class="text-sm text-muted-foreground">
                    <!-- eslint-disable-next-line svelte/no-at-html-tags -- trusted static content -->
                    {@html detail}
                  </li>
                {/each}
              </ul>
            {/if}
            {#if ROLE_RULES[role.key]}
              {@const rules = ROLE_RULES[role.key]!}
              <a
                href={rules.href}
                class="mt-1 inline-block text-sm text-blue-600 hover:underline dark:text-blue-400"
              >
                {rules.label}
              </a>
            {/if}
            {#if role.key === "is_renewal_sage" && data.worldBosses.length > 0}
              <div class="mt-3 rounded-md border bg-background/50 p-3">
                <div class="text-sm font-medium mb-2">World Bosses</div>
                <div class="space-y-1">
                  {#each data.worldBosses as boss (boss.id)}
                    <div
                      class="flex items-center justify-between gap-2 text-sm"
                    >
                      <div class="flex min-w-0 flex-wrap items-center gap-x-1">
                        <EntityLink
                          href="/monsters/{boss.id}"
                          name={boss.name}
                          domain="monster"
                          entityId={boss.id}
                          imageKind="primary"
                          imageAvailable={data.bossImagePaths[boss.id]}
                          variant="reference"
                          fallback={Skull}
                          size={28}
                        />
                        {#if boss.zone_name}
                          <span class="text-muted-foreground">
                            (<a
                              href="/zones/{boss.zone_id}"
                              class="hover:underline"
                            >
                              {boss.zone_name}
                            </a>)
                          </span>
                        {/if}
                      </div>
                      <span class="text-muted-foreground shrink-0">
                        Lv {boss.level}
                      </span>
                    </div>
                  {/each}
                </div>
              </div>
            {/if}
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <!-- Item Drops Section -->
  {#if data.drops.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Gem class="h-5 w-5 text-amber-500" />
        Item Drops ({formatNumber(data.drops.length)})
      </h2>
      <DataTable
        data={data.drops}
        columns={dropColumns}
        renderCell={renderDropCell}
        renderHeader={renderDropHeader}
        initialSorting={[{ id: "rate", desc: true }]}
        urlKey="npc-{data.npc.id}-drops"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- Quests Section -->
  {#if questsOfferedRows.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Scroll class="h-5 w-5 text-orange-500" />
        Quests ({formatNumber(
          data.questsOffered.length + data.redactedQuests.offer,
        )})
      </h2>
      <DataTable
        data={questsOfferedRows}
        columns={questColumns}
        renderCell={renderQuestCell}
        renderHeader={renderQuestHeader}
        initialSorting={[
          { id: "level_recommended", desc: false },
          { id: "name", desc: false },
        ]}
        urlKey="npc-{data.npc.id}-quests"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}
  {#if questsCompletedRows.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Scroll class="h-5 w-5 text-orange-500" />
        Quests Completed Here ({formatNumber(
          data.questsCompletedHere.length + data.redactedQuests.complete,
        )})
      </h2>
      <DataTable
        data={questsCompletedRows}
        columns={questColumns}
        renderCell={renderQuestCell}
        renderHeader={renderQuestHeader}
        initialSorting={[{ id: "level_recommended", desc: false }]}
        urlKey="npc-{data.npc.id}-completed-quests"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- Items for Sale Section -->
  {#if data.itemsSold.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <ShoppingBag class="h-5 w-5 text-green-500" />
        Items for Sale ({formatNumber(data.itemsSold.length)})
      </h2>
      <DataTable
        data={data.itemsSold}
        columns={itemsSoldColumns}
        renderCell={renderItemSoldCell}
        renderHeader={renderItemSoldHeader}
        initialSorting={[{ id: "item_name", desc: false }]}
        urlKey="npc-{data.npc.id}-items"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- Seasonal stock follows the year-round stock because it is on sale only during events. -->
  {#if seasonalRows.length > 0}
    <section>
      <div class="mb-4 flex items-center gap-2">
        <h2 class="flex items-center gap-2 text-xl font-semibold">
          <ShoppingBag class="h-5 w-5 text-green-500" />
          Seasonal Stock ({formatNumber(seasonalRows.length)})
        </h2>
        <a
          href={SEASONAL_EVENTS_HREF}
          class="ml-auto inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          <CircleHelp class="h-4 w-4" />
          How Seasonal Events Work
        </a>
      </div>
      <DataTable
        data={seasonalRows}
        columns={seasonalColumns}
        renderCell={renderItemSoldCell}
        renderHeader={renderItemSoldHeader}
        initialSorting={[]}
        urlKey="npc-{data.npc.id}-seasonal"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- Dialogue Section -->
  {#if hasMessages}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <MessageCircle class="h-5 w-5 text-cyan-500" />
        Dialogue
      </h2>
      <div class="bg-muted/30 rounded-md border p-4 space-y-4">
        {#if data.npc.welcome_messages.length > 0}
          <div>
            <div class="text-sm text-muted-foreground mb-2">
              Welcome Messages
            </div>
            <div class="space-y-1">
              {#each data.npc.welcome_messages as message, i (i)}
                <div class="italic text-muted-foreground">"{message}"</div>
              {/each}
            </div>
          </div>
        {/if}
        {#if data.npc.shout_messages.length > 0}
          <div>
            <div class="text-sm text-muted-foreground mb-2">Shout Messages</div>
            <div class="space-y-1">
              {#each data.npc.shout_messages as message, i (i)}
                <div class="italic text-muted-foreground">"{message}"</div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    </section>
  {/if}
</div>
