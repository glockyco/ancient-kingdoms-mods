<script lang="ts">
  import { formatNumber } from "#lib/utils/format.ts";
  import * as Card from "#lib/components/ui/card/index.ts";
  import Seo from "#lib/components/Seo.svelte";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import { buildCollectionPage } from "#lib/seo/jsonld.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import {
    FACTION_ACCENTS,
    FACTION_ACCENT_FALLBACK,
  } from "#lib/constants/factions.ts";

  let { data } = $props();

  const collectionNode = $derived(
    buildCollectionPage({
      path: "/factions",
      name: "Factions — Ancient Kingdoms Compendium",
      description:
        "The six factions of Ancient Kingdoms: who belongs to each, which kills and quests raise reputation, and what Honored, Ally, and Revered unlock.",
      items: data.factions.map((faction) => ({
        name: faction.name,
        path: `/factions/${faction.id}`,
      })),
    }),
  );

  function plural(count: number, singular: string, pluralForm: string): string {
    return `${formatNumber(count)} ${count === 1 ? singular : pluralForm}`;
  }
</script>

<Seo
  title="Factions - Ancient Kingdoms"
  description="The six factions of Ancient Kingdoms: who belongs to each, which kills and quests raise reputation, and what Honored, Ally, and Revered unlock."
  path="/factions"
/>

<JsonLd node={collectionNode} />

<div class="container mx-auto px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Factions", href: "/factions" },
    ]}
  />

  <h1 class="mb-6 text-3xl font-bold">Factions</h1>

  <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {#each data.factions as faction (faction.id)}
      {@const accent = FACTION_ACCENTS[faction.id] ?? FACTION_ACCENT_FALLBACK}
      {@const FactionIcon = accent.icon}

      <a
        href="/factions/{faction.id}"
        class="block group h-full cursor-pointer"
      >
        <Card.Root
          class="h-full transition-colors hover:bg-muted/50 bg-muted/30 flex flex-col !py-0 !gap-0"
        >
          <Card.Header class="space-y-4 !px-6 !pt-6">
            <div class="flex justify-center">
              <div class="p-6 rounded-2xl {accent.bg}">
                <FactionIcon class="h-14 w-14 {accent.color}" />
              </div>
            </div>

            <Card.Title
              level={2}
              class="text-2xl text-center group-hover:underline"
            >
              {faction.name}
            </Card.Title>
          </Card.Header>

          <Card.Content
            class="space-y-1 text-sm text-muted-foreground mt-auto !px-6 !pt-6 !pb-6"
          >
            {#if faction.member_count > 0}
              <div>{plural(faction.member_count, "member", "members")}</div>
            {/if}
            {#if faction.monster_source_count > 0}
              <div>
                Monsters you can kill for reputation:
                {formatNumber(faction.monster_source_count)}
              </div>
            {/if}
            {#if faction.npc_source_count > 0}
              <div>
                NPCs you can kill for reputation:
                {formatNumber(faction.npc_source_count)}
              </div>
            {/if}
            {#if faction.chest_source_count > 0}
              <div>
                Chests that raise reputation:
                {formatNumber(faction.chest_source_count)}
              </div>
            {/if}
            {#if faction.quest_source_count > 0}
              <div>
                Quests that award reputation:
                {formatNumber(faction.quest_source_count)}
              </div>
            {/if}
            {#if faction.house_count + faction.gated_item_count > 0}
              <div>
                Houses and items requiring reputation:
                {formatNumber(faction.house_count + faction.gated_item_count)}
              </div>
            {/if}
          </Card.Content>
        </Card.Root>
      </a>
    {/each}
  </div>

  <div class="mt-6 space-y-2">
    <p class="text-sm text-muted-foreground">
      Reputation ranges from Hated to Exalted.
    </p>
    <SeeAlso links={[{ href: "/mechanics/reputation", label: "Reputation" }]} />
  </div>
</div>
