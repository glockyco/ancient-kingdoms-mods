<script lang="ts">
  import SectionHeading from "#lib/components/page/SectionHeading.svelte";
  import type { RecipeBookData } from "#lib/server/recipe-book.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import ObtainabilityTree from "#lib/components/ObtainabilityTree.svelte";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import {
    formatNumber,
    formatRange,
    toRomanNumeral,
  } from "#lib/utils/format.ts";
  import {
    cookingSkillGainRange,
    cookingSuccessPercent,
  } from "#lib/utils/cooking.ts";
  import {
    alchemySkillGainRange,
    alchemySuccessPercent,
  } from "#lib/utils/alchemy.ts";
  import {
    PROFESSION_MECHANICS,
    rawTierSuccessChance,
    isEffortlessAtTier,
    skillGainChance,
  } from "#lib/data/professions/mechanics.ts";
  import ProfessionCalculator from "./ProfessionCalculator.svelte";
  import CalculatorResults from "./CalculatorResults.svelte";
  import MasteryCurve from "./MasteryCurve.svelte";
  import SkillControl from "./SkillControl.svelte";
  import { SvelteSet } from "svelte/reactivity";
  let { book, kind }: { book: RecipeBookData; kind: "cooking" | "alchemy" } =
    $props();
  import { snapshot } from "$app/navigation";
  let level = $state(0);
  let filter = $state("");
  const chosen = new SvelteSet<number>();
  snapshot({
    id: "profession-book",
    capture: () => ({ level, filter, tiers: [...chosen] }),
    restore: (value) => {
      level = value.level;
      filter = value.filter;
      chosen.clear();
      for (const t of value.tiers) chosen.add(t);
    },
  });
  const cooking = $derived(kind === "cooking");
  const name = $derived(cooking ? "Cooking" : "Alchemy");
  const rule = $derived(PROFESSION_MECHANICS[kind]);
  const tiers = $derived([...new Set(book.recipes.map((r) => r.tier))]);
  const series = $derived(
    tiers.map((tier) => ({
      id: String(tier),
      label: "Tier " + toRomanNumeral(tier),
      chanceAt: (skill: number) =>
        rawTierSuccessChance(rule.success, tier, skill),
      isEffortlessAt: (skill: number) =>
        skill >= 100 || isEffortlessAtTier(rule.effortless, tier, skill),
    })),
  );
  const rows = $derived(
    book.recipes.map((r) => ({
      ...r,
      success: cooking
        ? cookingSuccessPercent(r.tier, level, r.food)
        : alchemySuccessPercent(r.tier, level),
      gain: cooking
        ? cookingSkillGainRange(r.tier, level, r.food)
        : alchemySkillGainRange(r.tier, level),
    })),
  );
  const query = $derived(filter.trim().toLowerCase());
  const matches = $derived(
    rows.filter(
      (r) =>
        (!chosen.size || chosen.has(r.tier)) &&
        [
          r.name,
          r.effect,
          r.teacher?.name,
          ...(r.tree.recipe?.materials.map((m) => m.item_name) ?? []),
        ].some((value) => value?.toLowerCase().includes(query)),
    ),
  );
  const training = $derived(rows.filter((r) => r.gain).length);
</script>

