<!--
  The home page as it was before the title-screen redesign: search, the map,
  and a grid of every overview. Readers who prefer it switch to it from the
  site header; see HomeLayoutToggle.
-->
<script lang="ts">
  import TopicTile from "#lib/icons/TopicTile.svelte";
  import type { Topic } from "#lib/icons/topics.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import GameVersionBanner from "#lib/components/GameVersionBanner.svelte";
  import HomeSearch from "#lib/components/HomeSearch.svelte";
  import { HOME_COUNTS } from "#lib/generated/home-counts.ts";
  import { GUIDES } from "#lib/data/guides.ts";
  import { MECHANICS_GROUPS } from "#lib/data/mechanics.ts";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";

  import type { GameVersionResult } from "#lib/steam-news-parser.ts";

  let { live, checkedAt }: { live: GameVersionResult; checkedAt: string } =
    $props();

  // Primary database sections, ranked by usage. Counts come from a build-time
  // snapshot compiled into this bundle, so these lists are plain constants
  // rather than `$derived` over `data`.
  const browse = [
    {
      title: "Items",
      description: "Equipment, consumables, and treasures",
      href: "/items",
      topic: "item",
      count: HOME_COUNTS.items,
      unit: "items",
    },
    {
      title: "Monsters",
      description: "Bosses, elites, and other creatures",
      href: "/monsters",
      topic: "monster",
      count: HOME_COUNTS.monsters,
      unit: "monsters",
    },
    {
      title: "Zones",
      description: "Overworld areas and dungeons",
      href: "/zones",
      topic: "place",
      count: HOME_COUNTS.zones,
      unit: "zones",
    },
    {
      title: "Classes",
      description: "Playable classes and skill trees",
      href: "/classes",
      topic: "class",
      count: HOME_COUNTS.classes,
      unit: "classes",
    },
    {
      title: "Professions",
      description: "Gathering, crafting, combat, and exploration",
      href: "/professions",
      topic: "profession",
      count: HOME_COUNTS.professions,
      unit: "professions",
    },
    {
      title: "Crafting Recipes",
      description: "Crafting, alchemy, cooking, and scribing",
      href: "/recipes",
      topic: "craft",
      count: HOME_COUNTS.recipes,
      unit: "recipes",
    },
  ] satisfies { topic: Topic; [key: string]: unknown }[];

  // Secondary sections, shown as compact tiles.
  const more = [
    {
      title: "Achievements",
      href: "/achievements",
      topic: "achievement",
      count: HOME_COUNTS.achievements,
    },
    {
      title: "Factions",
      href: "/factions",
      topic: "faction",
      count: HOME_COUNTS.factions,
    },
    {
      title: "Mercenaries",
      href: "/mercenaries",
      topic: "mercenary",
      count: HOME_COUNTS.mercenaries,
    },
    {
      title: "Summons",
      href: "/summons",
      topic: "pet",
      count: HOME_COUNTS.summons,
    },
    {
      title: "Skills",
      href: "/skills",
      topic: "skill",
      count: HOME_COUNTS.skills,
    },
    {
      title: "Altars",
      href: "/altars",
      topic: "altar",
      count: HOME_COUNTS.altars,
    },
    {
      title: "NPCs",
      href: "/npcs",
      topic: "npc",
      count: HOME_COUNTS.npcs,
    },
    {
      title: "Quests",
      href: "/quests",
      topic: "quest",
      count: HOME_COUNTS.quests,
    },
    {
      title: "Gathering Resources",
      href: "/gather-items",
      topic: "gathering",
      count: HOME_COUNTS.gatheringResources,
    },
    {
      title: "Chests",
      href: "/chests",
      topic: "chest",
      count: HOME_COUNTS.chests,
    },
    {
      title: "Traps",
      href: "/traps",
      topic: "trap",
      count: HOME_COUNTS.traps,
    },
  ] satisfies { topic: Topic; [key: string]: unknown }[];
</script>

