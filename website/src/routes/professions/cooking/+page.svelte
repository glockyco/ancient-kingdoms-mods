<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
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
    Raise Cooking to bake more dishes and improve your success with food. Find
    ingredients through <a class="reference-link" href="/professions/fishing">
      Fishing
    </a>
    and <a class="reference-link" href="/professions/herbalism">Herbalism</a>.
  </ProfessionHeader>
  <section
    id="how-it-works"
    class="max-w-2xl space-y-3 text-sm leading-relaxed"
  >
    <h2 class="text-xl font-semibold">Baking and food buffs</h2>
    <!-- Source: server-scripts/Player.cs:16438-16440,16464-16480,16503-16506,15364-15391 — baking checks output space, spends ingredients before success, and displays a burned result on failure without adding food. -->
    <p class="text-muted-foreground">
      <span class="block">Baking needs room for the food.</span>
      <span class="block">
        You spend ingredients before you know whether baking succeeds.
      </span>
      <span class="block">
        A failed bake shows burned food in the oven, but gives you no food.
      </span>
    </p>
    <!-- Source: server-scripts/FoodItem.cs:21-36 — eating food expires an existing buff in the same nonempty category before applying the new one. -->
    <p class="text-muted-foreground">
      Eating food replaces an active food buff in the same category instead of
      stacking with it.
    </p>
    <!-- Source: server-scripts/RegionalEvents.cs:RecordCooking; server-scripts/RegionalEventActivities.cs:IsCookingResult — a listed dish cooked at an oven in the requesting city advances its goal. -->
    <p class="text-muted-foreground">
      Cooking one of a city's listed dishes at an oven there counts toward that
      city's
      <a href="/mechanics/regional-events#invasions" class="reference-link">
        cooking request
      </a> while that regional event runs.
    </p>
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
</div>
