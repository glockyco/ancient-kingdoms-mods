<script lang="ts">
  import { formatNumber } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import { buildCollectionPage } from "#lib/seo/jsonld.ts";
  import * as Card from "#lib/components/ui/card/index.ts";
  import ProfessionIcon from "#lib/components/professions/ProfessionIcon.svelte";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  // Category icons
  import Hammer from "@lucide/svelte/icons/hammer";
  import Pickaxe from "@lucide/svelte/icons/pickaxe";
  import Swords from "@lucide/svelte/icons/swords";
  import Compass from "@lucide/svelte/icons/compass";
  // Profession-specific icons
  import FlaskConical from "@lucide/svelte/icons/flask-conical";
  import ChefHat from "@lucide/svelte/icons/chef-hat";
  import Leaf from "@lucide/svelte/icons/leaf";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import Fish from "@lucide/svelte/icons/fish";
  import Scroll from "@lucide/svelte/icons/scroll";
  import Backpack from "@lucide/svelte/icons/backpack";
  import Crosshair from "@lucide/svelte/icons/crosshair";
  import Skull from "@lucide/svelte/icons/skull";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import Map from "@lucide/svelte/icons/map";

  type ProfessionCategory = "crafting" | "gathering" | "combat" | "exploration";

  let { data } = $props();

  const payoff: Record<string, string> = {
    adventuring: "Complete Adventurer quests to unlock guild purchases.",
    alchemy: "At 30% Alchemy, Tier II potions always succeed.",
    cooking:
      "Tier I dishes never burn. Tier II dishes are safe at 30% Cooking.",
    exploring:
      "Earn XP on your first visit to each area. Mastery gives no stat bonus.",
    fishing: "A better rod lets you fish at harder spots sooner.",
    herbalism: "At 10% Herbalism, you can gather plants from all five tiers.",
    hunter:
      "Hunting improves the odds of above-Normal drops from hunt targets.",
    lore_keeping:
      "Each new book raises your attributes once. Mastery adds no extra bonus.",
    mining: "A better pickaxe improves your odds of mining higher-tier ore.",
    radiant_seeker:
      "Raise your chance of finding Radiant Aether from 5% to 25%.",
    scroll_mastery: "Cast higher ranks of scaling spells from scrolls.",
    slayer: "Take up to 10% less damage from bosses and elites.",
    treasure_hunter:
      "Each successful dig improves your relic odds in Buried Treasure Chests.",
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

  // Category display configuration
  const categoryConfig: Record<
    ProfessionCategory,
    { label: string; icon: typeof Hammer; color: string; bgColor: string }
  > = {
    crafting: {
      label: "Crafting",
      icon: Hammer,
      color: "text-orange-500 dark:text-orange-400",
      bgColor: "bg-orange-500/10",
    },
    gathering: {
      label: "Gathering",
      icon: Pickaxe,
      color: "text-green-500 dark:text-green-400",
      bgColor: "bg-green-500/10",
    },
    combat: {
      label: "Combat",
      icon: Swords,
      color: "text-red-500 dark:text-red-400",
      bgColor: "bg-red-500/10",
    },
    exploration: {
      label: "Exploration",
      icon: Compass,
      color: "text-blue-500 dark:text-blue-400",
      bgColor: "bg-blue-500/10",
    },
  };

  // Category order for display
  const categoryOrder: ProfessionCategory[] = [
    "gathering",
    "crafting",
    "combat",
    "exploration",
  ];

  // Profession-specific icon configuration
  const professionIconConfig: Record<
    string,
    { icon: typeof Hammer; color: string; bgColor: string }
  > = {
    alchemy: {
      icon: FlaskConical,
      color: "text-purple-500 dark:text-purple-400",
      bgColor: "bg-purple-500/10",
    },
    cooking: {
      icon: ChefHat,
      color: "text-orange-500 dark:text-orange-400",
      bgColor: "bg-orange-500/10",
    },
    mining: {
      icon: Pickaxe,
      color: "text-stone-500 dark:text-stone-400",
      bgColor: "bg-stone-500/10",
    },
    herbalism: {
      icon: Leaf,
      color: "text-green-500 dark:text-green-400",
      bgColor: "bg-green-500/10",
    },
    fishing: {
      icon: Fish,
      color: "text-cyan-500 dark:text-cyan-400",
      bgColor: "bg-cyan-500/10",
    },
    radiant_seeker: {
      icon: Sparkles,
      color: "text-yellow-500 dark:text-yellow-400",
      bgColor: "bg-yellow-500/10",
    },
    adventuring: {
      icon: Backpack,
      color: "text-orange-500 dark:text-orange-400",
      bgColor: "bg-orange-500/10",
    },
    scroll_mastery: {
      icon: Scroll,
      color: "text-purple-500 dark:text-purple-400",
      bgColor: "bg-purple-500/10",
    },
    hunter: {
      icon: Crosshair,
      color: "text-red-500 dark:text-red-400",
      bgColor: "bg-red-500/10",
    },
    slayer: {
      icon: Skull,
      color: "text-red-500 dark:text-red-400",
      bgColor: "bg-red-500/10",
    },
    exploring: {
      icon: Compass,
      color: "text-blue-500 dark:text-blue-400",
      bgColor: "bg-blue-500/10",
    },
    lore_keeping: {
      icon: BookOpen,
      color: "text-indigo-500 dark:text-indigo-400",
      bgColor: "bg-indigo-500/10",
    },
    treasure_hunter: {
      icon: Map,
      color: "text-amber-500 dark:text-amber-400",
      bgColor: "bg-amber-500/10",
    },
  };

  function getProfessionIcon(professionId: string) {
    return (
      professionIconConfig[professionId] ?? {
        icon: Compass,
        color: categoryConfig.exploration.color,
        bgColor: categoryConfig.exploration.bgColor,
      }
    );
  }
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
        <h2 class="text-xl font-semibold flex items-center gap-2">
          {#if category === "crafting"}
            <Hammer class="h-5 w-5 {config.color}" />
          {:else if category === "gathering"}
            <Pickaxe class="h-5 w-5 {config.color}" />
          {:else if category === "combat"}
            <Swords class="h-5 w-5 {config.color}" />
          {:else}
            <Compass class="h-5 w-5 {config.color}" />
          {/if}
          {config.label}
        </h2>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {#each professions as profession (profession.id)}
            {@const iconConfig = getProfessionIcon(profession.id)}
            <a href="/professions/{profession.id}" class="block group">
              <Card.Root
                class="h-full flex flex-col justify-between transition-colors hover:bg-muted/50 bg-muted/30"
              >
                <Card.Header>
                  <div class="flex items-center gap-3">
                    <div
                      class="inline-flex p-2 rounded-lg {iconConfig.bgColor}"
                    >
                      <ProfessionIcon
                        {profession}
                        fallback={iconConfig.icon}
                        color={iconConfig.color}
                      />
                    </div>
                    <div>
                      <Card.Title class="group-hover:underline">
                        {profession.name}
                      </Card.Title>
                      <Card.Description>
                        {payoff[profession.id] ?? profession.description}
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