<div class="mx-auto max-w-5xl px-6 pt-8">
  <div class="flex flex-col gap-9">
    <!-- Hero -->
    <div class="relative space-y-4 py-2 text-center">
      <img src="/logo.webp" alt="" class="mx-auto h-28 w-28" />
      <h1 class="text-4xl font-bold tracking-tight md:text-5xl">
        Ancient Kingdoms Compendium
      </h1>
      <p class="text-xl text-muted-foreground">
        Fan-made wiki, world map, and searchable game database
      </p>
      <GameVersionBanner {live} {checkedAt} />
      <HomeSearch />
    </div>

    <!-- Flagships: the interactive world map, the mod and the guides -->
    <div class="grid gap-4 lg:grid-cols-2">
      {@render flagship(
        "/map",
        "map",
        "Interactive World Map",
        `Find monsters, NPCs, and resources across ${HOME_COUNTS.zones} zones on the map of Eratiath.`,
        "Explore",
      )}
      {@render flagship(
        "/mods",
        "mod",
        "Pocket Compendium",
        "Shows when bosses, elites and fabled monsters respawn, puts a timer on each spawn point, and counts down their skills while you fight them.",
        "Get the Mod",
      )}
      {#each GUIDES as guide, index (guide.href)}
        {@render flagship(
          guide.href,
          index === 0 ? "explore" : "mercenary",
          guide.label,
          `${guide.summary}.`,
          "Read the Guide",
        )}
      {/each}
    </div>

    <!-- Browse -->
    <section>
      {@render sectionLabel("Browse")}
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {#each browse as entry (entry.href)}
          <a
            href={entry.href}
            class="group flex h-full flex-col gap-3 rounded-lg border bg-card p-5 shadow-sm transition-colors hover:border-foreground/20 hover:bg-muted/40"
          >
            <TopicTile
              topic={entry.topic}
              class="size-11 rounded-xl"
              iconClass="size-6"
            />
            <div>
              <h3 class="text-base font-semibold group-hover:underline">
                {entry.title}
              </h3>
              <p class="mt-0.5 text-sm text-muted-foreground">
                {entry.description}
              </p>
            </div>
            <div
              class="mt-auto flex items-center gap-1.5 pt-1 text-sm text-muted-foreground"
            >
              <span class="font-semibold tabular-nums text-foreground">
                {formatNumber(entry.count)}
              </span>
              <span>{entry.unit}</span>
              <ArrowRight
                class="ml-auto size-4 transition-transform group-hover:translate-x-0.5"
              />
            </div>
          </a>
        {/each}
      </div>
    </section>

    <!-- More -->
    <section>
      {@render sectionLabel("More")}
      <div class="grid grid-cols-2 gap-2 md:grid-cols-4">
        {#each more as entry (entry.href)}
          <a
            href={entry.href}
            class="group flex items-center gap-2.5 rounded-md border border-transparent px-2.5 py-2 transition-colors hover:border-border hover:bg-muted/50"
          >
            <TopicTile topic={entry.topic} class="size-8" iconClass="size-4" />
            <span class="text-sm font-medium group-hover:underline">
              {entry.title}
            </span>
            <span class="ml-auto text-sm tabular-nums text-muted-foreground">
              {formatNumber(entry.count)}
            </span>
          </a>
        {/each}
      </div>
    </section>

    <!-- Game mechanics -->
    <section>
      {@render sectionLabel("Game Mechanics")}
      <div class="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-5">
        {#each MECHANICS_GROUPS as group (group.title)}
          <div>
            <h3 class="mb-1.5 text-sm font-semibold">{group.title}</h3>
            <ul>
              {#each group.pages as page (page.href)}
                <li>
                  <a
                    href={page.href}
                    class="block py-1 text-sm text-muted-foreground transition-colors hover:text-foreground hover:underline"
                  >
                    {page.title}
                  </a>
                </li>
              {/each}
            </ul>
          </div>
        {/each}
      </div>
    </section>
  </div>
</div>

{#snippet sectionLabel(label: string)}
  <p
    class="mb-4 text-sm font-semibold tracking-[0.08em] text-muted-foreground uppercase"
  >
    {label}
  </p>
{/snippet}

{#snippet flagship(
  href: string,
  topic: Topic,
  title: string,
  text: string,
  action: string,
)}
  <!-- The action sits under the text, which keeps the text wide enough when
       two cards share a row. -->
  <a
    {href}
    class="group flex flex-col items-center gap-4 rounded-lg border bg-card p-6 text-center shadow-sm transition-colors hover:border-foreground/20 hover:bg-muted/40 sm:flex-row sm:items-start sm:gap-6 sm:p-7 sm:text-left"
  >
    <TopicTile {topic} class="size-15 rounded-xl" iconClass="size-8" />
    <div class="flex flex-1 flex-col items-center gap-3 sm:items-start">
      <div>
        <h2 class="text-xl font-bold tracking-tight group-hover:underline">
          {title}
        </h2>
        <p class="mt-1 text-pretty text-muted-foreground">{text}</p>
      </div>
      <span
        class="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors group-hover:text-foreground"
      >
        {action}
        <ArrowRight class="size-4" />
      </span>
    </div>
  </a>
{/snippet}
