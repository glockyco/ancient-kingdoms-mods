<script lang="ts">
  import MapLink from "#lib/components/MapLink.svelte";
  import RecipePlanner from "#lib/components/RecipePlanner.svelte";
  import ArrowPackEvidence from "#lib/components/ArrowPackEvidence.svelte";
  import { formatNumber } from "#lib/utils/format.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import ObtainabilityTree from "#lib/components/ObtainabilityTree.svelte";
  import Hammer from "@lucide/svelte/icons/hammer";
  import FlaskConical from "@lucide/svelte/icons/flask-conical";
  import ChefHat from "@lucide/svelte/icons/chef-hat";
  import Package from "@lucide/svelte/icons/package";
  import Scroll from "@lucide/svelte/icons/scroll";
  import ListTree from "@lucide/svelte/icons/list-tree";
  let { data } = $props();

  let goal = $state<number | undefined>(1);
  let skill = $state(0);
  let planning = $state(false);
  let reserve = $state(false);
  let owned = $state<Record<string, number | undefined>>({});
  import { afterNavigate, snapshot } from "$app/navigation";
  // Owned counts stay in the history snapshot, not the URL, so a shared link
  // does not carry a player's inventory.
  snapshot({
    id: "recipe-budget",
    capture: () => ({
      planning,
      goal,
      skill,
      reserve,
      owned: $state.snapshot(owned),
    }),
    restore: (value) => {
      ({ planning, goal, skill, reserve, owned } = value);
    },
    reset: () => {
      planning = false;
      reset();
    },
  });
  afterNavigate(({ to, type }) => {
    if (to?.url.hash === "#materials") planning = true;
    if (type === "popstate") return;
    const raw = to?.url.searchParams.get("skill");
    if (raw && /^(?:100|[1-9]?[0-9])$/.test(raw)) {
      skill = Number(raw);
      planning = true;
    }
  });
  function reset() {
    goal = 1;
    skill = 0;
    reserve = false;
    owned = {};
  }
  function getRecipeIcon(type: string) {
    switch (type) {
      case "Alchemy":
        return FlaskConical;
      case "Cooking":
        return ChefHat;
      case "Scribing":
        return Scroll;
      default:
        return Hammer;
    }
  }

  function getTypeColor(type: string) {
    switch (type) {
      case "Alchemy":
        return "bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200";
      case "Cooking":
        return "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200";
      case "Scribing":
        return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200";
      default:
        return "bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-200";
    }
  }

  function formatStationType(station: string | null): string {
    if (!station) return "Unknown";
    const mapping: Record<string, string> = {
      cooking: "Cooking Oven",
      alchemy_table: "Alchemy Table",
      scribing_table: "Scribing Table",
      unknown: "Crafting Station",
    };
    return mapping[station] ?? station;
  }

  function formatTier(type: string, tier: number): string {
    if (type === "Scribing") {
      return `Mastery ${tier}%`;
    }
    const romanNumerals = ["I", "II", "III", "IV", "V"];
    return `Tier ${romanNumerals[tier] ?? tier}`;
  }

  const showTier = $derived(
    !data.recipe.arrow_batch &&
      (data.recipe.type !== "Scribing" || data.recipe.tier > 0),
  );

  const hasIngredients = $derived(
    data.obtainabilityTree.recipe &&
      data.obtainabilityTree.recipe.materials.length > 0,
  );

  const RecipeIcon = $derived(getRecipeIcon(data.recipe.type));
  const output = $derived(
    data.recipe.outputs.find((item) => item.item_id && item.amount !== null),
  );
</script>

<Seo
  title={data.title}
  description={data.description}
  path={`/recipes/${data.recipe.id}`}
/>

