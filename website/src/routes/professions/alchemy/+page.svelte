<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import { formatRecommendedLevel } from "#lib/utils/quests.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import RedactedEntry from "#lib/components/RedactedEntry.svelte";
  import Package from "@lucide/svelte/icons/package";
  import User from "@lucide/svelte/icons/user";
  import MapLink from "#lib/components/MapLink.svelte";
  import QuestTypeBadge from "#lib/components/QuestTypeBadge.svelte";
  import QuestFlagBadges from "#lib/components/QuestFlagBadges.svelte";
  import FlaskConical from "@lucide/svelte/icons/flask-conical";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import RecipeBook from "#lib/components/professions/RecipeBook.svelte";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  let { data } = $props();
</script>

<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description="Compare potion effects, Alchemy success, recipe unlocks, quest starts and brewing locations."
  path="/professions/alchemy"
/>

<div class="container mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Professions", href: "/professions" },
      { label: data.profession.name },
    ]}
  />

  <ProfessionHeader
    profession={data.profession}
    icon={FlaskConical}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[
      { id: "how-it-works", label: "Learning" },
      { id: "calculator", label: "Calculator" },
      { id: "recipes", label: "Recipes" },
      { id: "locations", label: "Tables" },
      { id: "quests", label: "Quests" },
    ]}
  >
    Raise Alchemy to brew harder potions and lose fewer ingredients to failed
    attempts. Find materials through <a
      class="reference-link"
      href="/professions/fishing"
    >
      Fishing
    </a>
    and <a class="reference-link" href="/professions/herbalism">Herbalism</a>.
  </ProfessionHeader>
  <section
    id="how-it-works"
    class="max-w-2xl space-y-3 text-sm leading-relaxed"
  >
    <h2 class="text-xl font-semibold">Learning and brewing recipes</h2>
    <!-- Source: server-scripts/uMMORPG.Scripts.ScriptableItems/RecipeItem.cs:10-27 — a known recipe cannot be learned again; learning consumes one recipe item. -->
    <p class="text-muted-foreground">
      <span class="block">
        Learning a new potion recipe consumes one recipe item.
      </span>
      <span class="block">
        A recipe you already know cannot be learned again.
      </span>
    </p>
    <!-- Source: server-scripts/Player.cs:16132-16143,16156-16176 — brewing requires a learned recipe, output space, and at least 10% success chance; ingredients are consumed before the roll. -->
    <p class="text-muted-foreground">
      <span class="block">
        Brewing requires a learned recipe, room for the potion, and at least a
        10% success chance.
      </span>
      <span class="block">
        You spend ingredients before you know whether the brew succeeds.
      </span>
      <span class="block">A failed brew does not return them.</span>
    </p>
  </section>

  <RecipeBook book={data.book} kind="alchemy" />
  {#if data.locations.length > 0}
    <details class="border-t" id="locations">
      <summary class="cursor-pointer py-4 text-lg font-semibold">
        Alchemy tables ({formatNumber(data.locations.length)})
      </summary><ScrollRegion label="Alchemy tables">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="text-left p-3 font-medium">Zone</th>
              <th class="text-left p-3 font-medium">Sub-Zone</th>
              <th class="text-left p-3 font-medium">Map</th>
            </tr>
          </thead>
          <tbody>
            {#each data.locations as location (location.id)}
              <tr class="border-t hover:bg-muted/30">
                <td class="p-3">
                  <a href="/zones/{location.zone_id}" class="reference-link">
                    {location.zone_name}
                  </a>
                </td>
                <td class="p-3 text-muted-foreground">
                  {location.sub_zone_name ?? "—"}
                </td>
                <td class="p-3">
                  <MapLink
                    entityId={location.id}
                    entityType="alchemy_table"
                    compact
                  />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ScrollRegion>
    </details>
  {/if}

  <!-- Quest Line -->
  {#if data.quests.length > 0}
    <details class="border-t" id="quests">
      <summary class="cursor-pointer py-4 text-lg font-semibold">
        The Alchemist Apprentice ({formatNumber(data.quests.length)})
      </summary><ScrollRegion label="The Alchemist Apprentice">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="text-left p-3 font-medium w-12">#</th>
              <th class="text-left p-3 font-medium">Type</th>
              <th class="text-left p-3 font-medium">Quest</th>
              <th class="text-left p-3 font-medium">Objective</th>
              <th class="text-left p-3 font-medium">Rewards</th>
              <th class="text-right p-3 font-medium">Level</th>
            </tr>
          </thead>
          <tbody>
            {#each data.quests as quest, i (quest.id)}
              <tr class="border-t hover:bg-muted/30">
                <td class="p-3 text-muted-foreground">{i + 1}</td>
                <td class="p-3">
                  <QuestTypeBadge type={quest.display_type} />
                </td>
                <td class="p-3">
                  <div class="flex flex-col gap-1">
                    <a href="/quests/{quest.id}" class="reference-link">
                      {quest.name}
                    </a>
                    <QuestFlagBadges {quest} />
                    {#each quest.starts as npc (npc.id)}<span class="text-sm">
                        Start with <a
                          class="reference-link"
                          href="/npcs/{npc.id}"
                        >
                          {npc.name}
                        </a>
                      </span>{/each}
                  </div>
                </td>
                <td class="p-3">
                  {#if quest.objective_items.length > 0}
                    <div class="flex flex-wrap gap-x-3 gap-y-1">
                      {#each quest.objective_items as item, index (`${item.item_id}_${index}`)}
                        <span
                          class="inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          {#if item.item_id}
                            <ItemLink
                              variant="reference"
                              fallback={Package}
                              itemId={item.item_id}
                              itemName={item.item_name}
                              tooltipHtml={item.tooltip_html}
                              imageAvailable={data.itemIconPaths[item.item_id]}
                              quality={item.quality}
                            />
                          {:else}
                            <RedactedEntry kind="item" />
                          {/if}
                          <span class="text-muted-foreground">
                            ×{formatNumber(item.amount)}
                          </span>
                        </span>
                      {/each}
                    </div>
                  {:else if quest.potion_to_brew}
                    <span
                      class="inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      {#if quest.potion_to_brew.item_id}
                        <ItemLink
                          itemId={quest.potion_to_brew.item_id}
                          itemName={quest.potion_to_brew.item_name}
                          tooltipHtml={quest.potion_to_brew.tooltip_html}
                          imageAvailable={data.itemIconPaths[
                            quest.potion_to_brew.item_id
                          ]}
                          quality={quest.potion_to_brew.quality}
                          variant="reference"
                          fallback={Package}
                        />
                      {:else}
                        <RedactedEntry kind="item" />
                      {/if}
                      <span class="text-muted-foreground">
                        ×{formatNumber(quest.potion_to_brew.amount)}
                      </span>
                    </span>
                  {:else if quest.display_type === "Find" && quest.npc_to_find}
                    <EntityLink
                      href="/npcs/{quest.npc_to_find.npc_id}"
                      name={quest.npc_to_find.npc_name}
                      domain="npc"
                      entityId={quest.npc_to_find.npc_id}
                      imageKind="primary"
                      imageAvailable={data.npcImagePaths[
                        quest.npc_to_find.npc_id
                      ]}
                      variant="reference"
                      size={28}
                      fallback={User}
                    />
                  {:else}
                    <span class="text-muted-foreground">—</span>
                  {/if}
                </td>
                <td class="p-3">
                  <div class="flex flex-col gap-1">
                    {#if quest.reward_gold > 0}
                      <span class="text-amber-600 dark:text-amber-400">
                        {formatNumber(quest.reward_gold)} Gold
                      </span>
                    {/if}
                    {#each quest.reward_items as item (item.item_id)}
                      <ItemLink
                        variant="reference"
                        fallback={Package}
                        itemId={item.item_id}
                        itemName={item.item_name}
                        tooltipHtml={item.tooltip_html}
                        imageAvailable={data.itemIconPaths[item.item_id]}
                        quality={item.quality}
                      />
                    {/each}
                    {#if quest.reward_alchemy_skill > 0}
                      <span class="text-positive">
                        +{Math.round(quest.reward_alchemy_skill * 100)}% Alchemy
                      </span>
                    {/if}
                    {#if quest.reward_gold === 0 && quest.reward_items.length === 0 && quest.reward_alchemy_skill === 0}
                      <span class="text-muted-foreground">—</span>
                    {/if}
                  </div>
                </td>
                <td class="p-3 text-right">
                  {formatRecommendedLevel(
                    quest.level_recommended,
                    quest.veteran_level_recommended,
                  )}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ScrollRegion>
    </details>
  {/if}
</div>
