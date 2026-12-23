<script lang="ts">
  import {
    distinctSubzoneName,
    formatNumber,
    formatPercent,
    formatRange,
  } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import ProfessionGuide from "#lib/components/professions/ProfessionGuide.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import Castle from "@lucide/svelte/icons/castle";
  import Trees from "@lucide/svelte/icons/trees";
  import Landmark from "@lucide/svelte/icons/landmark";
  import Search from "@lucide/svelte/icons/search";
  import Compass from "@lucide/svelte/icons/compass";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import { snapshot } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { onMount } from "svelte";
  import MapPin from "@lucide/svelte/icons/map-pin";
  import type { PageData } from "./$types";
  let { data }: { data: PageData } = $props();
  type Area = PageData["areas"][number];
  const kinds = {
    City: {
      label: "Cities",
      icon: Landmark,
      color: "text-amber-700 dark:text-amber-300",
    },
    Wilderness: {
      label: "Wilderness",
      icon: Trees,
      color: "text-emerald-700 dark:text-emerald-400",
    },
    Dungeon: {
      label: "Dungeons",
      icon: Castle,
      color: "text-purple-700 dark:text-purple-300",
    },
  };
  type Kind = keyof typeof kinds;
  const category = (a: Area): Kind =>
    a.is_dungeon ? "Dungeon" : a.discovery_exp === 10 ? "City" : "Wilderness";
  const total = $derived(data.areas.length);
  let selected = $state<Kind | null>(null);
  let coordinates = $state(false);
  const categories = $derived(
    (Object.keys(kinds) as Kind[]).map((kind) => ({
      kind,
      ...kinds[kind],
      entries: data.areas.filter((a) => category(a) === kind),
    })),
  );
  const key = "exploring:areas";
  let ready = $state(false),
    query = $state(""),
    remaining = $state(false),
    checked = $state<string[]>([]);
  snapshot({
    id: "exploring-filters",
    capture: () => ({ query, selected, remaining, coordinates }),
    restore: (state) => {
      ({ query, selected, remaining, coordinates } = state);
    },
  });
  onMount(() => {
    try {
      const ids: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]");
      if (Array.isArray(ids))
        checked = data.areas.filter((a) => ids.includes(a.id)).map((a) => a.id);
    } catch {
      /* Storage is optional. */
    }
    ready = true;
  });
  $effect(() => {
    if (ready)
      try {
        sessionStorage.setItem(key, JSON.stringify(checked));
      } catch {
        /* Keep the checklist in memory. */
      }
  });
  const visible = $derived(
    data.areas.filter(
      (a) =>
        (!selected || category(a) === selected) &&
        (!remaining || !checked.includes(a.id)) &&
        [a.name, a.zone_name, category(a)].some((v) =>
          v.toLowerCase().includes(query.trim().toLowerCase()),
        ),
    ),
  );
  function clearFilters() {
    selected = null;
    remaining = false;
    query = "";
  }
  function location(a: Area) {
    const {
      bounds_min_x: left,
      bounds_max_x: right,
      bounds_min_y: bottom,
      bounds_max_y: top,
    } = a;
    if (left == null || right == null || bottom == null || top == null)
      return null;
    // Match the subZones polygons in map.server.ts. Trigger transforms may lie outside them.
    const x = (left + right) / 2,
      y = (bottom + top) / 2;
    const zoom = Math.min(
      4,
      Math.log2(300 / Math.max(right - left, top - bottom)),
    );
    return {
      left,
      right,
      bottom,
      top,
      href: resolve(
        `map?layers=subZones,tiles&x=${x.toFixed(2)}&y=${(-y).toFixed(2)}&z=${zoom.toFixed(2)}`,
      ),
    };
  }
  const coord = (v: number) => formatNumber(v, { decimals: 1 });
</script>

<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description="Track discoveries by zone, find area boundaries on the map and compare first-visit XP for cities, wilderness and dungeons."
  path="/professions/exploring"
/>

