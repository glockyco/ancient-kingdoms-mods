<script lang="ts">
  import SectionHeading from "#lib/components/page/SectionHeading.svelte";
  import type { Topic } from "#lib/icons/topics.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import { buildCollectionPage } from "#lib/seo/jsonld.ts";
  import * as Card from "#lib/components/ui/card/index.ts";
  import ProfessionIcon from "#lib/components/professions/ProfessionIcon.svelte";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  // Category icons
  // Profession-specific icons

  type ProfessionCategory = "crafting" | "gathering" | "combat" | "exploration";

  let { data } = $props();

  const descriptions: Record<string, string> = {
    fishing: "Catch fish for cooking and alchemy.",
    herbalism: "Gather herbs for potions and meals.",
    mining: "Mine ore for crafting, with a chance to find gems.",
    radiant_seeker: "Collect Radiant Sparks for a chance at Radiant Aether.",
    alchemy: "Brew potions and elixirs for healing, buffs and resistances.",
    cooking: "Cook meals that grant temporary buffs.",
    scroll_mastery: "Craft scrolls and cast the spells they contain.",
    adventuring: "Earn Adventure Essence and runes from Adventurer quests.",
    hunter: "Improve your chances of finding better cuts of meat.",
    slayer: "Take less damage from bosses and elites as Slayer improves.",
    exploring: "Earn XP by discovering cities, wilderness areas and dungeons.",
    lore_keeping: "Read books to permanently raise your attributes.",
    treasure_hunter: "Dig up buried treasure for a chance at relics.",
  };
  const collectionNode = $derived(
    buildCollectionPage({
      path: "/professions",
      name: "Professions — Ancient Kingdoms Compendium",
      description: `Profession guides for ${formatNumber(data.professions.length)} Ancient Kingdoms professions.`,
      items: data.professions.map((profession) => ({
        name: profession.name,
        path: `/professions/${profession.id}`,
      })),
    }),
  );

  // Group professions by category
  const groupedProfessions = $derived.by(() => {
    const groups: Record<ProfessionCategory, (typeof data.professions)[0][]> = {
      crafting: [],
      gathering: [],
      combat: [],
      exploration: [],
    };

    for (const profession of data.professions) {
      groups[profession.category as ProfessionCategory].push(profession);
    }

    return groups;
  });

  const categoryConfig: Record<
    ProfessionCategory,
    { label: string; topic: Topic }
  > = {
    crafting: { label: "Crafting", topic: "craft" },
    gathering: { label: "Gathering", topic: "gathering" },
    combat: { label: "Combat", topic: "combat" },
    exploration: { label: "Exploration", topic: "explore" },
  };

  // Category order for display
  const categoryOrder: ProfessionCategory[] = [
    "gathering",
    "crafting",
    "combat",
    "exploration",
  ];
</script>

<Seo
  title="Professions - Ancient Kingdoms"
  description="Every Ancient Kingdoms profession in gathering, crafting, combat and exploration, with required tools, how to raise it and what it unlocks."
  path="/professions"
/>

<JsonLd node={collectionNode} />

<div class="container mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[{ label: "Home", href: "/" }, { label: "Professions" }]}
  />

  <h1 class="text-3xl font-bold">Professions</h1>

  {#each categoryOrder as category (category)}
    {@const professions = groupedProfessions[category]}
    {@const config = categoryConfig[category]}
    {#if professions && professions.length > 0}
      <section class="space-y-4">
        <SectionHeading topic={config.topic}>{config.label}</SectionHeading>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {#each professions as profession (profession.id)}
            <a href="/professions/{profession.id}" class="block group">
              <Card.Root
                class="h-full flex flex-col justify-between transition-colors hover:bg-muted/50 bg-muted/30"
              >
                <Card.Header>
                  <div class="flex items-start gap-3">
                    <ProfessionIcon {profession} />
                    <div>
                      <Card.Title level={3} class="group-hover:underline">
                        {profession.name}
                      </Card.Title>
                      <Card.Description>
                        {descriptions[profession.id] ?? profession.description}
                      </Card.Description>
                    </div>
                  </div>
                </Card.Header>
                <Card.Content>
                  <div
                    class="flex items-center text-sm text-muted-foreground group-hover:text-foreground transition-colors"
                  >
                    {#if profession.tracking_type === "count_based" && profession.tracking_denominator}
                      {formatNumber(profession.tracking_denominator)}
                      {profession.id === "lore_keeping"
                        ? "books to read"
                        : "areas to discover"}
                    {:else}
                      {profession.achievement_name ?? "Mastery"} at {profession.max_level}%
                    {/if}
                    <ArrowRight class="ml-2 h-4 w-4" />
                  </div>
                </Card.Content>
              </Card.Root>
            </a>
          {/each}
        </div>
      </section>
    {/if}
  {/each}
</div>
