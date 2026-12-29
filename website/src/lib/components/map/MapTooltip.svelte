<script lang="ts">
  import { formatValueRange } from "#lib/utils/respawn.ts";
  import { innerHeight, innerWidth } from "svelte/reactivity/window";
  import NpcRoleLabels from "./NpcRoleLabels.svelte";
  import type {
    AnyMapEntity,
    MonsterMapEntity,
    NpcMapEntity,
    PortalMapEntity,
    ChestMapEntity,
    AltarMapEntity,
    TrapMapEntity,
    GatheringMapEntity,
    CraftingMapEntity,
  } from "#lib/types/map.ts";
  import { formatPercent, toRomanNumeral } from "#lib/utils/format.ts";
  import { redactedLabel } from "#lib/utils/redacted.ts";
  import { calculateTooltipPosition, hasNpcRole } from "#lib/utils/tooltip.ts";
  import {
    markerRegistry,
    resolveMarker,
    trapDisplayName,
  } from "#lib/map/marker-registry.ts";
  import { TRAP_TYPE_LABELS } from "#lib/constants/traps.ts";
  import SeasonLabel from "#lib/components/SeasonLabel.svelte";

  interface Props {
    entity: AnyMapEntity;
    x: number;
    y: number;
    isHoveringDestination?: boolean;
  }

  let { entity, x, y, isHoveringDestination = false }: Props = $props();

  let tooltipWidth = $state(200);
  let tooltipHeight = $state(80);

  let position = $derived(
    calculateTooltipPosition(
      x,
      y,
      tooltipWidth,
      tooltipHeight,
      innerWidth.current ?? 0,
      innerHeight.current ?? 0,
    ),
  );

  let borderColorClass = $derived.by(() => {
    const markerId = resolveMarker(entity);
    return markerId
      ? markerRegistry[markerId].borderClass
      : "border-l-gray-500";
  });

  let typeName = $derived(getEntityTypeName(entity));

  function getDisplayName(entity: AnyMapEntity): string {
    if (entity.type === "alchemy_table") return "Alchemy Table";
    if (entity.type === "scribing_table") return "Scribing Table";
    if (entity.type === "crafting_station") {
      const crafting = entity as CraftingMapEntity;
      return crafting.isCookingOven ? "Cooking Oven" : "Forge";
    }
    if (entity.type === "trap") {
      return trapDisplayName(entity as TrapMapEntity);
    }
    return entity.name;
  }

  function getEntityTypeName(entity: AnyMapEntity): string | null {
    if (entity.type === "portal") {
      return isHoveringDestination ? "Portal Destination" : null;
    }
    if (entity.type === "trap") {
      return TRAP_TYPE_LABELS[(entity as TrapMapEntity).trapType];
    }
    if (entity.type === "gathering_spark") {
      return null;
    }

    const markerId = resolveMarker(entity);
    return markerId ? markerRegistry[markerId].label : null;
  }

  const levelText = (monster: MonsterMapEntity) =>
    formatValueRange({ min: monster.level, max: monster.levelMax }, String);
</script>

<div
  bind:offsetWidth={tooltipWidth}
  bind:offsetHeight={tooltipHeight}
  class="pointer-events-none fixed z-50 w-max max-w-[min(22rem,calc(100vw-1rem))] wrap-anywhere rounded-lg border border-l-[3px] {borderColorClass} bg-popover px-3 py-2 text-sm shadow-lg"
  style="left: {position.left}px; top: {position.top}px;"
