<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import GuideColumns from "#lib/components/professions/GuideColumns.svelte";
  import ProfessionGuide from "#lib/components/professions/ProfessionGuide.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import ChefHat from "@lucide/svelte/icons/chef-hat";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import RecipeBook from "#lib/components/professions/RecipeBook.svelte";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  let { data } = $props();
</script>

<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description="Compare food buffs, Cooking success, fish and plant ingredients and oven locations."
  path="/professions/cooking"
/>

<ProfessionGuide name={data.profession.name}>
  <ProfessionHeader
    profession={data.profession}
    icon={ChefHat}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[
      { id: "how-it-works", label: "Baking" },
      { id: "calculator", label: "Calculator" },
      { id: "recipes", label: "Recipes" },
      { id: "locations", label: "Ovens" },
    ]}
  >
    Cook meals and drinks for temporary bonuses. You can have one food buff and
    one drink buff at a time.
  </ProfessionHeader>
  <section id="how-it-works" class="space-y-4">
    <h2 class="text-xl font-semibold">Cooking at an oven</h2>
    <GuideColumns>
      <!-- Source: server-scripts/Player.cs:16438-16440,16464-16480,16503-16506,15364-15391 — baking checks output space, spends ingredients before success, and displays a burned result on failure without adding food. -->
      <p>
        Leave room in your inventory for the finished dish. If it burns, you
        lose all the ingredients. Tier I dishes never burn. Tier II dishes stop
        burning at 30% Cooking.
      </p>
      <!-- Source: server-scripts/FoodItem.cs:21-36 — eating food expires an existing buff in the same nonempty category before applying the new one. -->
      <p>
        A second meal replaces your food buff. A second drink replaces your
        drink buff.
      </p>
      <!-- Source: server-scripts/RegionalEvents.cs:RecordCooking,NearActivity; server-scripts/RegionalEventActivities.cs:IsCookingResult — a listed dish cooked at an oven in the requesting city advances its goal. -->
      <p>
        For a <a
          class="reference-link"
          href="/mechanics/regional-events#invasions"
        >
          city cooking request
        </a>, bake a listed dish in the requesting city. Stay within 2.5 yd of
        the oven.
      </p>
    </GuideColumns>
  </section>

  <RecipeBook book={data.book} kind="cooking" />
  {#if data.locations.length > 0}
    <details class="border-t" id="locations">
      <summary class="cursor-pointer py-4 text-lg font-semibold">
        Cooking ovens ({formatNumber(data.locations.length)})
      </summary><ScrollRegion label="Cooking ovens">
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
                    entityType="crafting_station"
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
</ProfessionGuide>
