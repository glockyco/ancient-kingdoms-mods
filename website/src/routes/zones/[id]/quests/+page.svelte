<script lang="ts">
  import { snapshot } from "$app/navigation";
  import Seo from "#lib/components/Seo.svelte";
  import ZoneSection from "#lib/components/zone/ZoneSection.svelte";
  import ZoneTile from "#lib/components/zone/ZoneTile.svelte";
  import { SEASONS } from "#lib/data/seasonal-events.ts";
  import { detailTitle } from "#lib/seo/title.ts";
  import { formatRecommendedLevel } from "#lib/utils/quests.ts";

  let { data } = $props();

  let query = $state("");
  let playerClass = $state("");
  let playerLevel = $state<number>();
  let starters = $state(false);
  function reset() {
    query = "";
    playerClass = "";
    playerLevel = undefined;
    starters = false;
  }
  snapshot({
    id: "zone-offers",
    capture: () => ({ query, playerClass, playerLevel, starters }),
    restore: (value) => {
      ({ query, playerClass, playerLevel, starters } = value);
    },
    reset,
  });
  const shown = $derived(
    data.offers.filter(
      (offer) =>
        (!playerClass ||
          !offer.classes.length ||
          offer.classes.includes(playerClass)) &&
        (!playerLevel || playerLevel >= offer.level_required) &&
        (!starters || !offer.hasPrevious) &&
        [offer.npc_name, offer.name].some((text) =>
          text.toLowerCase().includes(query.trim().toLowerCase()),
        ),
    ),
  );
</script>

<Seo
  title={detailTitle(`${data.zone.name} Quests`, { family: "Zone" })}
  description={`${data.offers.length} quest offers in ${data.zone.name}, sorted by recommended level.`}
  path={`/zones/${data.zone.id}/quests`}
/>

<div class="js-only flex flex-wrap items-end gap-4 text-sm">
  <label class="grid gap-1">
    Class
    <select
      class="h-11 rounded-lg border bg-background px-3 text-base"
      bind:value={playerClass}
    >
      <option value="">All Classes</option>
      {#each data.playerClasses as name (name)}
        <option value={name}>{name}</option>
      {/each}
    </select>
  </label>
  <label class="grid gap-1">
    Your Level
    <input
      class="min-h-11 w-28 rounded-lg border bg-background px-3 text-base"
      type="number"
      min="1"
      placeholder="Any"
      bind:value={playerLevel}
    />
  </label>
  <input
    type="search"
    class="min-h-11 rounded-lg border bg-background px-3 text-base"
    placeholder="Find a quest or NPC"
    aria-label="Find a quest or NPC"
    bind:value={query}
  />
  <label class="flex min-h-11 items-center gap-2">
    <input class="size-4" type="checkbox" bind:checked={starters} />
    No Prior Quest
  </label>
  {#if shown.length !== data.offers.length}
    <button type="button" class="reference-link min-h-11" onclick={reset}>
      Reset Filters
    </button>
  {/if}
</div>

{#if shown.length}
  <ZoneSection topic="quest" title="Quests">
    {#each shown as offer (offer.id + ":" + offer.npc_id)}
      <ZoneTile
        href="/quests/{offer.id}"
        name={offer.name}
        image={offer.npc_image}
        note={[
          `Level ${formatRecommendedLevel(offer.level_recommended, offer.veteran_level_recommended)}`,
          `from ${offer.npc_name}`,
          offer.season && `only during ${SEASONS[offer.season].name}`,
        ]
          .filter(Boolean)
          .join(", ")}
      />
    {/each}
  </ZoneSection>
{:else}
  <p class="text-muted-foreground">No matching quests or NPCs.</p>
{/if}
