<script lang="ts">
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import ObtainabilityTree from "#lib/components/ObtainabilityTree.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import ChefHat from "@lucide/svelte/icons/chef-hat";
  import AchievementLink from "#lib/components/AchievementLink.svelte";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import CalculatorIcon from "@lucide/svelte/icons/calculator";
  import MapPin from "@lucide/svelte/icons/map-pin";
  import FlaskConical from "@lucide/svelte/icons/flask-conical";
  import { SvelteSet } from "svelte/reactivity";
  import {
    cookingSkillGainChancePercent,
    cookingSkillGainRange,
    cookingSuccessPercent,
  } from "#lib/utils/cooking.ts";
  import { Input } from "#lib/components/ui/input/index.ts";

  let { data } = $props();

  let expandedRecipes = new SvelteSet<string>();

  function toggleRecipe(recipeId: string) {
    if (expandedRecipes.has(recipeId)) {
      expandedRecipes.delete(recipeId);
    } else {
      expandedRecipes.add(recipeId);
    }
  }

  function hasIngredients(recipe: (typeof data.recipes)[0]): boolean {
    return (
      !!recipe.obtainabilityTree.recipe &&
      recipe.obtainabilityTree.recipe.materials.length > 0
    );
  }

  function handleCellKeydown(e: KeyboardEvent, recipeId: string) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleRecipe(recipeId);
    }
  }

  function cellProps(canExpand: boolean, recipeId: string, extraClass = "") {
    return {
      class:
        `p-3 border-t ${canExpand ? "cursor-pointer" : ""} ${extraClass}`.trim(),
      role: canExpand ? ("button" as const) : undefined,
      tabindex: canExpand ? 0 : undefined,
      onclick: () => canExpand && toggleRecipe(recipeId),
      onkeydown: (e: KeyboardEvent) =>
        canExpand && handleCellKeydown(e, recipeId),
    };
  }

  // Skill level state (0-100%)
  let skillLevel = $state(0);

  // Recipe list filters
  let nameFilter = $state("");
  let tierFilter = new SvelteSet<number>();

  function toggleTier(tier: number) {
    if (tierFilter.has(tier)) {
      tierFilter.delete(tier);
    } else {
      tierFilter.add(tier);
    }
  }

  const tiersPresent = $derived(
    [...new Set(data.recipes.map((r) => r.result_quality))].sort(
      (a, b) => a - b,
    ),
  );

  const filteredRecipes = $derived(
    data.recipes.filter((recipe) => {
      const matchesName = recipe.result_item_name
        .toLowerCase()
        .includes(nameFilter.trim().toLowerCase());
      const matchesTier =
        tierFilter.size === 0 || tierFilter.has(recipe.result_quality);
      return matchesName && matchesTier;
    }),
  );

  const recipeCountLabel = $derived(
    filteredRecipes.length === data.recipes.length
      ? formatNumber(data.recipes.length)
      : `${formatNumber(filteredRecipes.length)} of ${formatNumber(data.recipes.length)}`,
  );

  // Roman numerals for tier display
  const romanNumerals = ["I", "II", "III", "IV", "V"];

  // Create a map of tier -> recipe count
  const recipeCountMap = $derived(
    new Map(data.recipeCounts.map((rc) => [rc.tier, rc.count])),
  );

  // Create a map of tier -> XP
  const xpByTierMap = $derived(
    new Map(data.xpByTier.map((tx) => [tx.tier, tx.xp])),
  );

  function getSuccessChanceColor(chance: number): string {
    if (chance >= 100) return "text-green-500";
    if (chance >= 75) return "text-lime-500";
    if (chance >= 50) return "text-yellow-500";
    if (chance >= 25) return "text-orange-500";
    return "text-red-500";
  }
</script>

<Seo
  title={`${data.profession.name} - Ancient Kingdoms`}
  description={`${data.profession.description} View all food recipes you can cook with the Cooking skill.`}
  path="/professions/cooking"
/>