<ProfessionGuide name={data.profession.name}>
  <!-- Source: server-scripts/ZoneTrigger.cs:151-195 — first discoveries award XP by area type and count equally toward Exploring. -->
  <ProfessionHeader
    profession={data.profession}
    icon={Compass}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[]}
  >
    Earn <MechanicsLink section="experience">XP</MechanicsLink> the first time you
    enter each area. All {total} discoveries count equally toward Exploring.
  </ProfessionHeader>

  <section id="areas" class="space-y-4">
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 class="text-xl font-semibold">Discoveries</h2>
      {#if ready}
        <output class="text-sm tabular-nums text-muted-foreground">
          {checked.length} of {total} in this tab <span class="mx-1">·</span>
          <strong class="text-foreground">
            {formatPercent(checked.length / total, { decimals: 2 })}
          </strong>
        </output>
      {/if}
    </div>
    <div class="grid grid-cols-3 gap-2 sm:gap-4">
      {#each categories as group (group.kind)}
        {@const count = group.entries.filter((a) =>
          checked.includes(a.id),
        ).length}
        {@const active = selected === group.kind}
        <button
          type="button"
          disabled={!ready}
          aria-pressed={active}
          aria-label="Filter by {group.label}, {count} of {group.entries
            .length} discovered"
          onclick={() => (selected = active ? null : group.kind)}
          class="flex flex-col gap-2 rounded-lg border p-2 text-sm sm:gap-3 sm:p-4 enabled:cursor-pointer enabled:hover:bg-muted/50 {active
            ? 'border-reference-link bg-muted/50'
            : 'bg-muted/20'}"
        >
          <span
            class="flex w-full flex-col items-center gap-1 sm:flex-row sm:gap-2"
          >
            <group.icon class="size-4 {group.color}" aria-hidden="true" />
            <span class="font-medium">{group.label}</span>
            <span class="tabular-nums text-muted-foreground sm:ml-auto">
              {#if ready}{count} /
              {/if}{group.entries.length}
            </span>
          </span>
          {#if ready}
            <span
              aria-hidden="true"
              class="h-1 w-full overflow-hidden rounded-full bg-muted {group.color}"
            >
              <span
                class="block h-full bg-current"
                style:width={(count / group.entries.length) * 100 + "%"}
              ></span>
            </span>
          {/if}
        </button>
      {/each}
    </div>

    {#if ready}
      <div class="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <label class="relative w-full sm:max-w-xs">
          <Search
            class="absolute top-3.5 left-3 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search areas"
            placeholder="Search areas or zones"
            bind:value={query}
            class="h-11 w-full rounded-md border bg-background pr-3 pl-9"
          />
        </label>
        <label class="flex min-h-11 cursor-pointer items-center gap-2">
          <input
            class="size-4 cursor-pointer"
            type="checkbox"
            bind:checked={remaining}
          />Undiscovered only
        </label>
        <label class="flex min-h-11 cursor-pointer items-center gap-2">
          <input
            class="size-4 cursor-pointer"
            type="checkbox"
            bind:checked={coordinates}
          />Coordinates
        </label>
        {#if selected || query.trim() || remaining}
          <button
            type="button"
            class="reference-link min-h-11"
            onclick={clearFilters}
          >
            Clear filters
          </button>
        {/if}
      </div>
    {/if}

    <div class="overflow-hidden rounded-xl border bg-muted/20 text-sm">
      <div
        aria-hidden="true"
        class="hidden border-b bg-muted/30 px-4 py-2.5 font-medium text-muted-foreground md:grid md:grid-cols-[1fr_9rem_9rem_5rem_5rem] md:gap-3"
      >
        <span>Area</span><span>Type</span><span>Monster levels</span><span
          class="text-right"
        >
          First visit
        </span><span class="text-right">Map</span>
      </div>
      <ul class="divide-y">
        {#each visible as area (area.id)}
          {@const point = location(area)}
          {@const kind = category(area)}
          {@const Icon = kinds[kind].icon}
          {@const subzone =
            distinctSubzoneName(area.zone_name, area.name) &&
            !area.name.startsWith(area.zone_name + ":")}
          <li
            class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3 py-2 hover:bg-muted/20 md:grid-cols-[1fr_9rem_9rem_5rem_5rem] md:gap-x-3 md:px-4"
          >
            <div class="flex min-w-0 items-center">
              {#if ready}
                <label
                  class="-ml-2 flex min-h-11 w-9 shrink-0 cursor-pointer items-center pl-2 md:w-10"
                >
                  <input
                    aria-label={area.name}
                    class="size-4 cursor-pointer"
                    type="checkbox"
                    value={area.id}
                    checked={checked.includes(area.id)}
                    onchange={(e) =>
                      (checked = e.currentTarget.checked
                        ? [...checked, area.id]
                        : checked.filter((id) => id !== area.id))}
                  />
                </label>
              {/if}
              <div>
                {#if subzone}<span class="block font-medium">
                    {area.name}
                  </span>{/if}
                <a
                  class="reference-link {subzone ? '' : 'font-medium'}"
                  href="/zones/{area.zone_id}"
                >
                  {subzone ? area.zone_name : area.name}
                </a>
              </div>
            </div>
            <div
              class="col-span-full row-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground md:contents {ready
                ? 'pl-7'
                : ''}"
            >
              <span class="inline-flex items-center gap-1.5">
                <Icon
                  class="size-4 {kinds[kind].color}"
                  aria-hidden="true"
                />{kind}
              </span>
              <span class="tabular-nums">
                {#if area.level_min != null && area.level_max != null}
                  <span class="sr-only">Zone monster levels </span><span
                    class="md:hidden"
                    aria-hidden="true"
                  >
                    Lv.&nbsp;
                  </span>{formatRange(area.level_min, area.level_max)}
                {:else}Unknown{/if}
              </span>
              <span class="text-right tabular-nums text-foreground">
                {area.discovery_exp} XP
              </span>
            </div>
            <div
              class="col-start-2 row-start-1 justify-self-end md:col-start-5"
            >
              {#if point}
                <a
                  class="inline-flex min-h-11 items-center gap-1 rounded-md border bg-muted/50 px-2 hover:bg-muted md:min-h-9"
                  aria-label="Show {area.name} boundaries on map"
                  href={point.href}
                >
                  <MapPin class="size-4" aria-hidden="true" />Map
                </a>
              {:else}No map{/if}
            </div>
            {#if point && (coordinates || !ready)}
              <div
                class="col-span-full flex flex-wrap gap-x-4 tabular-nums text-muted-foreground {ready
                  ? 'pl-7 md:pl-8'
                  : ''}"
              >
                <span>X {coord(point.left)} to {coord(point.right)}</span>
                <span>Y {coord(point.bottom)} to {coord(point.top)}</span>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
      {#if !visible.length}
        <div class="p-5 text-center" role="status">
          {#if remaining && checked.length === total}
            All areas discovered.
          {:else if remaining && selected && !query.trim()}
            No {selected === "City"
              ? "cities"
              : selected === "Wilderness"
                ? "wilderness areas"
                : "dungeons"} left to discover.
          {:else}
            No matching areas.
          {/if}
        </div>
      {/if}
    </div>
  </section>
</ProfessionGuide>

<style>
  @media (forced-colors: none) {
    input[type="checkbox"] {
      appearance: none;
      display: grid;
      place-content: center;
      border: 1px solid var(--muted-foreground);
      border-radius: 0.25rem;
    }
    input[type="checkbox"]:checked {
      background: var(--reference-link);
      border-color: var(--reference-link);
    }
    input[type="checkbox"]:checked::before {
      content: "";
      width: 0.35rem;
      height: 0.625rem;
      border: solid var(--background);
      border-width: 0 2px 2px 0;
      transform: translateY(-1px) rotate(45deg);
    }
  }
</style>
