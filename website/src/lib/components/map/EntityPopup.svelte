<script lang="ts">
  import PortalDetails from "./PortalDetails.svelte";
  import TrapDetails from "./TrapDetails.svelte";
  import PopupCard, {
    type PopupMode,
  } from "#lib/components/map/PopupCard.svelte";
  import GatheringDetails from "./GatheringDetails.svelte";
  import ChestDetails from "./ChestDetails.svelte";
  import MapEntityLink from "#lib/components/map/MapEntityLink.svelte";
  import { buildEntityUrl } from "#lib/map/entity-link.ts";
  import {
    type AnyMapEntity,
    type MonsterMapEntity,
    type GatheringMapEntity,
    type CraftingMapEntity,
  } from "#lib/types/map.ts";
  import { TRAP_TYPE_LABELS } from "#lib/constants/traps.ts";
  import {
    markerRegistry,
    resolveMarker,
    trapDisplayName,
  } from "#lib/map/marker-registry.ts";
  import { virtueHref } from "#lib/virtues/display.ts";
  import NpcDetails from "./NpcDetails.svelte";
  import AltarDetails from "./AltarDetails.svelte";
  import MonsterDetails from "./MonsterDetails.svelte";
  import TreasureDetails from "./TreasureDetails.svelte";
  import SettlementDetails from "./SettlementDetails.svelte";
  interface Props {
    entity: AnyMapEntity;
    onClose: () => void;
    onFocusClick?: () => void;
    onSelectMonster: (monsterId: string) => void;
    onSelectNpc: (npcId: string) => void;
    onSelectAltar: (altarId: string) => void;
    onSelectItem: (itemId: string) => void;
    onSelectQuest: (questId: string) => void;
    onSelectZone: (zoneId: string) => void;
    onHoverMonster?: (monsterId: string | null) => void;
    onHoverNpc?: (npcId: string | null) => void;
    onHoverAltar?: (altarId: string | null) => void;
    onHoverZone?: (zoneId: string | null) => void;
    compact?: boolean;
    mode?: PopupMode;
  }

  let {
    entity,
    onClose,
    onFocusClick,
    onSelectMonster,
    onSelectNpc,
    onSelectAltar,
    onSelectItem,
    onSelectQuest,
    onSelectZone,
    onHoverMonster,
    onHoverNpc,
    onHoverAltar,
    onHoverZone,
    compact = false,
    mode = "card",
  }: Props = $props();
  function isMonster(e: AnyMapEntity): e is MonsterMapEntity {
    return ["monster", "fabled", "boss", "elite", "hunt"].includes(e.type);
  }

  function isGathering(e: AnyMapEntity): e is GatheringMapEntity {
    return [
      "gathering_plant",
      "gathering_mineral",
      "gathering_spark",
      "gathering_fish",
      "gathering_other",
    ].includes(e.type);
  }

  function getFishingSpotDetailId(id: string): string {
    return id.replace(/_[0-9a-f]{8}$/u, "");
  }

  function getEntityUrl(entity: AnyMapEntity): string | null {
    if (isMonster(entity)) {
      return `/monsters/${entity.monsterId}`;
    }
    if (isGathering(entity)) {
      return `/gather-items/${
        entity.type === "gathering_fish"
          ? getFishingSpotDetailId(entity.resourceId)
          : entity.resourceId
      }`;
    }
    switch (entity.type) {
      case "npc":
        return `/npcs/${entity.id}`;
      case "chest":
        return `/chests/${entity.id}`;
      case "altar":
        return `/altars/${entity.id}`;
      case "trap":
        return "/traps";
      case "treasure":
        return `/professions/treasure_hunter`;
      case "house":
        return `/mechanics/inventory#house-chests`;
      case "market_stall":
        return "/mechanics/milldenn-market";
      case "shrine":
        return virtueHref(entity.virtueId);
      default:
        return null;
    }
  }

  function getEntityTypeName(entity: AnyMapEntity): string {
    if (entity.type === "boss") {
      return entity.isWorldBoss ? "World Boss" : "Boss";
    }
    if (entity.type === "trap") {
      return TRAP_TYPE_LABELS[entity.trapType];
    }
    const markerId = resolveMarker(entity);
    return markerId ? markerRegistry[markerId].label : "Entity";
  }

  function getDisplayName(entity: AnyMapEntity): string {
    if (entity.type === "alchemy_table") {
      return "Alchemy Table";
    }
    if (entity.type === "scribing_table") {
      return "Scribing Table";
    }
    if (entity.type === "crafting_station") {
      const crafting = entity as CraftingMapEntity;
      return crafting.isCookingOven ? "Cooking Oven" : "Forge";
    }
    if (entity.type === "trap") {
      return trapDisplayName(entity);
    }
    return entity.name;
  }

  const url = $derived(getEntityUrl(entity));
</script>

{#snippet zone(
  displayZoneId: string | null = entity.zoneId,
  displayZoneName: string = entity.zoneName,
)}
  <div class="flex justify-between">
    <span class="text-muted-foreground">Zone</span>
    {#if displayZoneId}
      <MapEntityLink
        href={buildEntityUrl(displayZoneId, "zone")}
        onSelect={() => onSelectZone(displayZoneId!)}
        onHoverStart={() => onHoverZone?.(displayZoneId!)}
        onHoverEnd={() => onHoverZone?.(null)}
      >
        {displayZoneName}
      </MapEntityLink>
    {:else}
      <span>{displayZoneName}</span>
    {/if}
  </div>
{/snippet}

<PopupCard
  title={getDisplayName(entity)}
  subtitle={getEntityTypeName(entity)}
  detailsUrl={url}
  {onClose}
  {onFocusClick}
  {mode}
>
  {#if entity.type === "chest"}
    <ChestDetails
      chest={entity}
      name={getDisplayName(entity)}
      {zone}
      {onSelectItem}
    />
  {:else if isGathering(entity)}
    <GatheringDetails
      gathering={entity}
      name={getDisplayName(entity)}
      {zone}
      {onSelectItem}
    />
  {:else if entity.type === "npc"}
    <NpcDetails
      npc={entity}
      {zone}
      {onSelectMonster}
      {onSelectItem}
      {onSelectQuest}
      {onSelectZone}
      {onHoverMonster}
      {onHoverZone}
      {compact}
    />
  {:else if entity.type === "altar"}
    <AltarDetails
      altar={entity}
      {zone}
      {onSelectMonster}
      {onSelectItem}
      {onHoverMonster}
    />
  {:else if isMonster(entity)}
    <MonsterDetails
      monster={entity}
      {zone}
      {onSelectMonster}
      {onSelectNpc}
      {onSelectAltar}
      {onSelectItem}
      {onSelectZone}
      {onHoverMonster}
      {onHoverNpc}
      {onHoverAltar}
      {onHoverZone}
      {compact}
    />
  {:else if entity.type === "treasure"}
    <TreasureDetails treasure={entity} {zone} {onSelectItem} />
  {:else}
    <span role="status" class="sr-only">
      Details ready for {getDisplayName(entity)}.
    </span>
    {@render zone()}
    {#if entity.type === "house" || entity.type === "market_stall" || entity.type === "shrine"}
      <SettlementDetails {entity} />
    {:else if entity.type === "portal"}
      <PortalDetails
        portal={entity}
        {onSelectZone}
        {onHoverZone}
        {onSelectMonster}
        {onHoverMonster}
        {onSelectItem}
      />
    {:else if entity.type === "trap"}
      <TrapDetails trap={entity} />
    {/if}
  {/if}
</PopupCard>
