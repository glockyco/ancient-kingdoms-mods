<script lang="ts">
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import Compass from "@lucide/svelte/icons/compass";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import { resolve } from "$app/paths";
  import { onMount } from "svelte";
  import MapPin from "@lucide/svelte/icons/map-pin";
  import type { PageData } from "./$types";
  let { data }: { data: PageData } = $props();
  type Area = PageData["areas"][number];
  const category = (a: Area) =>
    a.is_dungeon ? "Dungeon" : a.discovery_exp === 10 ? "City" : "Wilderness";
  const key = "exploring:areas";
  let ready = $state(false),
    query = $state(""),
    remaining = $state(false),
    checked = $state<string[]>([]);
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
        (!remaining || !checked.includes(a.id)) &&
        [a.name, a.zone_name, category(a)].some((v) =>
          v.toLowerCase().includes(query.trim().toLowerCase()),
        ),
    ),
  );
  const groups = $derived(
    Object.entries(Object.groupBy(visible, (a) => a.zone_id)),
  );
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
        `map?layers=subZones&x=${x.toFixed(2)}&y=${(-y).toFixed(2)}&z=${zoom.toFixed(2)}`,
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

<div class="container mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Professions", href: "/professions" },
      { label: data.profession.name },
    ]}
  />

  <!-- Source: server-scripts/ZoneTrigger.cs:151-195 — first discoveries award XP by area type and count equally toward Exploring. -->
  <ProfessionHeader
    profession={data.profession}
    icon={Compass}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[]}
  >
    Discover all {data.profession.tracking_denominator} areas to reach 100%. Each
    first visit earns <MechanicsLink section="experience">
      experience
    </MechanicsLink>. Exploring itself gives no stat bonus.
  </ProfessionHeader>

  <div
    class="grid grid-cols-3 divide-x rounded-xl border bg-muted/20 text-center text-sm"
  >
    {#each ["City", "Wilderness", "Dungeon"] as kind (kind)}
      {@const entries = data.areas.filter((a) => category(a) === kind)}
      <div class="py-4">
        {kind}<strong class="block text-lg tabular-nums">
          {entries[0]?.discovery_exp} XP
        </strong><span class="text-muted-foreground">
          {entries.length} areas
        </span>
      </div>
    {/each}
  </div>
  <section class="space-y-4" id="areas">
    <h2 class="text-xl font-semibold">Discoveries by zone</h2>
    {#if ready}
      <div class="flex flex-wrap gap-4 items-center text-sm">
        <input
          class="h-11 w-full rounded-md border bg-background px-3 sm:w-72"
          type="search"
          aria-label="Search areas"
          placeholder="Area, zone or type"
          bind:value={query}
        />
        <label class="flex min-h-11 items-center gap-2">
          <input type="checkbox" bind:checked={remaining} />Undiscovered only
        </label>
        <output class="tabular-nums text-muted-foreground">
          {checked.length} / {data.profession.tracking_denominator} in this tab ·
          {formatNumber(
            (checked.length * 100) / data.profession.tracking_denominator!,
            { decimals: 2 },
          )}%
        </output>
      </div>{/if}
    <div class="divide-y border-y">
      {#each groups as [zone, entries] (zone)}
        {#if entries}
          <details open={query.trim() !== "" || remaining}>
            <summary class="cursor-pointer py-3 font-medium">
              {entries[0].zone_name}
              <span class="ml-2 text-sm text-muted-foreground">
                {entries.length}
              </span>
            </summary>
            <p class="text-sm text-muted-foreground">
              <a class="reference-link" href="/zones/{zone}">Zone details</a>
              {#if entries[0].level_min != null && entries[0].level_max != null}
                · Monster levels {formatRange(
                  entries[0].level_min,
                  entries[0].level_max,
                )}{/if}
            </p>
            <ul class="divide-y">
              {#each entries as area (area.id)}
                {@const point = location(area)}
                <li
                  class="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <label class="flex items-center gap-2 min-h-11 font-medium">
                      {#if ready}<input
                          type="checkbox"
                          value={area.id}
                          checked={checked.includes(area.id)}
                          onchange={(e) =>
                            (checked = e.currentTarget.checked
                              ? [...checked, area.id]
                              : checked.filter((id) => id !== area.id))}
                        />{/if}{area.name}
                    </label>
                    <p class="text-muted-foreground">
                      {category(area)} · {area.discovery_exp} XP
                    </p>
                    {#if point}<p class="tabular-nums text-muted-foreground">
                        X {coord(point.left)} to {coord(point.right)} · Y {coord(
                          point.bottom,
                        )} to {coord(point.top)}
                      </p>{:else}<p>Location unknown</p>{/if}
                  </div>
                  {#if point}<a
                      class="inline-flex min-h-11 items-center gap-2 rounded-md border px-3 hover:bg-muted"
                      aria-label="Show {area.name} boundaries on map"
                      href={point.href}
                    >
                      <MapPin class="size-4" />Map
                    </a>{/if}
                </li>{/each}
            </ul>
          </details>{/if}
      {:else}<p class="py-4">
          {checked.length === data.areas.length && remaining
            ? "All areas discovered."
            : "No matching areas."}
        </p>{/each}
    </div>
  </section>
</div>
