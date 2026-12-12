<script lang="ts">
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import { iround } from "#lib/calculation/unity-math.ts";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import ObtainabilityTree from "#lib/components/ObtainabilityTree.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import Scroll from "@lucide/svelte/icons/scroll";
  import AchievementLink from "#lib/components/AchievementLink.svelte";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import CalculatorIcon from "@lucide/svelte/icons/calculator";
  import MapPin from "@lucide/svelte/icons/map-pin";
  import { SvelteSet } from "svelte/reactivity";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  let expandedRecipes = new SvelteSet<string>();

  // Skill level state (0–100%)
  let skillLevel = $state(0);

  const selectedScrollRank = $derived(getScrollRank(20));

  function toggleRecipe(recipeId: string) {
    if (expandedRecipes.has(recipeId)) {
      expandedRecipes.delete(recipeId);
    } else {
      expandedRecipes.add(recipeId);
    }
  }

  function isInteractiveEvent(e: Event): boolean {
    const target = e.target as HTMLElement | null;
    if (!target) return false;
    const interactive = target.closest("a, button, [role='button']");
    return !!interactive && interactive !== e.currentTarget;
  }

  function handleRecipeKeydown(e: KeyboardEvent, recipeId: string) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleRecipe(recipeId);
    }
  }

  function hasIngredients(recipe: (typeof data.recipes)[number]): boolean {
    return (
      !!recipe.obtainabilityTree.recipe &&
      recipe.obtainabilityTree.recipe.materials.length > 0
    );
  }

  // Source: server-scripts/Player.cs:UserCode_CmdMakePotion__Int32 — isScribingTable craft path
  // Source: server-scripts/ScrollItem.cs:110-126 — scroll use path
  // Both paths share the same gain chance:
  //   Mathf.Lerp(0.9, 0.02, scrollMasteryLevel^2) > Random.value, only while level < 1.
  function getMasteryGainChance(): number {
    const skill = skillLevel / 100;
    if (skill >= 1) return 0;
    const t = skill * skill;
    return (0.9 + (0.02 - 0.9) * t) * 100;
  }

  // Source: server-scripts/Player.cs:UserCode_CmdMakePotion__Int32 — crafting: Random.Range(5, 10) / 10000f
  // Source: server-scripts/ScrollItem.cs:112 — use: Random.Range(10, 20) / 10000f
  const CRAFT_MASTERY_GAIN_MIN = 0.05;
  const CRAFT_MASTERY_GAIN_MAX = 0.09;
  const USE_MASTERY_GAIN_MIN = 0.1;
  const USE_MASTERY_GAIN_MAX = 0.19;

  function getScrollRank(maxLevel: number): number {
    if (maxLevel <= 1) return 1;
    return Math.min(maxLevel, Math.max(1, iround(skillLevel / 5)));
  }

  function formatSkillType(skillType: string): string {
    const labels: Record<string, string> = {
      area_damage: "Area damage",
      target_projectile: "Targeted projectile",
      target_buff: "Targeted buff",
      target_debuff: "Targeted debuff",
      target_heal: "Targeted heal",
    };

    return labels[skillType] ?? skillType.replace(/_/g, " ");
  }

  function formatScalingSummary(
    scroll: Pick<
      (typeof data.recipes)[number],
      "scaling_labels" | "skill_max_level"
    >,
  ): string {
    if (scroll.skill_max_level <= 1) return "";
    if (scroll.scaling_labels.length === 0) return "See skill details";
    return scroll.scaling_labels.join(", ");
  }
</script>

<Seo
  title={`${data.profession.name} - Ancient Kingdoms`}
  description={`${data.profession.description} View scroll recipes, Scribing Table locations, rank scaling, and Scroll Mastery gains.`}
  path="/professions/scroll_mastery"
/>