<div class="container mx-auto max-w-6xl space-y-10 p-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Professions", href: "/professions" },
      { label: data.profession.name },
    ]}
  />

  <!-- Header -->
  <div class="flex items-start gap-4">
    <div
      class="w-16 h-16 rounded-lg bg-muted flex items-center justify-center shrink-0"
    >
      <ChefHat class="h-8 w-8 text-orange-500 dark:text-orange-400" />
    </div>
    <div>
      <div class="flex items-center gap-2">
        <h1 class="text-3xl font-bold">{data.profession.name}</h1>
        <span
          class="px-2 py-0.5 text-xs rounded-full bg-muted text-orange-500 dark:text-orange-400 font-medium"
        >
          Crafting
        </span>
      </div>
      <p class="text-muted-foreground mt-1">{data.profession.description}</p>

      <div class="flex items-center gap-4 mt-3 text-muted-foreground">
        <span>Max. Level: {data.profession.max_level}%</span>
        {#if data.profession.achievement_id}
          <AchievementLink
            achievementId={data.profession.achievement_id}
            achievementName={data.profession.achievement_name}
          />
        {/if}
      </div>
    </div>
  </div>

  <section id="how-it-works" class="rounded-lg border p-5 space-y-3">
    <h2 class="text-xl font-semibold">How Cooking Works</h2>
    <!-- Source: server-scripts/Player.cs:16351-16353,16377-16393,16416-16419,15277-15304 — baking checks output space, spends ingredients before success, and displays a burned result on failure without adding food. -->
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
      <a
        href="/mechanics/regional-events#invasions"
        class="text-blue-600 hover:underline dark:text-blue-400"
      >
        cooking request
      </a> while that regional event runs.
    </p>
  </section>

  <!-- Station Locations -->
  {#if data.locations.length > 0}
    <section class="space-y-4">
      <h2 class="text-xl font-semibold flex items-center gap-2">
        <MapPin class="h-5 w-5 text-emerald-500" />
        Cooking Oven Locations ({formatNumber(data.locations.length)})
      </h2>
      <div class="rounded-lg border overflow-x-auto">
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
                  <a
                    href="/zones/{location.zone_id}"
                    class="text-blue-600 dark:text-blue-400 hover:underline"
                  >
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
      </div>
    </section>
  {/if}

  <!-- Calculator -->
  <section class="space-y-4">
    <h2 class="text-xl font-semibold flex items-center gap-2">
      <CalculatorIcon class="h-5 w-5 text-cyan-500" />
      Calculator
    </h2>
    <div
      class="rounded-lg border p-3 flex flex-wrap items-center gap-x-6 gap-y-2"
    >
      <div class="flex items-center gap-3">
        <label for="skill-slider" class="shrink-0">Cooking Skill:</label>
        <input
          id="skill-slider"
          type="range"
          min="0"
          max="100"
          step="1"
          bind:value={skillLevel}
          class="w-32 h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
        />
        <span class="font-mono w-12">{skillLevel}%</span>
      </div>
      <div class="flex items-center gap-2 text-muted-foreground">
        <span>Skill Gain Chance:</span>
        <span class="font-mono text-foreground">
          {cookingSkillGainChancePercent(skillLevel).toFixed(0)}%
        </span>
        <span class="text-xs">(per success)</span>
      </div>
    </div>
    <div class="rounded-lg border overflow-x-auto">
      <div
        class="grid whitespace-nowrap"
        style="grid-template-columns: repeat(5, 1fr);"
      >
        <div class="bg-muted/50 p-3 font-medium">Tier</div>
        <div class="bg-muted/50 p-3 font-medium">Success</div>
        <div class="bg-muted/50 p-3 font-medium">Skill Gain</div>
        <div class="bg-muted/50 p-3 font-medium text-right">XP</div>
        <div class="bg-muted/50 p-3 font-medium text-right">Recipes</div>
        {#each [0, 1, 2, 3, 4] as tier (tier)}
          {@const successChance = cookingSuccessPercent(tier, skillLevel, true)}
          {@const skillGain = cookingSkillGainRange(tier, skillLevel, true)}
          {@const recipeCount = recipeCountMap.get(tier) ?? 0}
          {@const xp = xpByTierMap.get(tier)}
          <div class="p-3 font-medium border-t">{romanNumerals[tier]}</div>
          <div class="p-3 border-t">
            {#if successChance === 0}
              <span class="text-muted-foreground">—</span>
            {:else}
              <span class="font-mono {getSuccessChanceColor(successChance)}">
                {successChance.toFixed(0)}%
              </span>
            {/if}
          </div>
          <div class="p-3 border-t">
            {#if skillGain}
              <span class="font-mono">
                {formatRange(
                  `${skillGain.min.toFixed(2)}%`,
                  `${skillGain.max.toFixed(2)}%`,
                )}
              </span>
            {:else}
              <span class="text-muted-foreground">—</span>
            {/if}
          </div>
          <div class="p-3 text-right border-t">
            {#if xp}
              <MechanicsLink section="experience">
                {formatNumber(xp)}
              </MechanicsLink>
            {:else}
              <span class="text-muted-foreground">—</span>
            {/if}
          </div>
          <div class="p-3 text-right border-t">{formatNumber(recipeCount)}</div>
        {/each}
      </div>
    </div>
  </section>

  <!-- Recipes Table -->
  <section class="space-y-4">
    <h2 class="text-xl font-semibold flex items-center gap-2">
      <FlaskConical class="h-5 w-5 text-purple-500" />
      Recipes ({recipeCountLabel})
    </h2>
    <div class="flex flex-wrap items-center gap-3">
      <Input
        type="search"
        placeholder="Filter by name…"
        bind:value={nameFilter}
        class="max-w-xs"
      />
      {#if tiersPresent.length > 1}
        <div class="flex flex-wrap items-center gap-1">
          {#each tiersPresent as tier (tier)}
            <button
              type="button"
              onclick={() => toggleTier(tier)}
              aria-pressed={tierFilter.has(tier)}
              class="rounded px-2 py-1 text-xs font-medium transition-colors {tierFilter.has(
                tier,
              )
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted/50 hover:bg-muted'}"
            >
              Tier {romanNumerals[tier] ?? tier}
            </button>
          {/each}
        </div>
      {/if}
    </div>
    <div class="rounded-lg border overflow-x-auto">
      <div
        class="grid whitespace-nowrap"
        style="grid-template-columns: 1fr 2fr 4fr 1fr 2fr;"
      >
        <div class="bg-muted/50 p-3 font-medium">Tier</div>
        <div class="bg-muted/50 p-3 font-medium">Output</div>
        <div class="bg-muted/50 p-3 font-medium">Ingredients</div>
        <div class="bg-muted/50 p-3 font-medium">Success</div>
        <div class="bg-muted/50 p-3 font-medium">Skill Gain</div>
        {#each filteredRecipes as recipe (recipe.id)}
          {@const isFood = recipe.result_item_type === "food"}
          {@const successChance = cookingSuccessPercent(
            recipe.result_quality,
            skillLevel,
            isFood,
          )}
          {@const skillGain = cookingSkillGainRange(
            recipe.result_quality,
            skillLevel,
            isFood,
          )}
          {@const isExpanded = expandedRecipes.has(recipe.id)}
          {@const canExpand = hasIngredients(recipe)}
          <div {...cellProps(canExpand, recipe.id, "font-medium")}>
            <div class="flex items-center gap-1">
              {#if canExpand}
                <button
                  class="p-0.5 rounded hover:bg-muted transition-colors"
                  aria-label="{recipe.result_item_name} ingredients"
                  aria-expanded={isExpanded}
                >
                  {#if isExpanded}
                    <ChevronDown class="h-4 w-4 text-muted-foreground" />
                  {:else}
                    <ChevronRight class="h-4 w-4 text-muted-foreground" />
                  {/if}
                </button>
              {:else}
                <span class="w-5"></span>
              {/if}
              {romanNumerals[recipe.result_quality] ?? recipe.result_quality}
            </div>
          </div>
          <div {...cellProps(canExpand, recipe.id)}>
            <ItemLink
              variant="reference"
              fallback={Package}
              itemId={recipe.result_item_id}
              itemName={recipe.result_item_name}
              tooltipHtml={recipe.result_tooltip_html}
              imageAvailable={recipe.obtainabilityTree.visual_public_path}
              quality={recipe.obtainabilityTree.quality}
            />
          </div>
          <div {...cellProps(canExpand, recipe.id)}>
            {#if recipe.obtainabilityTree.recipe?.materials}
              <div class="flex gap-3">
                {#each recipe.obtainabilityTree.recipe.materials as mat (mat.item_id)}
                  <span class="inline-flex items-center gap-1">
                    <ItemLink
                      variant="reference"
                      fallback={Package}
                      itemId={mat.item_id}
                      itemName={mat.item_name}
                      tooltipHtml={mat.tooltip_html}
                      imageAvailable={mat.visual_public_path}
                      quality={mat.quality}
                    />
                    <span class="text-muted-foreground">
                      ×{formatNumber(mat.amount)}
                    </span>
                  </span>
                {/each}
              </div>
            {:else}
              <span class="text-muted-foreground">—</span>
            {/if}
          </div>
          <div {...cellProps(canExpand, recipe.id)}>
            {#if successChance === 0}
              <span class="text-muted-foreground">—</span>
            {:else}
              <span class="font-mono {getSuccessChanceColor(successChance)}">
                {successChance.toFixed(0)}%
              </span>
            {/if}
          </div>
          <div {...cellProps(canExpand, recipe.id)}>
            {#if skillGain}
              <span class="font-mono">
                {formatRange(
                  `${skillGain.min.toFixed(2)}%`,
                  `${skillGain.max.toFixed(2)}%`,
                )}
              </span>
            {:else}
              <span class="text-muted-foreground">—</span>
            {/if}
          </div>
          {#if isExpanded && canExpand}
            <div class="bg-muted/20 p-4" style="grid-column: 1 / -1;">
              <div class="text-muted-foreground mb-2">
                How to Obtain Ingredients:
              </div>
              <div class="bg-background rounded-md p-3 border overflow-x-auto">
                <ObtainabilityTree
                  node={recipe.obtainabilityTree}
                  defaultExpanded={true}
                  hideRootLink={true}
                />
              </div>
            </div>
          {/if}
        {/each}
        {#if filteredRecipes.length === 0}
          <div class="text-muted-foreground p-3" style="grid-column: 1 / -1;">
            No recipes match your filters.
          </div>
        {/if}
      </div>
    </div>
  </section>
</div>
