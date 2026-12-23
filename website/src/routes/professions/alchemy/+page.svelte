<script lang="ts">
  import ProfessionTable from "#lib/components/professions/ProfessionTable.svelte";
  import CharacterLink from "#lib/components/professions/CharacterLink.svelte";
  import StationLocations from "#lib/components/professions/StationLocations.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import { formatRecommendedLevel } from "#lib/utils/quests.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import GuideColumns from "#lib/components/professions/GuideColumns.svelte";
  import ProfessionGuide from "#lib/components/professions/ProfessionGuide.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import RedactedEntry from "#lib/components/RedactedEntry.svelte";
  import Package from "@lucide/svelte/icons/package";
  import User from "@lucide/svelte/icons/user";
  import QuestTypeBadge from "#lib/components/QuestTypeBadge.svelte";
  import QuestFlagBadges from "#lib/components/QuestFlagBadges.svelte";
  import FlaskConical from "@lucide/svelte/icons/flask-conical";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import RecipeBook from "#lib/components/professions/RecipeBook.svelte";
  let { data } = $props();
</script>

<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description="Compare potions and elixirs by effect, ingredients and brewing chance. Find recipes, quests and alchemy tables."
  path="/professions/alchemy"
/>

<ProfessionGuide name={data.profession.name}>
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
    Brew potions and elixirs to restore health, mana or rage, raise attributes
    and resist damage. Some brews also increase movement speed or combat XP.
  </ProfessionHeader>
  <section id="how-it-works" class="space-y-4">
    <h2 class="text-xl font-semibold">Learning recipes and brewing</h2>
    <GuideColumns>
      <!-- Source: server-scripts/uMMORPG.Scripts.ScriptableItems/RecipeItem.cs:10-27 — a known recipe cannot be learned again; learning consumes one recipe item. -->
      <p>
        Learning a recipe consumes one copy. Tier II brews have a 40% success
        chance at 0% Alchemy and always succeed at 30%.
      </p>
      <!-- Source: server-scripts/Player.cs:16132-16143,16156-16176 — brewing requires a learned recipe, output space, and at least 10% success chance; ingredients are consumed before the roll. -->
      <p>
        At an alchemy table, you need room for the finished item and at least a
        10% chance of success. A failed brew costs all the ingredients.
      </p>
    </GuideColumns>
  </section>

  <RecipeBook book={data.book} kind="alchemy" />
  {#if data.locations.length > 0}
    <details class="border-t" id="locations">
      <summary class="cursor-pointer py-4 text-lg font-semibold">
        Alchemy tables ({formatNumber(data.locations.length)})
      </summary><StationLocations
        label="Alchemy tables"
        locations={data.locations}
        entityType="alchemy_table"
      />
    </details>
  {/if}

  <!-- Quest Line -->
  {#if data.quests.length > 0}
    <details class="border-t" id="quests">
      <summary class="cursor-pointer py-4 text-lg font-semibold">
        The Alchemist Apprentice ({formatNumber(data.quests.length)})
      </summary><ProfessionTable label="The Alchemist Apprentice">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="p-3 text-left font-medium">Quest</th>
              <th class="text-left p-3 font-medium">Objective</th>
              <th class="text-left p-3 font-medium">Rewards</th>
              <th class="text-right p-3 font-medium">Level</th>
            </tr>
          </thead>
          <tbody>
            {#each data.quests as quest, i (quest.id)}
              <tr class="border-t hover:bg-muted/30">
                <td class="p-3">
                  <div class="mb-1.5 flex items-center gap-2">
                    <span class="tabular-nums text-muted-foreground">
                      #{i + 1}
                    </span><QuestTypeBadge type={quest.display_type} />
                  </div>
                  <div class="flex flex-col gap-1">
                    <a href="/quests/{quest.id}" class="reference-link">
                      {quest.name}
                    </a>
                    <QuestFlagBadges {quest} />
                    {#each quest.starts as npc (npc.id)}<div
                        class="flex items-center flex-wrap gap-2 text-sm"
                      >
                        <span class="text-muted-foreground">
                          Start with
                        </span><CharacterLink
                          domain="npc"
                          id={npc.id}
                          name={npc.name}
                          portraits={data.npcImagePaths}
                        />
                      </div>{/each}
                  </div>
                </td>
                <td data-label="Objective" class="p-3">
                  {#if quest.objective_items.length > 0}
                    <div class="flex flex-wrap gap-x-3 gap-y-1">
                      {#each quest.objective_items as item, index (`${item.item_id}_${index}`)}
                        <span class="inline-flex items-center gap-1">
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
                    <span class="inline-flex items-center gap-1">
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
                <td data-label="Rewards" class="p-3">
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
                <td data-label="Level" class="p-3 text-right">
                  {formatRecommendedLevel(
                    quest.level_recommended,
                    quest.veteran_level_recommended,
                  )}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ProfessionTable>
    </details>
  {/if}
</ProfessionGuide>
