<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import SceneBanner from "#lib/components/SceneBanner.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import { formatNumber } from "#lib/utils/format.ts";

  let { data } = $props();
</script>

{#snippet tile(entry: {
  href: string;
  name: string;
  icon: string | null;
  note: string;
})}
  <a href={entry.href} class="group flex min-h-12 items-center gap-3 py-1">
    <EntityIcon src={entry.icon} alt="" size={40} />
    <span>
      <span class="reference-link block font-medium">{entry.name}</span>
      <span class="block text-sm text-muted-foreground">{entry.note}</span>
    </span>
  </a>
{/snippet}

{#snippet need(what: string, note: string)}
  <li class="flex min-h-12 items-center gap-3 py-1">
    <span
      class="flex size-10 shrink-0 items-center justify-center rounded-md border text-muted-foreground"
    >
      <TopicIcon topic="equipment" class="size-5" />
    </span>
    <span>
      <span class="block font-medium">{what}</span>
      <span class="block text-sm text-muted-foreground">{note}</span>
    </span>
  </li>
{/snippet}

<Seo
  title="Where to Go Next - Ancient Kingdoms"
  description="The order of dungeons and bosses in Ancient Kingdoms from level 1 to Old Valorath, with veteran levels, keys and resistances for each step."
  path="/guides/where-to-go-next"
/>
<div class="container mx-auto max-w-4xl px-4 py-8 sm:px-8">
  <Breadcrumb
    items={[{ label: "Home", href: "/" }, { label: "Where to Go Next" }]}
  />
  <header class="page-heading">
    <h1 class="text-3xl font-bold">Where to Go Next</h1>
    <p class="mt-2 max-w-prose text-muted-foreground">
      Until about level 40, the main quest leads you through the dungeons for
      your level. After that, this is the order most players follow. The levels
      are typical, not required. If a boss is too hard, farm the step before it.
    </p>
  </header>
  <ol class="mt-6 space-y-8">
    {#each data.steps as step (step.id)}
      <li
        id={step.id}
        aria-labelledby="{step.id}-title"
        class="scroll-mt-24 overflow-hidden rounded-xl border bg-card"
      >
        <SceneBanner
          id="{step.id}-title"
          title={step.title}
          eyebrow={step.level}
          scene={step.scene}
          sceneY={step.sceneY}
        />
        <div class="space-y-4 p-4 sm:p-5">
          <p class="max-w-prose leading-relaxed">{step.text}</p>
          {#if step.cities.length}
            <ul class="divide-y border-t">
              {#each step.cities as city (city.name)}
                <li
                  class="grid items-center gap-x-6 pt-3 pb-2 sm:grid-cols-[9.5rem_1fr_1fr] sm:py-2"
                >
                  <h3 class="font-medium">{city.name}</h3>
                  {@render tile({
                    ...city.quest,
                    icon: city.quest.portrait,
                    note: `First quest, from ${city.quest.giver}`,
                  })}
                  {@render tile({ ...city.dungeon, note: "First dungeon" })}
                </li>
              {/each}
            </ul>
          {/if}
          {#if step.stops.length}
            <ul class="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {#each step.stops as stop (stop.href)}
                <li>{@render tile(stop)}</li>
              {/each}
            </ul>
          {/if}
          {#if step.quests.length}
            <section class="border-t pt-4">
              <h3 class="mb-1 text-sm font-semibold">Main Quest</h3>
              <ul class="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                {#each step.quests as group (group.quests[0].href)}
                  <li
                    class={[
                      "flex min-h-12 items-center gap-3 py-1",
                      group.quests.length > 1 && "sm:col-span-2",
                    ]}
                  >
                    <EntityIcon src={group.portrait} alt="" size={40} />
                    <div>
                      <p class="flex flex-wrap gap-x-5">
                        {#each group.quests as quest (quest.href)}
                          <a
                            href={quest.href}
                            class="reference-link font-medium"
                          >
                            {quest.name}
                          </a>
                        {/each}
                      </p>
                      <p class="text-sm text-muted-foreground">
                        From {group.giver}
                      </p>
                    </div>
                  </li>
                {/each}
              </ul>
            </section>
          {/if}
          {#if step.keys.length || step.hazards.length}
            <section class="border-t pt-4">
              <h3 class="mb-1 text-sm font-semibold">You Need</h3>
              <ul class="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                {#each step.hazards as hazard (hazard.resistName)}
                  {@render need(
                    `${hazard.resistNeeded} ${hazard.resistName}`,
                    "You and every mercenary",
                  )}
                {/each}
                {#if step.itemLevel}
                  {@render need(
                    `${formatNumber(step.itemLevel)} Total Item Level`,
                    "To get in",
                  )}
                {/if}
                {#each step.keys as key (key.href)}
                  <li>{@render tile(key)}</li>
                {/each}
              </ul>
            </section>
          {/if}
        </div>
      </li>
    {/each}
  </ol>
</div>
