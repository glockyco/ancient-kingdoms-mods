<script lang="ts">
  import FoldSummary from "#lib/components/page/FoldSummary.svelte";
  import SectionHeading from "#lib/components/page/SectionHeading.svelte";
  import StationLocations from "#lib/components/professions/StationLocations.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import GuideColumns from "#lib/components/professions/GuideColumns.svelte";
  import ProfessionGuide from "#lib/components/professions/ProfessionGuide.svelte";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import RecipeBook from "#lib/components/professions/RecipeBook.svelte";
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
    <SectionHeading topic="cooking">Cooking at an Oven</SectionHeading>
    <GuideColumns>
      <!-- Source: server-scripts/Player.cs:UserCode_CmdCraftItem__NetworkIdentity__Int32,UserCode_TargetRpcCraftItem__String__Boolean — baking checks output space, spends ingredients before success, and displays a burned result on failure without adding food. -->
      <p>
        Leave room in your inventory for the finished dish. If it burns, you
        lose all the ingredients. Tier I dishes never burn. Tier II dishes stop
        burning at 30% Cooking.
      </p>
      <!-- Source: server-scripts/FoodItem.cs:Use — eating food expires an existing buff in the same nonempty category before applying the new one. -->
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
      <FoldSummary topic="place">
        Cooking Ovens ({formatNumber(data.locations.length)})
      </FoldSummary><StationLocations
        label="Cooking Ovens"
        locations={data.locations}
        entityType="crafting_station"
      />
    </details>
  {/if}
</ProfessionGuide>
