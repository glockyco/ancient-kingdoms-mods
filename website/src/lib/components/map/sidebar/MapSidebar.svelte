<script lang="ts" module>
  export const SIDEBAR_WIDTH_EXPANDED = 280;
  export const SIDEBAR_WIDTH_COLLAPSED = 56;
</script>

<script lang="ts">
  import { rgbToColor } from "./color.ts";
  import { onMount } from "svelte";
  import Home from "@lucide/svelte/icons/home";
  import PanelLeftClose from "@lucide/svelte/icons/panel-left-close";
  import PanelLeftOpen from "@lucide/svelte/icons/panel-left-open";
  import Sword from "@lucide/svelte/icons/sword";
  import Users from "@lucide/svelte/icons/users";
  import Hammer from "@lucide/svelte/icons/hammer";
  import Menu from "@lucide/svelte/icons/menu";
  import Search from "@lucide/svelte/icons/search";
  import type { IconNode } from "lucide";
  import EntityGlyph from "#lib/components/EntityGlyph.svelte";
  import * as Drawer from "#lib/components/ui/drawer/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import MapSidebarContent from "./MapSidebarContent.svelte";
  import type {
    LayerVisibility,
    LevelFilter,
    LevelRanges,
    ZoneListItem,
  } from "#lib/types/map.ts";
  import {
    MARKER_COLORS,
    markerRegistry,
    type MarkerId,
  } from "#lib/map/marker-registry.ts";
  import {
    toggleLayerVisibility,
    isAnyNpcTypeVisible,
    isAnyCraftingTypeVisible,
    toggleAllNpcTypes,
    toggleAllCraftingTypes,
  } from "#lib/map/visibility.ts";
  import { writeStoredSidebarCollapsed } from "#lib/map/sidebar-state.ts";

  interface Props {
    isDesktop: boolean;
    visibility: LayerVisibility;
    onVisibilityChange: (visibility: LayerVisibility) => void;
    levelFilter: LevelFilter;
    onLevelFilterChange: (filter: LevelFilter) => void;
    levelRanges: LevelRanges;
    onSearchClick: () => void;
    /** Zone list for zone focus dropdown */
    zones?: ZoneListItem[];
    /** Currently focused zone ID */
    focusedZoneId?: string | null;
    /** Callback when zone focus changes */
    onZoneFocusChange?: (zoneId: string | null) => void;
    /** Bindable: whether the sidebar is collapsed */
    isCollapsed?: boolean;
  }

  let {
    isDesktop,
    visibility,
    onVisibilityChange,
    levelFilter,
    onLevelFilterChange,
    levelRanges,
    onSearchClick,
    zones = [],
    focusedZoneId = null,
    onZoneFocusChange,
    isCollapsed = $bindable(false),
  }: Props = $props();
  let isMac = $state(false);
  onMount(() => {
    isMac = navigator.platform.includes("Mac");
  });

  // State initialized once on mount
  let expandedSections = $state<string[]>([
    "monsters",
    "npcs",
    "interactables",
    "crafting",
    "gathering",
    "filters",
  ]);
  let drawerOpen = $state(false);
  $effect(() => {
    if (isDesktop) drawerOpen = false;
  });
  let initialized = $state(false);

  onMount(() => {
    const savedSections = localStorage.getItem("map-sidebar-sections");
    if (savedSections) {
      try {
        expandedSections = JSON.parse(savedSections);
      } catch {
        // Invalid JSON, keep defaults
      }
    }

    initialized = true;
  });

  function toggleCollapsed() {
    isCollapsed = !isCollapsed;
    writeStoredSidebarCollapsed(localStorage, isCollapsed);
  }

  function handleExpandedSectionsChange(sections: string[]) {
    expandedSections = sections;
    localStorage.setItem("map-sidebar-sections", JSON.stringify(sections));
  }

  // Quick toggle icons for collapsed state
  interface QuickToggle {
    key: keyof LayerVisibility | "allNpcs" | "allCrafting";
    icon: typeof Sword | IconNode;
    color:
      | readonly [number, number, number]
      | readonly [number, number, number, number];
    label: string;
  }

  function markerToggle(markerId: MarkerId): QuickToggle {
    const marker = markerRegistry[markerId];
    const visibilityKey = marker.layer.visibilityKey;
    if (!visibilityKey) {
      throw new Error(`Marker ${markerId} has no direct visibility toggle`);
    }
    return {
      key: visibilityKey,
      icon: marker.icon,
      color: marker.color,
      label: marker.pluralLabel,
    };
  }

  const markerEntries = Object.values(
    markerRegistry,
  ) as (typeof markerRegistry)[MarkerId][];
  const quickTogglesFor = (
    section: "monsters" | "interactables" | "gathering",
  ) =>
    markerEntries
      .filter(
        (marker) =>
          marker.layer.sidebarSection === section &&
          "quickToggle" in marker.layer &&
          marker.layer.quickToggle,
      )
      .sort((a, b) => a.z - b.z)
      .map((marker) => markerToggle(marker.id as MarkerId));
  const monsterToggles = quickTogglesFor("monsters");
  const interactableToggles = quickTogglesFor("interactables");
  const resourceToggles = quickTogglesFor("gathering");

  const npcToggle: QuickToggle = {
    key: "allNpcs",
    icon: Users,
    color: MARKER_COLORS.npc,
    label: "All NPCs",
  };

  const craftingToggle: QuickToggle = {
    key: "allCrafting",
    icon: Hammer,
    color: MARKER_COLORS.alchemyTables,
    label: "Crafting Stations",
  };

  function toggleLayer(key: QuickToggle["key"]) {
    if (key === "allNpcs") {
      onVisibilityChange(toggleAllNpcTypes(visibility));
    } else if (key === "allCrafting") {
      onVisibilityChange(toggleAllCraftingTypes(visibility));
    } else {
      onVisibilityChange(toggleLayerVisibility(visibility, key));
    }
  }

  function isToggleActive(key: QuickToggle["key"]): boolean {
    if (key === "allNpcs") {
      return isAnyNpcTypeVisible(visibility);
    } else if (key === "allCrafting") {
      return isAnyCraftingTypeVisible(visibility);
    }
    return visibility[key];
  }

  function handleKeydown(e: KeyboardEvent) {
    if (isDesktop && (e.metaKey || e.ctrlKey) && e.key === "b") {
      e.preventDefault();
      toggleCollapsed();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#snippet quickToggleIcon(icon: QuickToggle["icon"])}
  {#if Array.isArray(icon)}
    <EntityGlyph icon={icon as IconNode} class="h-5 w-5" />
  {:else}
    {@const Icon = icon}
    <Icon class="h-5 w-5" />
  {/if}
{/snippet}

{#if initialized}
  {#if !isDesktop}
    <!-- Mobile: Home button (top-left) -->
    <a
      href="/"
      class="fixed top-4 left-4 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground shadow-lg hover:bg-secondary/80 transition-colors"
      aria-label="Home"
    >
      <Home class="h-5 w-5" />
    </a>

    <!-- Mobile: Floating buttons (hidden on md+) -->
    <div class="fixed bottom-4 left-4 z-20 flex gap-2">
      <Button
        variant="secondary"
        size="icon"
        class="h-12 w-12 cursor-pointer rounded-full shadow-lg"
        onclick={onSearchClick}
      >
        <Search class="h-5 w-5" />
        <span class="sr-only">Search Map</span>
      </Button>
      <Button
        variant="secondary"
        size="icon"
        class="h-12 w-12 cursor-pointer rounded-full shadow-lg"
        onclick={() => (drawerOpen = true)}
      >
        <Menu class="h-5 w-5" />
        <span class="sr-only">Open Map Controls</span>
      </Button>
    </div>

    <Drawer.Root bind:open={drawerOpen}>
      <Drawer.Content class="max-h-[85vh]">
        <Drawer.Header>
          <Drawer.Title>Map Controls</Drawer.Title>
        </Drawer.Header>
        <div class="overflow-y-auto">
          <MapSidebarContent
            {visibility}
            {onVisibilityChange}
            {levelFilter}
            {onLevelFilterChange}
            {levelRanges}
            onSearchClick={() => {
              drawerOpen = false;
              onSearchClick();
            }}
            {zones}
            {focusedZoneId}
            {onZoneFocusChange}
            {expandedSections}
            onExpandedSectionsChange={handleExpandedSectionsChange}
          />
        </div>
      </Drawer.Content>
    </Drawer.Root>
  {:else}
    <!-- Desktop: Collapsible left sidebar (hidden on mobile) -->
    <aside
      aria-label="Map controls"
      class="fixed left-0 top-0 z-20 flex h-full flex-col border-r border-border bg-background"
      style="width: {isCollapsed
        ? SIDEBAR_WIDTH_COLLAPSED
        : SIDEBAR_WIDTH_EXPANDED}px"
    >
      <!-- Header with collapse toggle -->
      <div
        class="flex h-14 items-center justify-between border-b border-border px-3"
      >
        {#if !isCollapsed}
          <a
            href="/"
            class="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          >
            <Home class="h-4 w-4" />
            <span class="text-sm font-medium">Home</span>
          </a>
        {/if}
        <button
          type="button"
          class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md hover:bg-muted transition-colors {isCollapsed
            ? 'mx-auto'
            : ''}"
          onclick={toggleCollapsed}
          title={isCollapsed
            ? `Expand sidebar (${isMac ? "⌘B" : "Ctrl+B"})`
            : `Collapse sidebar (${isMac ? "⌘B" : "Ctrl+B"})`}
        >
          {#if isCollapsed}
            <PanelLeftOpen class="h-4 w-4" />
          {:else}
            <PanelLeftClose class="h-4 w-4" />
          {/if}
        </button>
      </div>

      {#if isCollapsed}
        <!-- Collapsed: Home, Search + Quick toggle icon strip -->
        <div class="flex flex-col items-center gap-1 py-2 overflow-y-auto">
          <!-- Home button at top -->
          <a
            href="/"
            class="flex h-10 w-10 items-center justify-center rounded-md transition-colors hover:bg-muted text-muted-foreground hover:text-foreground"
            aria-label="Home"
            title="Home"
          >
            <Home class="h-5 w-5" />
          </a>
          <div class="w-8 border-t border-border my-1"></div>
          <!-- Search button -->
          <button
            type="button"
            class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-muted text-muted-foreground hover:text-foreground mb-1"
            onclick={onSearchClick}
            title={`Search (${isMac ? "⌘K" : "Ctrl+K"})`}
          >
            <Search class="h-5 w-5" />
          </button>
          <div class="w-8 border-t border-border mb-1"></div>

          <!-- Monster toggles -->
          {#each monsterToggles as toggle (toggle.key)}
            {@const isActive = isToggleActive(toggle.key)}
            <button
              type="button"
              class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md transition-colors {isActive
                ? 'bg-muted'
                : 'hover:bg-muted/50 opacity-50'}"
              style={isActive
                ? `color: ${rgbToColor(toggle.color)}`
                : undefined}
              onclick={() => toggleLayer(toggle.key)}
              title="{toggle.label} ({isActive ? 'on' : 'off'})"
            >
              {@render quickToggleIcon(toggle.icon)}
            </button>
          {/each}

          <div class="w-8 border-t border-border my-1"></div>

          <!-- NPCs (toggles all) -->
          {#if true}
            {@const npcActive = isToggleActive(npcToggle.key)}
            <button
              type="button"
              class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md transition-colors {npcActive
                ? 'bg-muted'
                : 'hover:bg-muted/50 opacity-50'}"
              style={npcActive
                ? `color: ${rgbToColor(npcToggle.color)}`
                : undefined}
              onclick={() => toggleLayer(npcToggle.key)}
              title="{npcToggle.label} ({npcActive ? 'on' : 'off'})"
            >
              <Users class="h-5 w-5" />
            </button>
          {/if}

          <div class="w-8 border-t border-border my-1"></div>

          <!-- Interactable toggles -->
          {#each interactableToggles as toggle (toggle.key)}
            {@const isActive = isToggleActive(toggle.key)}
            <button
              type="button"
              class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md transition-colors {isActive
                ? 'bg-muted'
                : 'hover:bg-muted/50 opacity-50'}"
              style={isActive
                ? `color: ${rgbToColor(toggle.color)}`
                : undefined}
              onclick={() => toggleLayer(toggle.key)}
              title="{toggle.label} ({isActive ? 'on' : 'off'})"
            >
              {@render quickToggleIcon(toggle.icon)}
            </button>
          {/each}

          <div class="w-8 border-t border-border my-1"></div>

          <!-- Crafting Stations (toggles all) -->
          {#if true}
            {@const craftingActive = isToggleActive(craftingToggle.key)}
            <button
              type="button"
              class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md transition-colors {craftingActive
                ? 'bg-muted'
                : 'hover:bg-muted/50 opacity-50'}"
              style={craftingActive
                ? `color: ${rgbToColor(craftingToggle.color)}`
                : undefined}
              onclick={() => toggleLayer(craftingToggle.key)}
              title="{craftingToggle.label} ({craftingActive ? 'on' : 'off'})"
            >
              <Hammer class="h-5 w-5" />
            </button>
          {/if}

          <div class="w-8 border-t border-border my-1"></div>

          <!-- Resource toggles -->
          {#each resourceToggles as toggle (toggle.key)}
            {@const isActive = isToggleActive(toggle.key)}
            <button
              type="button"
              class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md transition-colors {isActive
                ? 'bg-muted'
                : 'hover:bg-muted/50 opacity-50'}"
              style={isActive
                ? `color: ${rgbToColor(toggle.color)}`
                : undefined}
              onclick={() => toggleLayer(toggle.key)}
              title="{toggle.label} ({isActive ? 'on' : 'off'})"
            >
              {@render quickToggleIcon(toggle.icon)}
            </button>
          {/each}
        </div>
      {:else}
        <!-- Expanded: Full content -->
        <div class="flex-1 overflow-y-auto">
          <MapSidebarContent
            {visibility}
            {onVisibilityChange}
            {levelFilter}
            {onLevelFilterChange}
            {levelRanges}
            {onSearchClick}
            {zones}
            {focusedZoneId}
            {onZoneFocusChange}
            {expandedSections}
            onExpandedSectionsChange={handleExpandedSectionsChange}
          />
        </div>
      {/if}
    </aside>
  {/if}
{/if}