>
  <!-- Name -->
  <div class="font-medium">{getDisplayName(entity)}</div>

  <!-- Type + Level line (only for entities that have a type subtitle) -->
  {#if typeName || entity.type === "monster" || entity.type === "fabled" || entity.type === "boss" || entity.type === "elite" || entity.type === "hunt" || entity.type === "gathering_plant" || entity.type === "gathering_mineral" || entity.type === "gathering_fish"}
    <div class="text-muted-foreground">
      {typeName ??
        ""}<!--
      -->{#if entity.type === "monster" || entity.type === "fabled" || entity.type === "boss" || entity.type === "elite" || entity.type === "hunt"}<!--
        -->{@const monster =
          entity as MonsterMapEntity}<!--
        -->{#if typeName}<span
            class="ml-1"
          >
            Lv. {levelText(monster)}
          </span>{:else}Lv. {levelText(
            monster,
          )}{/if}<!--
      -->{:else if entity.type === "gathering_plant" || entity.type === "gathering_mineral" || entity.type === "gathering_fish"}<!--
        -->{@const gathering =
          entity as GatheringMapEntity}<!--
        -->, Tier {toRomanNumeral(
          gathering.level,
        )}<!--
      -->{/if}
    </div>
  {/if}

  <!-- Status indicators -->
  {#if entity.type === "npc"}
    {@const npc = entity as NpcMapEntity}
    {#if npc.season}
      <!-- Source: server-scripts/Npc.cs:UpdateServer_DEAD — Christmas NPCs remain hidden outside the Winter Festival. -->
      <div class="flex items-center gap-1 text-sm text-muted-foreground">
        <SeasonLabel season={npc.season} /> only
      </div>
    {/if}
    <NpcRoleLabels bitmask={npc.roleBitmask} class="mt-0.5" />
    {#if npc.renewalDungeonName && hasNpcRole(npc.roleBitmask, "isRenewalSage")}
      <div class="text-sm text-muted-foreground">
        Resets: {npc.renewalDungeonName}
      </div>
    {/if}
    {#if npc.isPatrolling}
      <div class="text-sm text-muted-foreground">Patrolling</div>
    {/if}
  {:else if entity.type === "chest"}
    {@const chest = entity as ChestMapEntity}
    {#if chest.keyRequiredName}
      <div class="text-sm text-amber-800 dark:text-amber-300">
        Key: {chest.keyRequiredName}
      </div>
    {/if}
  {:else if entity.type === "market_stall"}
    <div class="text-sm text-muted-foreground">
      Staffed: {formatPercent(entity.staffedProbability, { decimals: 0 })}
    </div>
  {:else if entity.type === "altar"}
    {@const altar = entity as AltarMapEntity}
    {#if altar.activationItemName}
      <div class="text-sm text-amber-800 dark:text-amber-300">
        Requires: {altar.activationItemName}
      </div>
    {/if}
    {#if altar.minLevel > 0}
      <div class="text-sm text-muted-foreground">Lv. {altar.minLevel}+</div>
    {/if}
  {:else if entity.type === "monster" || entity.type === "fabled" || entity.type === "boss" || entity.type === "elite" || entity.type === "hunt"}
    {@const monster = entity as MonsterMapEntity}
    {#if monster.spawnType === "placeholder" && monster.sourceMonsterName}
      <div class="text-sm text-cyan-400">
        Spawns after killing {monster.sourceMonsterName}
      </div>
    {/if}
    {#if monster.season}
      <!-- Source: server-scripts/Monster.cs:UpdateServer_DEAD — Halloween monsters cannot respawn outside Halloween. -->
      <div class="flex items-center gap-1 text-sm text-muted-foreground">
        <SeasonLabel season={monster.season} /> only
      </div>
    {/if}
    {#if monster.isPatrolling}
      <div class="text-sm text-muted-foreground">Patrolling</div>
    {/if}
  {:else if entity.type === "portal"}
    {@const portal = entity as PortalMapEntity}
    {#if portal.isClosed}
      <div class="text-sm text-red-800 dark:text-red-300">Closed</div>
    {:else}
      {#if portal.requiredItemName || portal.requiredItemRedacted}
        <!-- Source: server-scripts/Portal.cs:OnTriggerEnter2D — requiresEveryoneKey checks the interacting player's own key; otherwise any online party member can supply the key. -->
        <div class="text-sm text-amber-800 dark:text-amber-300">
          Key: {portal.requiredItemRedacted
            ? redactedLabel("item")
            : portal.requiredItemName}{portal.requiresEveryoneKey
            ? " (each player needs their own)"
            : " (any online party member's key)"}
        </div>
      {/if}
      {#if portal.needMonsterDeadName}
        <div class="text-sm text-amber-800 dark:text-amber-300">
          Kill {portal.needMonsterDeadName} to enter
        </div>
      {/if}
      {#if portal.requiredLevel > 0}
        <div class="text-sm text-muted-foreground">
          Lv. {portal.requiredLevel}+
        </div>
      {/if}
      {#if portal.requiredItemLevel > 0}
        <div class="text-sm text-muted-foreground">
          Item Lv. {portal.requiredItemLevel}+
        </div>
      {/if}
    {/if}
  {/if}

  <!-- Zone -->
  <div class="text-sm text-muted-foreground">{entity.zoneName}</div>
</div>