<section id="calculator" class="space-y-4">
  <SectionHeading topic="chance">{name} Calculator</SectionHeading>
  <ProfessionCalculator
    title={cooking ? "Oven Setup" : "Brewing Setup"}
    reset={() => (level = 0)}
  >
    {#snippet controls()}
      <SkillControl
        label={name + " Skill"}
        id="skill-slider"
        bind:value={level}
      />
      <p class="text-sm leading-relaxed text-muted-foreground">
        You need at least 10% success to try a recipe. Dashed lines show tiers
        below this minimum.
      </p>
      <p class="text-sm leading-relaxed text-muted-foreground">
        Tiers I, II and III stop granting skill above 25%, 50% and 75%
        respectively. {#if cooking}The chart shows food recipes. Dragonbait Stew
          always succeeds once available and grants no skill.{/if}
      </p>
    {/snippet}
    <CalculatorResults
      label="Within Skill Range"
      value={rows.filter((r) => r.success > 0).length + " / " + rows.length}
      secondaryLabel="Still grant skill"
      secondaryValue={String(training)}
    />
    <MasteryCurve
      {series}
      skillLevel={level}
      floor={rule.success.floor}
      ariaLabel={name + " success by tier"}
      skillLabel={name + " skill"}
    />
    <p class="mt-3 text-sm leading-relaxed">
      {#if training}Chance to gain skill after a successful {cooking
          ? "bake"
          : "brew"} on an eligible recipe · {Number(
          (skillGainChance(rule.skillGain, level) * 100).toFixed(2),
        )}%{:else}No further skill gain.{/if}
    </p>
  </ProfessionCalculator>
</section>
<section id="recipes" class="space-y-4">
  <SectionHeading topic="craft">
    Recipes <span
      class="text-base font-normal text-muted-foreground"
      aria-live="polite"
    >
      ({matches.length === rows.length
        ? rows.length
        : matches.length + " of " + rows.length})
    </span>
  </SectionHeading>
  <div class="js-only flex flex-wrap gap-3">
    <input
      type="search"
      bind:value={filter}
      placeholder="Search recipes, effects or ingredients"
      aria-label="Search recipes, effects or ingredients"
      class="min-h-11 min-w-0 w-full sm:max-w-sm rounded-md border bg-background px-3 text-base"
    />
    <div class="flex flex-wrap gap-1">
      {#each tiers as tier (tier)}<button
          type="button"
          class="min-h-11 min-w-11 rounded-md border px-3 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          aria-pressed={chosen.has(tier)}
          aria-label={"Tier " + toRomanNumeral(tier)}
          onclick={() => {
            if (chosen.has(tier)) chosen.delete(tier);
            else chosen.add(tier);
          }}
        >
          {toRomanNumeral(tier)}
        </button>{/each}
      {#if chosen.size || filter}<button
          class="reference-link px-2 text-sm"
          onclick={() => {
            filter = "";
            chosen.clear();
          }}
        >
          Clear
        </button>{/if}
    </div>
  </div>
  {#each tiers as tier (tier)}
    {@const recipes = matches.filter((r) => r.tier === tier)}
    {#if recipes.length}
      <details class="border-t" open={!!query || chosen.has(tier)}>
        <summary class="py-4 cursor-pointer font-semibold">
          Tier {toRomanNumeral(tier)}
          <span class="ml-2 text-sm font-normal text-muted-foreground">
            {recipes.length}
            {recipes.length === 1 ? "recipe" : "recipes"}
          </span>
        </summary>
        <div class="divide-y">
          {#each recipes as recipe (recipe.id)}
            <article class="space-y-3 py-5 text-sm">
              <div class="grid gap-4 md:grid-cols-2 md:gap-10">
                <div class="min-w-0 space-y-3">
                  <ItemLink
                    variant="reference"
                    fallback="item"
                    itemId={recipe.itemId}
                    itemName={recipe.name}
                    quality={recipe.tree.quality}
                    imageAvailable={recipe.tree.visual_public_path}
                    tooltipHtml={recipe.tooltip}
                    size={32}
                    class="font-medium text-base"
                  />
                  {#if recipe.amount > 1}
                    ×{recipe.amount}{/if}
                  {#if recipe.effect}<p class="pt-2 leading-relaxed">
                      {recipe.effect}
                    </p>
                  {:else if recipe.itemId === "dragonbait_stew"}
                    <!-- Source: server-scripts/GameManager.cs:TryUseValaarkDragonbaitStew -->
                    <p>
                      Target <a href="/monsters/valaark" class="reference-link">
                        Valaark
                      </a> within 4 yd and use the stew to break his invulnerability.
                    </p>
                  {/if}
                  <p class="text-muted-foreground">
                    {formatNumber(recipe.xp)} XP · {recipe.success
                      ? Number(recipe.success.toFixed(2)) + "% success"
                      : "Below skill minimum"}
                    {#if recipe.gain}
                      · {formatRange(
                        recipe.gain.min.toFixed(2) + "%",
                        recipe.gain.max.toFixed(2) + "%",
                      )} per skill gain{/if}
                  </p>
                  <a
                    class="reference-link inline-flex min-h-11 items-center"
                    href="/recipes/{recipe.route}?skill={level}#materials"
                  >
                    Plan This Recipe
                  </a>
                  {#if recipe.teacher}{@const teacher = recipe.teacher}
                    <p>
                      Learn from <ItemLink
                        variant="reference"
                        itemId={teacher.id}
                        itemName={teacher.name}
                        quality={teacher.quality}
                        tooltipHtml={teacher.tooltip}
                        imageAvailable={teacher.path}
                        fallback="item"
                      />
                    </p>{/if}
                </div>
                <div class="min-w-0">
                  <h3 class="font-semibold">Ingredients</h3>
                  <ul class="divide-y">
                    {#each recipe.tree.recipe?.materials ?? [] as mat, index (mat.item_id + ":" + index)}
                      {@const source = book.origins[mat.item_id]}
                      <li
                        class="flex flex-wrap items-center justify-between gap-2 py-2"
                      >
                        <ItemLink
                          variant="reference"
                          fallback="item"
                          itemId={mat.item_id}
                          itemName={mat.item_name}
                          tooltipHtml={mat.tooltip_html}
                          imageAvailable={mat.visual_public_path}
                          quality={mat.quality}
                        />
                        <span class="ml-auto flex items-center gap-2">
                          {#if source}<a
                              class="reference-link"
                              href="/professions/{source.toLowerCase()}"
                            >
                              {source}
                            </a>{/if}<span
                            class="rounded bg-muted px-2 py-1 font-medium tabular-nums"
                          >
                            ×{mat.amount}
                          </span>
                        </span>
                      </li>
                    {/each}
                  </ul>
                </div>
              </div>
              <details>
                <summary class="cursor-pointer py-3 font-medium">
                  Ingredient Sources and {cooking ? "Ovens" : "Tables"}
                </summary>
                <ScrollRegion label={"Ingredient Sources for " + recipe.name}>
                  <ObtainabilityTree
                    node={recipe.tree}
                    defaultExpanded
                    hideRootLink
                  />
                </ScrollRegion>
                <ul class="mt-3 grid items-center gap-2 sm:grid-cols-2">
                  {#each recipe.stations as station (station.id)}<li
                      class="flex items-center justify-between gap-2"
                    >
                      {station.zone_name ?? station.name}{station.sub_zone_name
                        ? ` · ${station.sub_zone_name}`
                        : ""}<MapLink
                        entityType={cooking
                          ? "crafting_station"
                          : "alchemy_table"}
                        entityId={station.id}
                        name="{station.name} in {station.sub_zone_name ??
                          station.zone_name}"
                        compact
                      />
                    </li>{/each}
                  {#each recipe.homes as home (home.id)}<li>
                      At home · <a
                        class="reference-link"
                        href="/items/{home.id}"
                      >
                        {home.name}
                      </a>
                    </li>{/each}
                </ul>
              </details>
            </article>{/each}
        </div>
      </details>
    {/if}{/each}
  {#if !matches.length}<p>
      No matching recipes. Try another ingredient or clear the tier filters.
    </p>{/if}
</section>
