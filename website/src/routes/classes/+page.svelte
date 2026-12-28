<script lang="ts">
  import * as Card from "#lib/components/ui/card/index.ts";
  import Seo from "#lib/components/Seo.svelte";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import { buildCollectionPage } from "#lib/seo/jsonld.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import {
    getClassConfig,
    getResourceDisplayName,
  } from "#lib/utils/classes.ts";
  import Shield from "@lucide/svelte/icons/shield";
  import Swords from "@lucide/svelte/icons/swords";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import Leaf from "@lucide/svelte/icons/leaf";
  import Music from "@lucide/svelte/icons/music";
  import Crosshair from "@lucide/svelte/icons/crosshair";
  import ShieldPlus from "@lucide/svelte/icons/shield-plus";
  import Skull from "@lucide/svelte/icons/skull";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";

  let { data } = $props();

  const collectionNode = $derived(
    buildCollectionPage({
      path: "/classes",
      name: "Classes — Ancient Kingdoms Compendium",
      description: `Playable classes in Ancient Kingdoms.`,
      items: data.classes.map((classData) => ({
        name: classData.name,
        path: `/classes/${classData.id}`,
      })),
    }),
  );

  // Unique icon per class
  const classIcons: Record<string, typeof Shield> = {
    warrior: Shield,
    cleric: BookOpen,
    ranger: Crosshair,
    rogue: Swords,
    wizard: Sparkles,
    druid: Leaf,
    bard: Music,
    necromancer: Skull,
    paladin: ShieldPlus,
  };

  function getClassIcon(classId: string) {
    return classIcons[classId] || Shield;
  }

  function getDifficultyLabel(difficulty: number): string {
    if (difficulty === 1) return "Easy";
    if (difficulty === 2) return "Medium";
    return "Hard";
  }

  function getDifficultyColor(difficulty: number): string {
    if (difficulty === 1) return "text-green-700 dark:text-green-400";
    if (difficulty === 2) return "text-yellow-700 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  }
</script>

<Seo
  title="Classes - Ancient Kingdoms"
  description="The nine playable classes: Bard, Cleric, Druid, Necromancer, Paladin, Ranger, Rogue, Warrior, and Wizard. Roles, resources, and full skill trees."
  path="/classes"
/>

<JsonLd node={collectionNode} />

<div class="container mx-auto px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Classes", href: "/classes" },
    ]}
  />

  <h1 class="mb-6 text-3xl font-bold">Classes</h1>

  <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {#each data.classes as classData (classData.id)}
      {@const config = getClassConfig(classData.id)}
      {@const ClassIcon = getClassIcon(classData.id)}

      <a
        href="/classes/{classData.id}"
        class="block group h-full cursor-pointer"
      >
        <Card.Root
          class="h-full transition-colors hover:bg-muted/50 bg-muted/30 flex flex-col !py-0 !gap-0"
        >
          <Card.Header class="space-y-4 !px-6 !pt-6">
            <div class="flex justify-center">
              <div
                class="rounded-2xl bg-muted/30 p-6"
                style="color: {config.color};"
              >
                <EntityIcon
                  src={classData.visual_public_path
                    ? generatedImageAsset(classData.visual_public_path)
                    : null}
                  alt={`${classData.name} class icon`}
                  fallback={ClassIcon}
                  size={56}
                  class="h-14 w-14 border-0 bg-transparent"
                />
              </div>
            </div>

            <div class="text-center space-y-2">
              <Card.Title level={2} class="text-2xl group-hover:underline">
                {classData.name}
              </Card.Title>
              <Card.Description
                class="text-base flex items-center justify-center gap-2"
              >
                <span>{classData.primary_role}</span>
                {#if classData.secondary_role}
                  <span class="text-muted-foreground/50">•</span>
                  <span>{classData.secondary_role}</span>
                {/if}
              </Card.Description>
            </div>

            <p class="text-sm leading-relaxed text-muted-foreground">
              {classData.description}
            </p>
          </Card.Header>

          <Card.Content class="space-y-2 text-sm mt-auto !px-6 !pt-6 !pb-6">
            <div class="flex items-center justify-between">
              <span class="text-muted-foreground">Difficulty:</span>
              <span
                class="font-medium {getDifficultyColor(classData.difficulty)}"
              >
                {getDifficultyLabel(classData.difficulty)}
              </span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-muted-foreground">Resource:</span>
              <span class="font-medium">
                {getResourceDisplayName(classData.resource_type)}
              </span>
            </div>
          </Card.Content>
        </Card.Root>
      </a>
    {/each}
  </div>
</div>
