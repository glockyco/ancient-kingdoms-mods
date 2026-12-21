<script lang="ts">
  import { QUALITY_NAMES } from "#lib/constants/quality.ts";
  import NpcRoleIcon from "#lib/components/NpcRoleIcon.svelte";
  import { formatRecommendedLevel } from "#lib/utils/quests.ts";
  import type { EntityId } from "#lib/entities/registry.ts";
  import { entityRegistry } from "#lib/entities/registry.ts";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import {
    getQualityTextColorClass,
    toRomanNumeral,
    formatNumber,
  } from "#lib/utils/format.ts";
  import {
    getActiveRoles,
    normalizeRoles,
    type RoleCategory,
  } from "#lib/utils/roles.ts";
  import type { IconNode } from "lucide";
  import {
    Sword as SwordIcon,
    Shield as ShieldIcon,
    Crown as CrownIcon,
    Star as StarIcon,
    Crosshair as CrosshairIcon,
    Leaf as LeafIcon,
    Pickaxe as PickaxeIcon,
    Sparkles as SparklesIcon,
    Package as PackageIcon,
  } from "lucide";
  import MapPinOff from "@lucide/svelte/icons/map-pin-off";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import type {
    MapSearchCategory,
    MapSearchResult,
  } from "#lib/queries/map-search.ts";

  interface Props {
    result: MapSearchResult;
  }
  let { result }: Props = $props();

  const CATEGORY_ENTITY: Record<MapSearchCategory, EntityId> = {
    monster: "monster",
    npc: "npc",
    zone: "zone",
    resource: "gathering_resource",
    chest: "chest",
    treasure: "treasure",
    altar: "altar",
    house: "house",
    market_stall: "market_stall",
    shrine: "virtue_shrine",
    trap: "trap",
    crafting: "crafting_station",
    portal: "portal",
    item: "item",
    quest: "quest",
  };

  const entity = $derived(entityRegistry[CATEGORY_ENTITY[result.category]]);
  const fallbackIcon = $derived.by((): IconNode => {
    if (result.category === "monster") {
      if (result.subcategory === "fabled") return StarIcon;
      if (result.subcategory === "boss") return CrownIcon;
      if (result.subcategory === "elite") return ShieldIcon;
      if (result.subcategory === "hunt") return CrosshairIcon;
      return SwordIcon;
    }
    if (result.category === "resource") {
      if (result.keywords?.includes("plant")) return LeafIcon;
      if (result.keywords?.includes("mineral")) return PickaxeIcon;
      if (result.keywords?.includes("spark")) return SparklesIcon;
      return PackageIcon;
    }
    return entity.icon;
  });

  const roleCategories = $derived.by(() => {
    if (result.category !== "npc" || !result.roles) return [] as RoleCategory[];
    const activeRoles = getActiveRoles(normalizeRoles(result.roles));
    return Array.from(
      new Set(activeRoles.map((role) => role.category)),
    ) as RoleCategory[];
  });

  const itemColorClass = $derived(
    result.category === "item" &&
      result.quality != null &&
      QUALITY_NAMES[result.quality]
      ? getQualityTextColorClass(result.quality)
      : "",
  );
  const displayName = $derived(
    result.category === "crafting" && result.subcategory
      ? result.subcategory === "alchemy"
        ? "Alchemy Table"
        : result.subcategory === "cooking"
          ? "Cooking Oven"
          : result.subcategory === "scribing"
            ? "Scribing Table"
            : "Forge"
      : result.name,
  );
  const isResourceTier = $derived(
    result.category === "resource" &&
      (result.keywords?.includes("plant") ||
        result.keywords?.includes("mineral")),
  );
</script>

<div class="flex w-full items-center gap-3">
  <EntityIcon src={result.image} alt="" {fallbackIcon} size={28} />
  <div class="min-w-0 flex-1">
    <div class="truncate font-medium {itemColorClass}">{displayName}</div>
    {#if result.category === "item" && result.quality != null && QUALITY_NAMES[result.quality]}
      <div class="sr-only text-sm forced-colors:not-sr-only">
        {QUALITY_NAMES[result.quality]}
      </div>
    {/if}
    {#if result.renewalDungeonName}
      <div class="truncate text-sm text-muted-foreground">
        Resets {result.renewalDungeonName}
      </div>
    {:else if result.zoneName && result.category !== "zone" && !result.spawnCount}
      <div class="truncate text-sm text-muted-foreground">
        {result.zoneName}
      </div>
    {/if}
  </div>
  {#if result.category === "npc" && result.subcategory === "notable"}
    <span
      class="flex shrink-0 items-center gap-1 text-sm text-amber-800 dark:text-amber-300"
    >
      <Sparkles size={14} />
      Notable
    </span>
  {/if}
  {#if roleCategories.length > 0}
    <div class="flex shrink-0 gap-1">
      {#each roleCategories as category (category)}
        <NpcRoleIcon {category} sizeClass="size-3.5" />
      {/each}
    </div>
  {/if}
  {#if result.spawnCount}
    <span class="shrink-0 text-sm text-muted-foreground">
      {formatNumber(result.spawnCount)}
      {result.category === "item" || result.category === "quest"
        ? "locations"
        : "spawns"}
    </span>
  {/if}
  {#if result.level != null}
    {#if isResourceTier}
      <span class="shrink-0 text-sm text-muted-foreground">
        Tier {toRomanNumeral(result.level)}
      </span>
    {:else if result.category !== "resource" && result.level > 0}
      <span class="shrink-0 text-sm text-muted-foreground">
        Lv {result.category === "quest"
          ? formatRecommendedLevel(
              result.level,
              result.veteranLevelRecommended ?? 0,
            )
          : result.level}{result.category === "altar" ||
        result.category === "item"
          ? "+"
          : ""}
      </span>
    {/if}
  {/if}
  {#if !result.bounds}
    <span
      class="flex shrink-0 items-center gap-1 text-sm italic text-muted-foreground"
    >
      <MapPinOff class="size-3" />
      <span class="hidden sm:inline">No location</span>
    </span>
  {/if}
</div>
