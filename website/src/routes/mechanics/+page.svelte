<script lang="ts">
  import TopicTile from "#lib/icons/TopicTile.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
  import type { Topic } from "#lib/icons/topics.ts";
  import { MECHANICS_GROUPS, type MechanicsHref } from "#lib/data/mechanics.ts";

  const TOPIC: Record<MechanicsHref, Topic> = {
    "/mechanics/character": "character",
    "/mechanics/combat": "combat",
    "/mechanics/experience": "gain",
    "/mechanics/death": "death",
    "/mechanics/bard": "music",
    "/mercenaries#how-it-works": "mercenary",
    "/mechanics/mercenary-stats": "chance",
    "/mechanics/inventory": "inventory",
    "/mechanics/crafting": "craft",
    "/mechanics/housing": "house",
    "/mechanics/virtues": "shrine",
    "/mechanics/party": "party",
    "/mechanics/guilds": "guild",
    "/mechanics/world": "world",
    "/mechanics/regional-events": "regionalEvent",
    "/mechanics/adventurers": "adventurer",
    "/mechanics/milldenn-market": "shop",
    "/mechanics/chambers-of-chaos": "chambers",
    "/mechanics/seasonal-events": "event",
    "/mechanics/monster-spawns": "monster",
    "/mechanics/reputation": "faction",
  };
</script>

<Seo
  title="Game Mechanics - Ancient Kingdoms"
  description="How Ancient Kingdoms works: character builds, combat, experience, death, Bard songs, mercenaries, crafting, parties, travel, regional and seasonal events, monster spawns, and reputation."
  path="/mechanics"
/>

<div class="container mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Mechanics" }]} />

  <h1 class="text-3xl font-bold">Mechanics</h1>

  {#each MECHANICS_GROUPS as group (group.title)}
    <section class="space-y-3">
      <h2 class="text-xl font-semibold">{group.title}</h2>
      <div class="grid gap-4 md:grid-cols-3">
        {#each group.pages as mechanic (mechanic.href)}
          <a href={mechanic.href} class="group block">
            <Card.Root
              class="h-full bg-muted/30 transition-colors hover:bg-muted/50"
            >
              <Card.Header>
                <div class="flex items-start gap-3">
                  <TopicTile topic={TOPIC[mechanic.href]} />
                  <div class="space-y-1">
                    <Card.Title level={3} class="group-hover:underline">
                      {mechanic.title}
                    </Card.Title>
                    <Card.Description>{mechanic.description}</Card.Description>
                  </div>
                </div>
              </Card.Header>
            </Card.Root>
          </a>
        {/each}
      </div>
    </section>
  {/each}
</div>
