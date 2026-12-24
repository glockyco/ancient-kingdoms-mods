<script lang="ts">
  import PageSections from "#lib/components/PageSections.svelte";
  import RelationTable from "#lib/components/RelationTable.svelte";
  import { dropChance, lootRelation } from "#lib/components/drop-relations.ts";
  import SteppedSelect from "#lib/components/SteppedSelect.svelte";
  import {
    compareRecommendedLevels,
    formatRecommendedLevel,
  } from "#lib/utils/quests.ts";
  import { statName } from "#lib/stats.ts";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import {
    DataTable,
    type ColumnDef,
    type Cell,
    type Row,
    type Header,
  } from "#lib/components/ui/data-table/index.ts";
  import {
    effectiveBlockChance,
    statAtLevel,
  } from "#lib/utils/monster-stats.ts";
  import { honorPointsAtLevel } from "#lib/calculation/virtues.ts";
  import { virtueHref } from "#lib/virtues/display.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import EntityCombatSummary from "#lib/components/EntityCombatSummary.svelte";
  import { distinctSubzoneName } from "#lib/utils/format.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import RedactedEntry from "#lib/components/RedactedEntry.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import AchievementReward from "#lib/components/AchievementReward.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import QuestTypeBadge from "#lib/components/QuestTypeBadge.svelte";
  import OnKillFactions from "#lib/components/OnKillFactions.svelte";
  import QuestFlagBadges from "#lib/components/QuestFlagBadges.svelte";
  import SpecialMechanicText from "#lib/components/SpecialMechanicText.svelte";
  import type {
    MonsterDrop,
    MonsterSkill,
    MonsterSpawnZone,
    MonsterQuest,
  } from "#lib/types/monsters.ts";
  import type { LinearValue } from "#lib/types/skills.ts";
  import {
    formatPercent as formatFraction,
    formatDuration,
    formatNumber,
    formatSkillType,
    formatSpawnTimeWindow,
    spawnWindowRealMinutes,
    formatRange,
  } from "#lib/utils/format.ts";
  import { formatSkillEffect } from "#lib/utils/formatSkillEffect.ts";
  import { getMonsterSpecialMechanics } from "#lib/special-mechanics.ts";
  import { monsterKillReputation } from "#lib/utils/killReputation.ts";
  import Sword from "@lucide/svelte/icons/sword";
  import Gem from "@lucide/svelte/icons/gem";
  import DoorOpen from "@lucide/svelte/icons/door-open";
  import CircleHelp from "@lucide/svelte/icons/circle-help";
  import MapPin from "@lucide/svelte/icons/map-pin";
  import Megaphone from "@lucide/svelte/icons/megaphone";
  import { huntPlayers } from "#lib/data/regional-events.ts";
  import SeasonLabel from "#lib/components/SeasonLabel.svelte";
  import { seasonInSentence } from "#lib/data/seasonal-events.ts";
  import Scroll from "@lucide/svelte/icons/scroll";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import Star from "@lucide/svelte/icons/star";
  import Zap from "@lucide/svelte/icons/zap";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import Cog from "@lucide/svelte/icons/cog";
  import Dna from "@lucide/svelte/icons/dna";
  import Package from "@lucide/svelte/icons/package";

  let { data } = $props();

  const respawnTime = $derived(data.monster.respawn_time);
  const specialMechanics = $derived(
    getMonsterSpecialMechanics(data.monster.id),
  );

  // Check which spawn columns to show
  const showRespawnColumn = $derived(
    data.monster.does_respawn && respawnTime > 0,
  );
  const showChanceColumn = $derived(data.monster.respawn_probability < 1);
  const showActiveColumn = $derived(
    data.monster.season !== null ||
      data.monster.spawn_time_start !== 0 ||
      data.monster.spawn_time_end !== 0,
  );
  const spawnWindow = $derived(
    formatSpawnTimeWindow(
      data.monster.spawn_time_start,
      data.monster.spawn_time_end,
    ),
  );
  const hasSpawnsOnDeath = $derived(
    data.monster.placeholder_monster_id !== null,
  );

  // Check if any spawn info exists
  const hasAnySpawns = $derived(
    data.spawns.regular.length > 0 ||
      data.spawns.summon.length > 0 ||
      data.spawns.altar.length > 0 ||
      data.spawns.placeholder !== null ||
      data.summons.length > 0 ||
      hasSpawnsOnDeath,
  );

  // Combine regular and summon spawns for the table
  const allSpawnZones = $derived([
    ...data.spawns.regular,
    ...data.spawns.summon.map((s) => ({
      zone_id: s.zone_id,
      zone_name: s.zone_name,
      level_min: data.monster.level,
      level_max: data.monster.level,
      spawn_count: 1,
      spawn_type: "summon" as const,
      sub_zone_name: s.sub_zone_name,
    })),
  ]);

  const monsterImageSrc = $derived(
    data.visualAsset ? generatedImageAsset(data.visualAsset.public_path) : null,
  );

  const bestiaryTypeName = $derived(
    data.monster.type_name && data.monster.type_name !== "Unknown"
      ? data.monster.type_name
      : null,
  );

  const bestiaryClassName = $derived(
    data.monster.class_name && data.monster.class_name !== "Unknown"
      ? data.monster.class_name
      : null,
  );

  let selectedSpawnCombatStatIndex = $state(0);
  const selectedSpawnCombatStats = $derived(
    data.spawnCombatStats[selectedSpawnCombatStatIndex] ??
      data.spawnCombatStats[0] ??
      null,
  );

  // Does this monster have level variance from world spawns?
  const hasLevelVariance = $derived(
    data.monster.level_min !== data.monster.level_max,
  );

  // Monster level slider (for monsters with level variance)
  // Capture initial value only - user controls the slider after mount
  let monsterLevelInput = $state((() => data.monster.level_min)());

  // Clamp input to valid range
  const displayLevel = $derived(
    Math.min(
      data.monster.level_max,
      Math.max(data.monster.level_min, monsterLevelInput),
    ),
  );

  function resistanceBadgeClass(value: number): string {
    if (value > 0) {
      return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
    }

    if (value < 0) {
      return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
    }

    return "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200";
  }

  function formatZoneList(zoneNames: string[]): string {
    return zoneNames.join(", ");
  }

  function selectSpawnCombatStats(index: number): void {
    selectedSpawnCombatStatIndex = Math.min(
      data.spawnCombatStats.length - 1,
      Math.max(0, index),
    );
  }

  const combatDisplayLevel = $derived(
    selectedSpawnCombatStats?.level ?? displayLevel,
  );
  const displayHealth = $derived(
    selectedSpawnCombatStats?.health ??
      statAtLevel(
        data.monster.health_base,
        data.monster.health_per_level,
        combatDisplayLevel,
      ),
  );
  const displayDamage = $derived(
    selectedSpawnCombatStats?.damage ??
      statAtLevel(
        data.monster.damage_base,
        data.monster.damage_per_level,
        combatDisplayLevel,
      ),
  );
  const displayMagicDamage = $derived(
    selectedSpawnCombatStats?.magic_damage ??
      statAtLevel(
        data.monster.magic_damage_base,
        data.monster.magic_damage_per_level,
        combatDisplayLevel,
      ),
  );
  const displayDefense = $derived(
    selectedSpawnCombatStats?.defense ??
      statAtLevel(
        data.monster.defense_base,
        data.monster.defense_per_level,
        combatDisplayLevel,
      ),
  );
  const displayMagicResist = $derived(
    selectedSpawnCombatStats?.magic_resist ??
      statAtLevel(
        data.monster.magic_resist_base,
        data.monster.magic_resist_per_level,
        combatDisplayLevel,
      ),
  );
  const displayPoisonResist = $derived(
    selectedSpawnCombatStats?.poison_resist ??
      statAtLevel(
        data.monster.poison_resist_base,
        data.monster.poison_resist_per_level,
        combatDisplayLevel,
      ),
  );
  const displayFireResist = $derived(
    selectedSpawnCombatStats?.fire_resist ??
      statAtLevel(
        data.monster.fire_resist_base,
        data.monster.fire_resist_per_level,
        combatDisplayLevel,
      ),
  );
  const displayColdResist = $derived(
    selectedSpawnCombatStats?.cold_resist ??
      statAtLevel(
        data.monster.cold_resist_base,
        data.monster.cold_resist_per_level,
        combatDisplayLevel,
      ),
  );
  const displayDiseaseResist = $derived(
    selectedSpawnCombatStats?.disease_resist ??
      statAtLevel(
        data.monster.disease_resist_base,
        data.monster.disease_resist_per_level,
        combatDisplayLevel,
      ),
  );
  // Defense contributes to block chance, so a spawn variant with more defense blocks more
  // often even though its curve is unchanged. Reading the curve alone understates the
  // level 55 dummy by more than half.
  const displayBlockChance = $derived(
    effectiveBlockChance({
      base: data.monster.block_chance_base,
      perLevel: data.monster.block_chance_per_level,
      level: combatDisplayLevel,
      defense: displayDefense,
    }),
  );

  const displayCriticalChance = $derived(
    data.monster.critical_chance_base +
      data.monster.critical_chance_per_level * (combatDisplayLevel - 1),
  );
  const displayAccuracy = $derived(
    data.monster.accuracy_base +
      data.monster.accuracy_per_level * (combatDisplayLevel - 1),
  );

  type DisplayMonsterSkill = MonsterSkill & { effect: string };

  // Materialize the effect text from the active spawn variant. TanStack caches
  // accessor results, so reading reactive stats inside an accessor leaves stale
  // cells when the variant changes.
  const displayedSkills: DisplayMonsterSkill[] = $derived(
    data.skills.map((skill) => ({
      ...skill,
      effect: formatSkillEffect(skill.effect_input, {
        monster: {
          damage: displayDamage,
          magicDamage: displayMagicDamage,
        },
      }),
    })),
  );

  // Skill columns for the abilities table
  const skillColumns: ColumnDef<DisplayMonsterSkill>[] = [
    {
      accessorKey: "name",
      header: "Skill",
      minSize: 244,
      meta: { wrap: true },
      enableSorting: false,
    },
    {
      accessorKey: "skill_type",
      meta: { wrap: true },
      header: "Type",
      enableSorting: false,
    },
    {
      accessorKey: "effect",
      minSize: 224,
      meta: { wrap: true },
      header: "Effect",
      enableSorting: false,
    },
    {
      id: "cooldown",
      header: "Cooldown",
      accessorFn: (row) => {
        if (!row.cooldown) return 0;
        try {
          const parsed = JSON.parse(row.cooldown) as LinearValue;
          return parsed.base_value;
        } catch {
          return 0;
        }
      },
      enableSorting: false,
    },
    {
      id: "cast_time",
      header: "Cast Time",
      accessorFn: (row) => {
        if (!row.cast_time) return 0;
        try {
          const parsed = JSON.parse(row.cast_time) as LinearValue;
          return parsed.base_value;
        } catch {
          return 0;
        }
      },
      enableSorting: false,
    },
  ];

  // Special combat abilities
  const abilities = $derived(
    [
      {
        flag: data.monster.see_invisibility,
        label: "Sees Invisibility",
      },

      {
        flag: data.monster.is_immune_debuffs,
        label: "Debuff Immunity (Some Skills Bypass)",
      },
      // Source: server-scripts/Combat.cs:DealDamageAt — fear never lands on a boss or on a target whose Combat.fearImmune is set.
      {
        flag: data.monster.is_boss || data.monster.fear_immune,
        label: "Immune to Fear",
      },
      { flag: data.monster.yell_friends, label: "Calls for Help" },
      { flag: data.monster.flee_on_low_hp, label: "Flees on Low HP" },
      { flag: data.monster.has_aura, label: "Has Aura" },
      { flag: data.monster.no_aggro_monster, label: "Non-Aggressive" },
    ].filter((a) => a.flag),
  );

  // Combat resistances always render so zero values remain visible.
  const resistances = $derived([
    { name: "Magic", value: displayMagicResist },
    { name: "Poison", value: displayPoisonResist },
    { name: "Fire", value: displayFireResist },
    { name: "Cold", value: displayColdResist },
    { name: "Disease", value: displayDiseaseResist },
  ]);

  const loot = $derived(
    lootRelation(
      data.drops,
      data.monster.is_boss || data.monster.is_elite,
      data.fatecharms.length > 0,
    ),
  );

  // Check if we should show the level column (when there's level variance)
  const showLevelColumn = $derived(
    data.monster.level_min !== data.monster.level_max,
  );

  // Spawn location columns (dynamic based on monster properties)
  const spawnColumns = $derived.by(() => {
    const cols: ColumnDef<MonsterSpawnZone>[] = [
      {
        accessorKey: "zone_name",
        meta: { wrap: true },
        header: "Zone",
        minSize: 180,
      },
    ];

    if (showLevelColumn) {
      cols.push(
        {
          accessorKey: "level_min",
          header: "Min. Level",
          size: 120,
        },
        {
          accessorKey: "level_max",
          header: "Max. Level",
          size: 120,
        },
      );
    }

    if (showRespawnColumn) {
      cols.push({
        id: "respawn",
        header: "Respawn",
        size: 120,
      });
    }

    if (showChanceColumn) {
      cols.push({
        id: "chance",
        header: "Chance",
        size: 120,
      });
    }

    if (showActiveColumn) {
      cols.push({
        id: "active",
        header: "Active",
        size: 150,
      });
    }

    cols.push({
      accessorKey: "spawn_count",
      header: "Spawns",
      size: 120,
    });

    return cols;
  });

  // Check if any quests have flags (for conditional column)
  const hasQuestFlags = $derived(
    data.quests.some(
      (q) =>
        q.is_main_quest ||
        q.is_epic_quest ||
        q.is_adventurer_quest ||
        q.is_repeatable,
    ),
  );

  // Quest columns: Type > Flags > Name > Level > Objective
  const questColumns = $derived.by(() => {
    const cols: ColumnDef<MonsterQuest>[] = [
      {
        accessorKey: "name",
        header: "Name",
        minSize: 200,
        meta: { wrap: true },
      },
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

    cols.push(
      {
        accessorKey: "level_recommended",
        sortFn: (a, b) => compareRecommendedLevels(a.original, b.original),
        header: "Level",
        size: 100,
      },
      {
        id: "objective",
        header: "Objective",
        minSize: 220,
        accessorFn: (row) => row.amount,
      },
    );

    return cols;
  });
  const hasGold = $derived(
    data.monster.gold_min !== null &&
      data.monster.gold_max !== null &&
      data.monster.gold_max > 0,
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
</script>

{#snippet renderDropCell({
  cell,
  row,
}: {
  cell: Cell<MonsterDrop, unknown>;
  row: Row<MonsterDrop>;
})}
  {#if cell.column.id === "is_bestiary"}
    {#if row.original.is_bestiary}
      <BookOpen class="h-4 w-4 text-amber-500" />
    {/if}
  {:else if cell.column.id === "item_name"}
    {#if row.original.redacted}
      <RedactedEntry kind="item" />
    {:else}
      <ItemLink
        itemId={row.original.item_id}
        itemName={row.original.item_name}
        quality={row.original.quality}
        tooltipHtml={row.original.tooltip_html}
        imageAvailable={row.original.visual_public_path}
        fallback={Package}
        variant="reference"
        imageKind="icon"
      />
    {/if}
  {:else if cell.column.id === "note"}
    <span class="text-muted-foreground">{row.original.note ?? ""}</span>
  {:else if cell.column.id === "rate"}
    {@const chance = dropChance(row.original)}
    <span class="ml-auto">
      {#if chance === null}
        -
      {:else}
        {formatPercent(chance)}
      {/if}
    </span>
  {:else if cell.column.id === "per_kill_chance_with_fatecharm"}
    <span class="ml-auto">
      {#if row.original.per_kill_chance_with_fatecharm !== undefined}
        {formatPercent(row.original.per_kill_chance_with_fatecharm)}
      {:else}
        -
      {/if}
    </span>
  {:else if cell.column.id === "quality"}
    <!-- Hidden column used for sorting -->
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderSpawnCell({
  cell,
  row,
}: {
  cell: Cell<MonsterSpawnZone, unknown>;
  row: Row<MonsterSpawnZone>;
})}
  {#if cell.column.id === "zone_name"}
    <a href="/zones/{row.original.zone_id}" class="reference-link">
      {row.original.zone_name}
    </a>
    {#if distinctSubzoneName(row.original.zone_name, row.original.sub_zone_name)}<span
        class="inline-block text-muted-foreground"
      >
        ({row.original.sub_zone_name})
      </span>{/if}
  {:else if cell.column.id === "level_min"}
    <span class="ml-auto">{row.original.level_min}</span>
  {:else if cell.column.id === "level_max"}
    <span class="ml-auto">{row.original.level_max}</span>
  {:else if cell.column.id === "respawn"}
    <span class="ml-auto">{formatDuration(respawnTime)}</span>
  {:else if cell.column.id === "chance"}
    <span class="ml-auto">
      {formatPercent(data.monster.respawn_probability)}
    </span>
  {:else if cell.column.id === "active"}
    <div class="ml-auto flex flex-col items-end gap-1 text-sm">
      {#if data.monster.season}
        <SeasonLabel season={data.monster.season} />
      {/if}
      {#if spawnWindow}
        <span>{spawnWindow}</span>
      {/if}
    </div>
  {:else if cell.column.id === "spawn_count"}
    <span class="ml-auto">{formatNumber(row.original.spawn_count)}</span>
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderSpawnHeader({
  header,
}: {
  header: Header<MonsterSpawnZone, unknown>;
})}
  {#if header.id === "level_min" || header.id === "level_max" || header.id === "respawn" || header.id === "chance" || header.id === "active" || header.id === "spawn_count"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderQuestCell({
  cell,
  row,
}: {
  cell: Cell<MonsterQuest, unknown>;
  row: Row<MonsterQuest>;
})}
  {#if cell.column.id === "type"}
    <QuestTypeBadge type={row.original.display_type} />
  {:else if cell.column.id === "flags"}
    <QuestFlagBadges quest={row.original} />
  {:else if cell.column.id === "name"}
    <a
      href="/quests/{row.original.id}"
      class="reference-link whitespace-nowrap"
    >
      {row.original.name}
    </a>
  {:else if cell.column.id === "level_recommended"}
    <span class="ml-auto">
      {formatRecommendedLevel(
        row.original.level_recommended,
        row.original.veteran_level_recommended,
      )}
    </span>
  {:else if cell.column.id === "objective"}
    {#if row.original.display_type === "Kill"}
      <span>
        Kill{#if row.original.amount > 0}&nbsp;×{formatNumber(
            row.original.amount,
          )}{/if}
      </span>
    {:else if row.original.item_id && row.original.item_name}
      {@const link = data.itemLinks[row.original.item_id]}
      <div class="flex items-center gap-1">
        <ItemLink
          itemId={row.original.item_id}
          itemName={row.original.item_name}
          quality={link.quality}
          tooltipHtml={link.tooltipHtml}
          imageAvailable={link.imagePath}
          variant="reference"
          fallback={Package}
        />
        {#if row.original.amount > 0}
          <span class="text-muted-foreground">
            ×{formatNumber(row.original.amount)}
          </span>
        {/if}
      </div>
    {:else if row.original.amount > 0}
      <span>×{formatNumber(row.original.amount)}</span>
    {/if}
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderQuestHeader({
  header,
}: {
  header: Header<MonsterQuest, unknown>;
})}
  {#if header.id === "level_recommended"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

{#snippet renderSkillCell({
  cell,
  row,
}: {
  cell: Cell<DisplayMonsterSkill, unknown>;
  row: Row<DisplayMonsterSkill>;
})}
  {#if cell.column.id === "name"}
    <div class="flex flex-wrap items-center gap-x-1">
      <EntityLink
        href="/skills/{row.original.id}"
        name={row.original.name}
        domain="skill"
        entityId={row.original.id}
        imageKind="icon"
        imageAvailable={row.original.visual_public_path}
        fallback={Sparkles}
        variant="reference"
        size={28}
        class="max-w-full"
        nameClass="whitespace-normal"
      />
      {#if row.original.skill_index === 0}
        <span class="text-sm text-muted-foreground">(Default)</span>
      {/if}
    </div>
  {:else if cell.column.id === "skill_type"}
    <span class="text-muted-foreground">
      {row.original.skill_type === "summon_monsters" &&
      row.original.summon_count_per_cast === 0
        ? "Summons target to this monster"
        : formatSkillType(row.original.skill_type)}
    </span>
  {:else if cell.column.id === "effect"}
    <span class="text-sm">{cell.getValue()}</span>
  {:else if cell.column.id === "cooldown"}
    {@const val = cell.getValue() as number}
    <span class="ml-auto">
      {val > 0 ? `${formatNumber(val, { decimals: 20 })}s` : ""}
    </span>
  {:else if cell.column.id === "cast_time"}
    {@const val = cell.getValue() as number}
    <span class="ml-auto">
      {val > 0 ? `${formatNumber(val, { decimals: 20 })}s` : ""}
    </span>
  {:else}
    {cell.getValue()}
  {/if}
{/snippet}

{#snippet renderSkillHeader({
  header,
}: {
  header: Header<DisplayMonsterSkill, unknown>;
})}
  {#if header.id === "cooldown" || header.id === "cast_time"}
    <span class="ml-auto">{header.column.columnDef.header}</span>
  {:else}
    {header.column.columnDef.header}
  {/if}
{/snippet}

<Seo
  title={data.title}
  description={data.description}
  path={`/monsters/${data.monster.id}`}
/>

<div class="container mx-auto p-8 space-y-6 max-w-5xl">
  <!-- Breadcrumb -->
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Monsters", href: "/monsters" },
      { label: data.monster.name },
    ]}
  />

  <!-- Header -->
  <div>
    <div class="flex items-center gap-3 flex-wrap">
      <h1 class="text-3xl font-bold">{data.monster.name}</h1>
      {#if data.hasMap}<MapLink
          entityId={data.monster.id}
          entityType="monster"
        />
      {:else if allSpawnZones.length}
        {@const first = allSpawnZones[0]}
        {#if allSpawnZones.every((z) => z.zone_id === first.zone_id)}
          <a class="reference-link" href="/zones/{first.zone_id}">
            View {first.zone_name}
          </a>
        {:else}<a class="reference-link" href="#spawns">
            View spawn zones
          </a>{/if}
        <span class="text-sm text-muted-foreground">
          Exact location unavailable
        </span>
      {/if}
      {#if data.monster.is_fabled}
        <span
          class="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-sm font-medium text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
        >
          <Star class="mr-1 h-3 w-3" />
          Fabled
        </span>
      {/if}
      {#if data.monster.is_world_boss}
        <span
          class="inline-flex items-center rounded-full bg-cyan-100 px-2.5 py-0.5 text-sm font-medium text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200"
        >
          World Boss
        </span>
      {:else if data.monster.is_boss}
        <span
          class="inline-flex items-center rounded-full bg-cyan-100 px-2.5 py-0.5 text-sm font-medium text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200"
        >
          Boss
        </span>
      {/if}
      {#if data.monster.is_elite}
        <span
          class="inline-flex items-center rounded-full bg-purple-100 px-2.5 py-0.5 text-sm font-medium text-purple-800 dark:bg-purple-900 dark:text-purple-200"
        >
          Elite
        </span>
      {/if}
      {#if data.monster.is_hunt}
        <span
          class="inline-flex items-center rounded-full bg-orange-100 px-2.5 py-0.5 text-sm font-medium text-orange-800 dark:bg-orange-900 dark:text-orange-200"
        >
          Hunt
        </span>
      {/if}
      {#if data.monster.season}
        <SeasonLabel season={data.monster.season} variant="badge" />
      {/if}
    </div>

    <div class="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
      <span>
        Level {data.monster.level_min === data.monster.level_max
          ? data.monster.level_min
          : formatRange(data.monster.level_min, data.monster.level_max)}
      </span>
      {#if data.monster.base_exp > 0}
        <span>
          Base XP: <MechanicsLink section="experience">
            {formatNumber(data.monster.base_exp)}
          </MechanicsLink>
        </span>
      {/if}
      <OnKillFactions
        effects={monsterKillReputation(data.monster)}
        factionIds={data.factionIds}
      />
    </div>
    {#if data.monster.season}
      <!-- Source: server-scripts/Monster.cs:UpdateServer_DEAD,EventTimeDespawn,IsHourBetween — a seasonal monster appears only during its season and within its spawn window. -->
      <p class="mt-2 text-sm text-muted-foreground">
        Appears only during {seasonInSentence(
          data.monster.season,
        )}{#if spawnWindow}, from {spawnWindow} game time, for {spawnWindowRealMinutes(
            data.monster.spawn_time_start,
            data.monster.spawn_time_end,
          )} real minutes in every hour{/if}.
      </p>
    {/if}
  </div>

  <!-- Header Summary Card -->
  <EntityCombatSummary
    titleId="monster-summary-title"
    title="Monster Summary"
    imageSrc={monsterImageSrc}
    imageAlt={`${data.monster.name} monster sprite`}
    imageWidth={data.visualAsset?.width}
    imageHeight={data.visualAsset?.height}
    health={displayHealth}
    damage={displayDamage}
    magicDamage={displayMagicDamage}
    defense={displayDefense}
    magicResist={displayMagicResist}
    poisonResist={displayPoisonResist}
    fireResist={displayFireResist}
    coldResist={displayColdResist}
    diseaseResist={displayDiseaseResist}
  >
    {#snippet metadata()}
      {#if bestiaryTypeName}
        <div
          class="flex min-w-0 flex-row-reverse items-center gap-3 text-right"
          title="Monster Type"
        >
          <span
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-800 text-slate-100 shadow-sm"
            aria-hidden="true"
          >
            <Dna class="h-5 w-5" />
          </span>
          <span class="sr-only">Monster Type: </span>
          <span class="min-w-0 text-lg font-semibold break-words">
            {bestiaryTypeName}
          </span>
        </div>
      {/if}
      {#if bestiaryClassName}
        <div
          class="flex min-w-0 flex-row-reverse items-center gap-3 text-right"
          title="Class"
        >
          <span
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-amber-700 text-amber-50 shadow-sm"
            aria-hidden="true"
          >
            <Star class="h-5 w-5" />
          </span>
          <span class="sr-only">Class: </span>
          <span class="min-w-0 text-lg font-semibold break-words">
            {bestiaryClassName}
          </span>
        </div>
      {/if}
    {/snippet}
  </EntityCombatSummary>

  <PageSections
    compact
    sections={[
      ...(hasAnySpawns ? [{ id: "spawns", label: "Spawns" }] : []),
      ...(specialMechanics.length
        ? [{ id: "mechanics", label: "Mechanics" }]
        : []),
      { id: "combat", label: "Combat stats" },
      ...(data.skills.length ? [{ id: "abilities", label: "Abilities" }] : []),
      ...(hasGold || data.drops.length || data.achievements.length
        ? [{ id: "monster-loot", label: "Loot" }]
        : []),
      ...(data.quests.length ? [{ id: "quests", label: "Quests" }] : []),
    ]}
  />
  <!-- Spawns Section -->
  {#if hasAnySpawns}
    <section id="spawns">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 class="flex items-center gap-2 text-xl font-semibold">
          <MapPin class="h-5 w-5 text-emerald-500" />
          Spawns
        </h2>
        <a
          href="/mechanics/monster-spawns"
          class="ml-auto inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          <CircleHelp class="h-4 w-4" />
          How Spawning Works
        </a>
      </div>

      <div class="space-y-4">
        <!-- World Spawns (regular + summon zones combined) -->
        {#if allSpawnZones.length > 0}
          <DataTable
            data={allSpawnZones}
            reflow
            columns={spawnColumns}
            renderCell={renderSpawnCell}
            renderHeader={renderSpawnHeader}
            initialSorting={[{ id: "spawn_count", desc: true }]}
            urlKey="monster-{data.monster.id}-spawns"
            pageSize={10}
            zebraStripe={true}
            class="bg-muted/30"
          />
        {/if}

        <!-- Altar Events -->
        {#if data.spawns.altar.length > 0}
          <div class="space-y-2">
            {#each data.spawns.altar as altar (altar.altar_id)}
              <div class="bg-muted/30 rounded-md border p-3">
                <div>
                  <span class="font-medium">{altar.altar_name}</span>
                  <span class="text-muted-foreground"> in </span>
                  <a href="/zones/{altar.zone_id}" class="reference-link">
                    {altar.zone_name}
                  </a>
                </div>
                {#if altar.waves.length > 0}
                  <div class="text-sm text-muted-foreground mt-1">
                    {altar.waves.length === 1 ? "Wave" : "Waves"}: {altar.waves
                      .map((w) => w + 1)
                      .join(", ")}
                  </div>
                {/if}
                {#if altar.activation_item_id && altar.activation_item_name}
                  {@const link = data.itemLinks[altar.activation_item_id]}
                  <div class="mt-1 flex items-center gap-1 text-sm">
                    <span class="text-muted-foreground">Requires: </span>
                    <ItemLink
                      itemId={altar.activation_item_id}
                      itemName={altar.activation_item_name}
                      quality={link.quality}
                      tooltipHtml={link.tooltipHtml}
                      imageAvailable={link.imagePath}
                      variant="reference"
                      fallback={Package}
                    />
                  </div>
                {/if}
              </div>
            {/each}
          </div>
        {/if}

        <!-- Blocked Spawning (what blocks this monster from respawning) -->
        {#if data.spawns.summon.length > 0}
          <div class="space-y-2">
            {#each data.spawns.summon as summon (summon.zone_id)}
              <div class="bg-muted/30 rounded-md border p-3">
                <!-- Source: server-scripts/SummonMonster.cs:Update; one living guard holds the monster back, as observed in openspec/changes/archive/2026-11-02-add-pocket-compendium/observations.md. Every guard name in the data takes a plural "s". -->
                <span>
                  This monster spawns only while {summon.kill_count > 1
                    ? `all ${formatNumber(summon.kill_count)} `
                    : ""}
                </span>
                <a
                  href="/monsters/{summon.kill_monster_id}"
                  class="reference-link"
                >
                  {summon.kill_monster_name}{summon.kill_count > 1 ? "s" : ""}
                </a>
                <span> guarding it in </span>
                <a href="/zones/{summon.zone_id}" class="reference-link">
                  {summon.zone_name}
                </a>
                {#if distinctSubzoneName(summon.zone_name, summon.sub_zone_name)}<span
                    class="text-muted-foreground"
                  >
                    &nbsp;({summon.sub_zone_name})
                  </span>{/if}<span>
                  {summon.kill_count > 1
                    ? " are dead at the same time."
                    : " is dead."}
                </span>
              </div>
            {/each}
          </div>
        {/if}

        <!-- Blocks Spawning (what this monster being alive blocks) -->
        {#if data.summons.length > 0}
          <div class="space-y-2">
            {#each data.summons as summon (summon.summoned_monster_id + summon.zone_id)}
              <div class="bg-muted/30 rounded-md border p-3">
                <a
                  href="/{summon.summoned_entity_type === 'Npc'
                    ? 'npcs'
                    : 'monsters'}/{summon.summoned_monster_id}"
                  class="reference-link"
                >
                  {summon.summoned_monster_name}
                </a>
                <span>
                  spawns only while {summon.kill_count > 1
                    ? `all ${formatNumber(summon.kill_count)} ${data.monster.name}s guarding it in`
                    : `${data.monster.name} guarding it in`}
                </span>
                <a href="/zones/{summon.zone_id}" class="reference-link">
                  {summon.zone_name}
                </a>
                {#if distinctSubzoneName(summon.zone_name, summon.sub_zone_name)}<span
                    class="text-muted-foreground"
                  >
                    &nbsp;({summon.sub_zone_name})
                  </span>{/if}<span>
                  {summon.kill_count > 1
                    ? " are dead at the same time."
                    : " is dead."}
                </span>
              </div>
            {/each}
          </div>
        {/if}

        <!-- Spawned On Death (how this monster spawns) -->
        {#if data.spawns.placeholder}
          <div class="bg-muted/30 rounded-md border p-3">
            <span>
              This monster {data.spawns.placeholder.spawn_probability < 1
                ? "can appear"
                : "appears"} after you kill
            </span>
            <a
              href="/monsters/{data.spawns.placeholder.source_monster_id}"
              class="reference-link"
            >
              {data.spawns.placeholder.source_monster_name}
            </a>
            <span class="text-muted-foreground"> in </span>
            <a
              href="/zones/{data.spawns.placeholder.zone_id}"
              class="reference-link"
            >
              {data.spawns.placeholder.zone_name}
            </a>
            {#if data.spawns.placeholder.spawn_probability < 1}
              <span class="text-muted-foreground">
                ({formatPercent(data.spawns.placeholder.spawn_probability)} chance)
              </span>
            {/if}
          </div>
        {/if}

        <!-- On Death Spawns (what spawns when this monster dies) -->
        {#if hasSpawnsOnDeath}
          <div class="bg-muted/30 rounded-md border p-3">
            <span>
              Killing this monster {data.monster.placeholder_spawn_probability >
                0 && data.monster.placeholder_spawn_probability < 1
                ? "can spawn"
                : "spawns"}
            </span>
            <a
              href="/monsters/{data.monster.placeholder_monster_id}"
              class="reference-link"
            >
              {data.monster.placeholder_monster_name ||
                data.monster.placeholder_monster_id}
            </a>
            {#if data.monster.placeholder_spawn_probability > 0 && data.monster.placeholder_spawn_probability < 1}
              <span class="text-muted-foreground">
                ({formatPercent(data.monster.placeholder_spawn_probability)} chance)
              </span>
            {/if}
          </div>
        {/if}

        <!-- Renewal Sages (for world bosses) -->
        {#if data.renewalSages.length > 0}
          <div class="space-y-2">
            {#each data.renewalSages as sage (sage.id)}
              <!-- Source: server-scripts/Npc.cs:1769-1775; server-scripts/Player.cs:17171-17198 — priced World Boss renewal costs gold and resets respawn timers in zone 100. -->
              <div class="bg-muted/30 rounded-md border p-3">
                <span>You can ask </span>
                <a href="/npcs/{sage.id}" class="reference-link">
                  {sage.name}
                </a>
                {#if sage.zoneName}
                  <span> in </span>
                  <a href="/zones/{sage.zoneId}" class="reference-link">
                    {sage.zoneName}
                  </a>
                {/if}
                <span> to reset this monster's respawn timer</span>
                {#if sage.cost > 0}
                  <span> for </span>
                  <span class="text-currency">
                    {formatNumber(sage.cost)} gold
                  </span>
                {/if}
                <span>.</span>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    </section>
  {/if}

  {#if specialMechanics.length > 0}
    <section id="mechanics">
      <h2 class="mb-4 flex items-center gap-2 text-xl font-semibold">
        <Cog class="h-5 w-5 text-slate-500" />
        Mechanics
      </h2>
      <div class="space-y-4 rounded-md border bg-muted/30 p-4">
        {#each specialMechanics as mechanic (mechanic.title)}
          <div class="space-y-2">
            <h3 class="font-semibold">{mechanic.title}</h3>
            <p>
              <SpecialMechanicText parts={mechanic.summary} />
            </p>
            <ul class="ml-4 list-disc space-y-1">
              {#each mechanic.details as detail, index (index)}
                <li><SpecialMechanicText parts={detail} /></li>
              {/each}
            </ul>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <!-- Combat Stats Section -->
  {#key data.monster.id}
    <section class="space-y-3">
      {#if abilities.length}
        <div
          class="flex flex-wrap gap-2"
          aria-label="Special traits"
          role="group"
        >
          {#each abilities as ability (ability.label)}
            <span
              class="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-sm text-slate-800 dark:bg-slate-800 dark:text-slate-200"
            >
              {ability.label}
            </span>
          {/each}
        </div>
      {/if}
      <details
        id="combat"
        class="rounded-md border bg-muted/30"
        open={hasLevelVariance || data.spawnCombatStats.length > 1}
      >
        <summary class="cursor-pointer p-4 font-semibold">
          <Sword class="mx-1 inline size-4 align-[-0.125em] text-red-500" />
          Combat stats and resistances
        </summary>
        <div class="border-t p-4">
          {#if selectedSpawnCombatStats && data.spawnCombatStats.length > 1}
            <div class="mb-4 space-y-3 rounded-md border bg-background/60 p-3">
              <div class="flex items-center justify-between gap-3">
                <label
                  for="spawn-combat-stats-variant"
                  class="text-sm font-medium"
                >
                  Spawn Variant
                </label>
                <div
                  class="shrink-0 rounded-full bg-muted px-2.5 py-1 text-sm text-muted-foreground"
                >
                  {selectedSpawnCombatStatIndex + 1} of {data.spawnCombatStats
                    .length}
                </div>
              </div>

              <SteppedSelect
                id="spawn-combat-stats-variant"
                label="Spawn Variant"
                bind:value={selectedSpawnCombatStatIndex}
                index={selectedSpawnCombatStatIndex}
                count={data.spawnCombatStats.length}
                onselectindex={selectSpawnCombatStats}
              >
                {#each data.spawnCombatStats as stats, index (`variant-${stats.level}-${index}`)}
                  <option value={index}>
                    Variant {index + 1}: Level {stats.level}, {stats.spawn_count}
                    {stats.spawn_count === 1 ? "spawn" : "spawns"} — {formatZoneList(
                      stats.zone_names,
                    )}
                  </option>
                {/each}
              </SteppedSelect>
            </div>
          {:else if !selectedSpawnCombatStats && hasLevelVariance}
            <div class="mb-4 space-y-4 js-only">
              <div class="flex flex-wrap items-center gap-4">
                <label
                  for="monster-level"
                  class="text-sm text-muted-foreground"
                >
                  Monster Level
                </label>
                <input
                  id="monster-level"
                  type="range"
                  min={data.monster.level_min}
                  max={data.monster.level_max}
                  bind:value={monsterLevelInput}
                  class="flex-1 max-w-xs"
                />
                <span class="text-sm font-medium w-8">{displayLevel}</span>
              </div>
            </div>
          {/if}

          <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            <div>
              <div class="text-sm text-muted-foreground">Attack Power</div>
              <div class="font-medium">
                {formatNumber(displayDamage)}
              </div>
            </div>
            <div>
              <div class="text-sm text-muted-foreground">Spell Power</div>
              <div class="font-medium">
                {formatNumber(displayMagicDamage)}
              </div>
            </div>
            <div>
              <div class="text-sm text-muted-foreground">
                {statName("accuracy")}
              </div>
              <div class="font-medium">
                {formatPercent(displayAccuracy)}
              </div>
            </div>
            <div>
              <div class="text-sm text-muted-foreground">Critical Strike</div>
              <div class="font-medium">
                {formatPercent(displayCriticalChance)}
              </div>
            </div>
            <div>
              <div class="text-sm text-muted-foreground">
                {statName("health")}
              </div>
              <div class="font-medium">
                {formatNumber(displayHealth)}
              </div>
            </div>
            <div>
              <div class="text-sm text-muted-foreground">
                {statName("health_regen")}
              </div>
              <div class="font-medium">
                {formatNumber(data.monster.health_regen_base, { decimals: 3 })} /
                sec
              </div>
            </div>
            <div>
              <div class="text-sm text-muted-foreground">Armor Class</div>
              <div class="font-medium">
                {formatNumber(displayDefense)}
              </div>
            </div>
            <div>
              <div class="text-sm text-muted-foreground">Block Chance</div>
              <div class="font-medium">
                {formatPercent(displayBlockChance)}
              </div>
            </div>
            {#if data.monster.follow_distance > 0}
              <div>
                <div class="text-sm text-muted-foreground">
                  <a
                    href="/mechanics/monster-spawns#leashing"
                    class="reference-link"
                  >
                    Chase Limit
                  </a>
                </div>
                <div class="font-medium">
                  {data.monster.chase_limit_scope === "nowhere"
                    ? "None"
                    : `${formatNumber(data.monster.follow_distance, { decimals: 3 })} yd${data.monster.chase_limit_scope === "outside_dungeons" ? " outside dungeons" : ""}`}
                </div>
              </div>
            {/if}
            {#if data.monster.honor_eligible}
              <div>
                <div class="text-sm text-muted-foreground">
                  <a href={virtueHref("honor")} class="reference-link">
                    Honor
                  </a>
                </div>
                <div class="font-medium">
                  {formatNumber(
                    honorPointsAtLevel({
                      level: combatDisplayLevel,
                      health: displayHealth,
                      isBoss: data.monster.is_boss,
                      isElite: data.monster.is_elite,
                    }),
                  )} points
                </div>
              </div>
            {/if}
          </div>

          <div class="mt-4 border-t pt-4">
            <div class="text-sm text-muted-foreground mb-2">Resistances</div>
            <div class="flex flex-wrap gap-2">
              {#each resistances as resist (resist.name)}
                <span
                  class="inline-flex items-center rounded-md px-2 py-1 text-sm {resistanceBadgeClass(
                    resist.value,
                  )}"
                >
                  {resist.name}: {formatNumber(resist.value)}
                </span>
              {/each}
            </div>
          </div>
        </div>
      </details>
    </section>
  {/key}

  <!-- Abilities Section -->
  {#if data.skills.length > 0}
    <section id="abilities">
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Zap class="h-5 w-5 text-purple-500" />
        Abilities ({formatNumber(data.skills.length)})
      </h2>
      <DataTable
        data={displayedSkills}
        reflow
        columns={skillColumns}
        renderCell={renderSkillCell}
        renderHeader={renderSkillHeader}
        initialSorting={[{ id: "name", desc: false }]}
        urlKey="monster-{data.monster.id}-skills"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  <!-- Loot Section -->
  {#if hasGold || data.drops.length > 0 || data.achievements.length > 0}
    <section>
      <h2
        id="monster-loot"
        class="mb-4 text-xl font-semibold flex items-center gap-2"
      >
        <Gem class="h-5 w-5 text-amber-500" />
        Loot
      </h2>
      {#if data.drops.some((drop) => drop.per_kill_chance !== undefined)}
        <p class="mb-4 text-sm text-muted-foreground">
          {#if data.monster.is_hunt && !data.monster.is_boss}
            Odds per kill at 0% Hunting. <a
              class="reference-link"
              href="/professions/hunter#targets"
            >
              Compare drops at your skill level
            </a>.
          {:else}
            Drop Chance shows your odds per kill{loot.hasFatecharmChances
              ? " without a Fatecharm"
              : ""}. For quest items, the odds assume you still need the item
            for an active gathering quest. Other odds assume no active quest.
          {/if}
        </p>
      {/if}
      {#if loot.hasFatecharmChances}
        <p class="mb-4 text-sm text-muted-foreground">
          For the higher odds shown under With Fatecharm, you or a nearby party
          member must carry
          {#each data.fatecharms as item, index (item.id)}
            {#if index > 0}
              or
            {/if}<a href="/items/{item.id}" class="reference-link">
              {item.name}
            </a>{/each} in your main inventory. Each kill consumes one charm for the
          whole party.
        </p>
      {/if}

      {#if hasGold || data.achievements.length > 0}
        <div
          class="mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-2 rounded-md border bg-muted/30 p-4"
        >
          {#if data.monster.gold_min !== null && data.monster.gold_max !== null && hasGold}
            <div class="font-medium text-currency">
              {formatRange(data.monster.gold_min, data.monster.gold_max)}
              gold
              {#if data.monster.probability_drop_gold < 1}
                <span class="text-muted-foreground font-normal">
                  ({formatPercent(data.monster.probability_drop_gold)} chance)
                </span>
              {/if}
            </div>
          {/if}
          {#if data.achievements.length > 0}
            <AchievementReward achievements={data.achievements} />
          {/if}
        </div>
      {/if}

      {#if data.drops.length > 0}
        <RelationTable
          labelledBy="monster-loot"
          reflow={Boolean(data.monster.is_hunt)}
          rows={data.drops}
          columns={loot.columns}
          cell={renderDropCell}
          rightAligned={["rate", "per_kill_chance_with_fatecharm"]}
          paginateStaticHtml={false}
          initialSorting={data.monster.is_boss || data.monster.is_elite
            ? [
                { id: "is_bestiary", desc: true },
                { id: "rate", desc: true },
                { id: "quality", desc: true },
                { id: "item_name", desc: false },
              ]
            : [
                { id: "rate", desc: true },
                { id: "quality", desc: true },
                { id: "item_name", desc: false },
              ]}
          urlKey="monster-{data.monster.id}-drops"
          initialColumnVisibility={{ quality: false }}
        />
      {/if}
    </section>
  {/if}

  <!-- Related Quests Section -->
  {#if data.quests.length > 0}
    <section id="quests">
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <Scroll class="h-5 w-5 text-orange-500" />
        Related Quests ({formatNumber(data.quests.length)})
      </h2>
      <DataTable
        data={data.quests}
        columns={questColumns}
        renderCell={renderQuestCell}
        renderHeader={renderQuestHeader}
        initialSorting={[
          { id: "level_recommended", desc: false },
          { id: "name", desc: false },
        ]}
        urlKey="monster-{data.monster.id}-quests"
        pageSize={10}
        zebraStripe={true}
        class="bg-muted/30"
      />
    </section>
  {/if}

  {#if data.regionalInvasions.length > 0 || data.regionalHunts.length > 0}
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
      <!-- Source: server-scripts/RegionalInvasions.cs:Tick — invasion copies use the invasion's level range and health multiplier rather than the ordinary spawn settings. -->
      <!-- Source: server-scripts/RegionalEventActivities.cs:60-82 — a hunt can ask for this animal while its spawns can supply the goal. -->
      <ul class="space-y-2 rounded-md border bg-muted/30 p-4">
        {#each data.regionalInvasions as invasion (invasion.id)}
          <li>
            Invades
            <a
              href="/mechanics/regional-events#invasion-{invasion.city}"
              class="reference-link"
            >
              {invasion.city_name}
            </a>
            in
            <a href="/zones/{invasion.zone_id}" class="reference-link">
              {invasion.zone_name}
            </a>
            at level {invasion.minimum_level} to {invasion.maximum_level}{invasion.health_multiplier ===
            1
              ? ""
              : ` with ${formatNumber(invasion.health_multiplier, { decimals: 20 })} times its normal health`}.
          </li>
        {/each}
        {#each data.regionalHunts as hunt (hunt.region_zone_id)}
          {@const players = huntPlayers(hunt.max_players)}
          <li>
            Can be the target of A Regional Hunt in
            <a href="/zones/{hunt.region_zone_id}" class="reference-link">
              {hunt.region_name}
            </a>{players ? ` with ${players} in the region` : ""}.
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if data.chambers}
    <section>
      <div class="mb-4 flex items-center gap-2">
        <h2 class="flex items-center gap-2 text-xl font-semibold">
          <DoorOpen class="h-5 w-5 text-amber-500" />
          Chambers of Chaos
        </h2>
        <a
          href="/mechanics/chambers-of-chaos"
          class="ml-auto inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          <CircleHelp class="h-4 w-4" />
          How the Chambers Work
        </a>
      </div>
      <!-- Source: server-scripts/MadMageTower.cs:Spawn,NormalizeCombat — the Chambers clone this monster with a rewritten level, Health, Power, Defense and resistances, and no gold or drops. -->
      <p class="rounded-md border bg-muted/30 p-4">
        {data.monster.name} also appears as a guardian in
        <a href="/zones/{data.chambers.zoneId}" class="reference-link">
          {data.chambers.zoneName}
        </a>. There its level, Health, and Power follow
        <a href="/mechanics/chambers-of-chaos#scaling" class="reference-link">
          the entry's level and veteran points
        </a>, not the values on this page, and it has no gold or normal drops.
      </p>
    </section>
  {/if}

  <!-- Lore Section -->
  {#if data.monster.lore_boss || data.monster.aggro_messages.length > 0}
    <section>
      <h2 class="mb-4 text-xl font-semibold flex items-center gap-2">
        <BookOpen class="h-5 w-5 text-cyan-500" />
        Lore
      </h2>
      <div class="bg-muted/30 rounded-md border p-4 space-y-4">
        {#if data.monster.lore_boss}
          <p class="whitespace-pre-wrap">{data.monster.lore_boss}</p>
        {/if}
        {#if data.monster.aggro_messages.length > 0}
          <div class="space-y-1">
            {#each data.monster.aggro_messages as message, i (i)}
              <div class="italic text-muted-foreground">"{message}"</div>
            {/each}
          </div>
        {/if}
      </div>
    </section>
  {/if}
</div>