<div class="container mx-auto p-4 md:p-8 space-y-6 max-w-5xl">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Crafting Recipes", href: "/recipes" },
      { label: data.recipe.result_item_name },
    ]}
  />

  <div>
    <div class="flex items-center gap-3 flex-wrap">
      <div class="flex items-center gap-3 min-w-0">
        <RecipeIcon class="size-8 shrink-0 text-muted-foreground" />
        <h1 class="text-3xl font-bold text-balance">
          {data.recipe.result_item_name}
        </h1>
      </div>
      <span
        class="px-2 py-1 rounded text-sm font-medium {getTypeColor(
          data.recipe.type,
        )}"
      >
        {data.recipe.type}
      </span>
      {#if showTier}
        <span class="px-2 py-1 rounded text-sm font-medium bg-muted">
          {formatTier(data.recipe.type, data.recipe.tier)}
        </span>
      {/if}
    </div>
    <div class="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
      <span>
        Crafted at: {data.providers.length
          ? [...new Set(data.providers.map((provider) => provider.name))].join(
              ", ",
            )
          : formatStationType(data.recipe.station_type)}
      </span>
      {#if data.recipe.xp > 0}
        <span>
          XP: <MechanicsLink section="experience">
            {formatNumber(data.recipe.xp)}
          </MechanicsLink>
        </span>
      {/if}
    </div>
    {#if data.recipe.id === "pack_100_arrows"}
      <ArrowPackEvidence />
    {/if}
    {#if data.recipe.arrow_batch}
      <!-- Source: server-scripts/ArrowBatch.cs:Cost,Maximum; UICraftingStation.cs:Craft — the station asks for a quantity up to 999, one ore and one reagent per 100 arrows rounded up, and no Craft All. -->
      <p class="mt-2 text-sm text-muted-foreground">
        Upgrade up to 999 arrows at once. One of each listed ore or reagent
        covers up to 100 arrows. For 101 arrows, you need 2 of each. See <a
          href="/mechanics/crafting#arrows"
          class="reference-link"
        >
          how arrow upgrades work
        </a>.
      </p>
    {/if}
  </div>

  <section class="bg-muted/30 rounded-md border p-4 space-y-4">
    <h2 class="text-lg font-semibold flex items-center gap-2">
      <Package class="h-5 w-5 text-muted-foreground" />
      Recipe
    </h2>

    <div class="grid gap-4 lg:grid-cols-3">
      {#if data.recipe.taught_by_recipe_id && data.recipe.taught_by_recipe_name}
        <div>
          <div class="text-sm text-muted-foreground mb-1">Learn once</div>
          <ItemLink
            itemId={data.recipe.taught_by_recipe_id}
            itemName={data.recipe.taught_by_recipe_name}
            tooltipHtml={data.recipe.taught_by_recipe_tooltip_html}
            imageAvailable={data.recipe.taught_by_recipe_visual_public_path}
            quality={data.recipe.taught_by_recipe_quality}
            variant="reference"
            fallback={Package}
          />
        </div>
      {/if}

      {#if data.unlock}
        <p class="text-sm">
          Requires {#if data.unlock.quest}completion of <a
              class="reference-link"
              href="/quests/{data.unlock.quest.id}"
            >
              {data.unlock.quest.name}
            </a>{#if data.unlock.classes.length}
              {" · " + data.unlock.classes.join(", ")}{/if}{:else}an undisclosed
            quest{/if}
        </p>
      {/if}
      {#if hasIngredients}
        <div>
          <div class="text-sm text-muted-foreground mb-1">Requires</div>
          <div class="space-y-1">
            {#each data.obtainabilityTree.recipe?.materials ?? [] as mat, index (`${mat.item_id}_${index}`)}
              <div class="flex items-center gap-2">
                {#if mat.item_id}
                  <ItemLink
                    itemId={mat.item_id}
                    itemName={mat.item_name}
                    tooltipHtml={mat.tooltip_html}
                    imageAvailable={mat.visual_public_path}
                    quality={mat.quality}
                    variant="reference"
                    fallback={Package}
                  />
                {:else}
                  <span>{mat.item_name}</span>
                {/if}
                <span class="text-muted-foreground">
                  x{formatNumber(mat.amount)}
                </span>
              </div>
            {/each}
          </div>
        </div>
      {/if}

      {#if output}
        <div>
          <div class="text-sm text-muted-foreground mb-1">Creates</div>
          <div class="flex items-center gap-2">
            <ItemLink
              itemId={output.item_id}
              itemName={output.item_name}
              tooltipHtml={output.tooltip_html}
              imageAvailable={output.visual_public_path}
              quality={output.quality}
              variant="reference"
              fallback={Package}
            />
            {#if output.amount !== null && output.amount > 1}
              <span class="text-muted-foreground">
                x{formatNumber(output.amount)}
              </span>
            {/if}
          </div>
        </div>
      {/if}
    </div>
  </section>

  {#if hasIngredients && data.canPlan && output?.amount && data.recipe.outputs.length === 1}
    {#key data.recipe.id}<RecipePlanner
        bind:planning
        {data}
        {output}
        bind:goal
        bind:skill
        bind:reserve
        bind:owned
        {reset}
      />{/key}
  {/if}
  {#if data.providers.length && (data.recipe.type === "Alchemy" || data.recipe.type === "Cooking")}
    <details class="reference-disclosure px-5">
      <summary>
        {data.recipe.type === "Alchemy" ? "Alchemy tables" : "Cooking ovens"} ({data
          .providers.length})
      </summary>
      <ul class="grid md:grid-cols-2 gap-x-6 pb-3">
        {#each data.providers as station (station.id)}
          <li
            class="flex items-center justify-between gap-3 border-t py-2 text-sm"
          >
            <span>
              {station.zone_name ?? station.name}{#if station.sub_zone_name}
                · {station.sub_zone_name}{/if}
            </span>
            <MapLink
              compact
              entityId={station.id}
              entityType={data.recipe.type === "Alchemy"
                ? "alchemy_table"
                : "crafting_station"}
              name={station.zone_name ?? station.name}
            />
          </li>
        {/each}
      </ul>
    </details>
  {/if}
  {#if hasIngredients}
    <section class="bg-muted/30 rounded-md border p-4">
      <h2 class="text-lg font-semibold flex items-center gap-2 mb-4">
        <ListTree class="h-5 w-5 text-muted-foreground" />
        Sources for one batch
      </h2>

      <div class="bg-background rounded-md p-4 border overflow-x-auto">
        <div class="w-fit pr-2">
          <ObtainabilityTree node={data.obtainabilityTree} />
        </div>
      </div>
    </section>
  {/if}
</div>