<div class="container mx-auto max-w-6xl space-y-10 p-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Professions", href: "/professions" },
      { label: data.profession.name },
    ]}
  />

  <section class="rounded-lg border p-6 md:p-8">
    <div class="flex flex-wrap items-start gap-4">
      <div class="rounded-lg bg-purple-500/10 p-3">
        <Scroll class="h-7 w-7 text-purple-500 dark:text-purple-400" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-3xl font-bold tracking-tight md:text-4xl">
            {data.profession.name}
          </h1>
        </div>
        <p class="mt-2 max-w-3xl text-muted-foreground">
          Craft scrolls and raise Scroll Mastery to strengthen their effects.
        </p>
      </div>
    </div>

    <div class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.craftable_scroll_count)}
        </div>
        <div class="text-sm text-muted-foreground">Craftable Scrolls</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.scaling_scroll_count)}
        </div>
        <div class="text-sm text-muted-foreground">Scaling Scrolls</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.fixed_rank_scroll_count)}
        </div>
        <div class="text-sm text-muted-foreground">Fixed-Rank Scrolls</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold">
          {formatNumber(data.stats.scribing_table_count)}
        </div>
        <div class="text-sm text-muted-foreground">Scribing Tables</div>
      </div>
    </div>
  </section>

  <section id="how-it-works" class="rounded-lg border p-5">
    <h2 class="text-xl font-semibold">Scrolls and Scroll Mastery</h2>

    <div class="mt-4 divide-y">
      <div class="grid gap-3 py-4 first:pt-0 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">1</div>
        <div>
          <div>
            Find a
            <a
              href="#scribing-tables"
              class="text-blue-600 hover:underline dark:text-blue-400"
            >
              Scribing Table
            </a>.
          </div>
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            Craft scrolls from recipes at a Scribing Table.
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">2</div>
        <div>
          <div>Craft scrolls.</div>
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            <!-- Source: server-scripts/Player.cs:16069-16089,16128-16133; server-scripts/Utils.cs:GetSuccessProbAlchemy; website/data/compendium.db:scribing_recipes — listed level-zero recipes succeed at 100%, grant player level × 100 XP, and double-XP doubles that XP. -->
            All current scroll recipes have 100% crafting success chance. Crafting
            grants
            <MechanicsLink section="experience#scribing-xp">
              Player Level × 100 XP
            </MechanicsLink>. A double-XP effect doubles this crafting XP.
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">3</div>
        <div>
          <div>Use scrolls.</div>
          <!-- Source: server-scripts/ScrollItem.cs:UseAfterCast — a valid scroll casts its skill at rank RoundToInt(scrollMasteryLevel × 20), clamped between 1 and the skill's maximum rank, and consumes one charge unless infiniteCharges is set. -->
          <!-- Source: server-scripts/ScrollItem.cs:127 — RoundToInt rounds an exact half to the even rank. -->
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            Scrolls cast skills without teaching them. Scaling scrolls cast at
            one rank per 5% Scroll Mastery, rounded, from rank 1 up to the
            skill's highest rank. At 37% Scroll Mastery, they cast at rank 7.
            Exact halves go to the even rank, so 12.5% Scroll Mastery casts at
            rank 2. Fixed scrolls cast at rank 1. Successful completion consumes
            one charge unless the scroll has infinite charges. Mastery gains
            also occur on completion.
          </p>
          <!-- Source: server-scripts/PlayerInventory.cs:StartScrollCast,UpdateScrollCast; server-scripts/ScrollItem.cs:13,39-138 — instant-use scrolls apply after the usual checks without a cast or cast sound and preserve the current skill cast. Other scrolls take 1 second and apply effects, cooldown and charges only on successful completion. -->
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            Most scrolls take 1 second to cast. A few, such as fireworks, work
            instantly. An interrupted scroll uses no charge and starts no
            cooldown. See <MechanicsLink section="inventory#scroll-casting">
              scroll casting and interruptions
            </MechanicsLink>.
          </p>
        </div>
      </div>

      <div class="grid gap-3 py-4 last:pb-0 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">4</div>
        <div>
          <div>Gain Scroll Mastery.</div>
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            Crafting a scroll or using a scroll can raise Scroll Mastery. Both
            use the same gain chance, but using a scroll grants more mastery.
          </p>
          <p
            class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm leading-6 text-muted-foreground"
          >
            <span>Max. Level: {data.profession.max_level}%</span>
            {#if data.profession.achievement_id}
              <AchievementLink
                achievementId={data.profession.achievement_id}
                achievementName={data.profession.achievement_name}
              />
            {/if}
          </p>
        </div>
      </div>
    </div>
  </section>

  <section id="calculator" class="space-y-4">
    <h2 class="flex items-center gap-2 text-xl font-semibold">
      <CalculatorIcon class="h-5 w-5 text-cyan-500" />
      Scroll Mastery Calculator
    </h2>

    <div class="rounded-lg border bg-muted/15 p-4">
      <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label for="scroll-mastery-slider" class="shrink-0">
          Scroll Mastery
        </label>
        <input
          id="scroll-mastery-slider"
          type="range"
          min="0"
          max="100"
          step="1"
          bind:value={skillLevel}
          class="h-2 w-48 cursor-pointer appearance-none rounded-lg bg-muted accent-primary"
        />
        <span class="w-14 font-mono">{skillLevel}%</span>
      </div>

      <div class="mt-4 grid gap-3 sm:grid-cols-3">
        <div class="rounded-lg border bg-background p-3">
          <div class="text-sm text-muted-foreground">Scaling Scroll Rank</div>
          <div class="text-xl font-semibold">{selectedScrollRank}</div>
        </div>
        <div class="rounded-lg border bg-background p-3">
          <div class="text-sm text-muted-foreground">
            Gain Chance per Craft/Use
          </div>
          <div class="text-xl font-semibold">
            {getMasteryGainChance().toFixed(0)}%
          </div>
        </div>
        <div class="rounded-lg border bg-background p-3">
          <div class="text-sm text-muted-foreground">
            Gain Amount per Increase
          </div>
          <div class="text-sm leading-6">
            <!-- Source: server-scripts/Player.cs:16092; server-scripts/ScrollItem.cs:110 — crafting and use stop granting Scroll Mastery at the cap. -->
            {#if skillLevel >= 100}
              <div>No further skill gain</div>
            {:else}
              <div>
                Craft: {formatRange(
                  `${CRAFT_MASTERY_GAIN_MIN.toFixed(2)}%`,
                  `${CRAFT_MASTERY_GAIN_MAX.toFixed(2)}%`,
                )}
              </div>
              <div>
                Use: {formatRange(
                  `${USE_MASTERY_GAIN_MIN.toFixed(2)}%`,
                  `${USE_MASTERY_GAIN_MAX.toFixed(2)}%`,
                )}
              </div>
            {/if}
          </div>
        </div>
      </div>
    </div>
  </section>

  <section id="craftable-scrolls" class="space-y-4">
    <div>
      <h2 class="flex items-center gap-2 text-xl font-semibold">
        <Scroll class="h-5 w-5 text-purple-500" />
        Craftable Scrolls ({formatNumber(data.recipes.length)})
      </h2>
    </div>

    <div class="overflow-hidden rounded-lg border">
      <div class="overflow-x-auto">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="p-3 text-left font-medium">Scroll</th>
              <th class="p-3 text-left font-medium">Ingredients</th>
              <th class="p-3 text-left font-medium">Casts</th>
              <th class="p-3 text-left font-medium">Scaling</th>
            </tr>
          </thead>
          <tbody>
            {#each data.recipes as recipe (recipe.recipe_id)}
              {@const canExpand = hasIngredients(recipe)}
              {@const isExpanded = expandedRecipes.has(recipe.recipe_id)}
              <tr
                class="border-t hover:bg-muted/25 {canExpand
                  ? 'cursor-pointer'
                  : ''}"
                role={canExpand ? "button" : undefined}
                tabindex={canExpand ? 0 : undefined}
                onclick={(e) => {
                  if (!canExpand || isInteractiveEvent(e)) return;
                  toggleRecipe(recipe.recipe_id);
                }}
                onkeydown={(e) => {
                  if (!canExpand || isInteractiveEvent(e)) return;
                  handleRecipeKeydown(e, recipe.recipe_id);
                }}
              >
                <td class="p-3">
                  <div class="flex items-center gap-1">
                    {#if canExpand}
                      <button
                        type="button"
                        class="rounded p-0.5 transition-colors hover:bg-muted"
                        aria-label="{recipe.item_name} ingredients"
                        aria-expanded={isExpanded}
                        onclick={(e) => {
                          e.stopPropagation();
                          toggleRecipe(recipe.recipe_id);
                        }}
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
                    <ItemLink
                      variant="reference"
                      fallback={Package}
                      itemId={recipe.item_id}
                      itemName={recipe.item_name}
                      tooltipHtml={recipe.tooltip_html}
                      imageAvailable={recipe.obtainabilityTree
                        .visual_public_path}
                      quality={recipe.quality}
                    />
                  </div>
                </td>
                <td class="p-3">
                  {#if recipe.obtainabilityTree.recipe?.materials}
                    <div
                      class="flex flex-col gap-1 2xl:flex-row 2xl:flex-wrap 2xl:gap-x-3 2xl:gap-y-1"
                    >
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
                </td>
                <td class="p-3">
                  <a
                    href="/skills/{recipe.skill_id}"
                    class="text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {recipe.skill_name}
                  </a>
                  <div class="text-sm text-muted-foreground">
                    {formatSkillType(recipe.skill_type)}
                  </div>
                </td>
                <td class="p-3">
                  {#if formatScalingSummary(recipe)}
                    {formatScalingSummary(recipe)}
                  {:else}
                    <span class="text-muted-foreground">—</span>
                  {/if}
                </td>
              </tr>
              {#if isExpanded && canExpand}
                <tr class="border-t bg-muted/20">
                  <td class="p-4" colspan="4">
                    <div class="mb-2 text-muted-foreground">
                      How to Obtain Ingredients:
                    </div>
                    <div
                      class="overflow-x-auto rounded-md border bg-background p-3"
                    >
                      <ObtainabilityTree
                        node={recipe.obtainabilityTree}
                        defaultExpanded={true}
                        hideRootLink={true}
                      />
                    </div>
                  </td>
                </tr>
              {/if}
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  {#if data.locations.length > 0}
    <section id="scribing-tables" class="space-y-4">
      <h2 class="flex items-center gap-2 text-xl font-semibold">
        <MapPin class="h-5 w-5 text-emerald-500" />
        Scribing Table Locations ({formatNumber(data.locations.length)})
      </h2>
      <div class="overflow-x-auto rounded-lg border">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="p-3 text-left font-medium">Zone</th>
              <th class="p-3 text-left font-medium">Sub-Zone</th>
              <th class="p-3 text-left font-medium">Map</th>
            </tr>
          </thead>
          <tbody>
            {#each data.locations as location (location.id)}
              <tr class="border-t hover:bg-muted/30">
                <td class="p-3">
                  <a
                    href="/zones/{location.zone_id}"
                    class="text-blue-600 hover:underline dark:text-blue-400"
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
                    entityType="scribing_table"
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
</div>
