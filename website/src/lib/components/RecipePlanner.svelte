<script lang="ts">
  import { recipePlan, validCount } from "#lib/utils/quantities.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import type {
    RecipeDetailPageData,
    RecipeResult,
  } from "#lib/types/recipes.ts";
  let {
    data,
    output,
    goal = $bindable(),
    skill = $bindable(),
    reserve = $bindable(),
    owned = $bindable(),
    reset,
  }: {
    data: RecipeDetailPageData;
    output: RecipeResult;
    goal: number | undefined;
    skill: number;
    reserve: boolean;
    owned: Record<string, number | undefined>;
    reset: () => void;
  } = $props();
  import SkillControl from "./professions/SkillControl.svelte";
  import { alchemySuccessPercent } from "#lib/utils/alchemy.ts";
  import { cookingSuccessPercent } from "#lib/utils/cooking.ts";
  const recipe = $derived(data.recipe);
  function chanceAt(level: number) {
    if (recipe.type === "Alchemy")
      return alchemySuccessPercent(recipe.tier, level);
    if (recipe.type === "Cooking")
      return cookingSuccessPercent(recipe.tier, level, recipe.food);
    return 100;
  }
  const chance = $derived(chanceAt(skill));
  const minimum = $derived.by(() => {
    for (let i = 0; i <= 100; i++) if (chanceAt(i) > 0) return i;
    return null;
  });
  const plan = $derived(
    recipePlan(goal, output.amount ?? 0, recipe.arrow_batch, chance, reserve),
  );
  const field =
    "min-h-11 w-20 sm:w-24 rounded-md border bg-background px-2 text-right tabular-nums";
</script>

<section
  id="materials"
  class="js-only rounded-xl border bg-card p-4 md:p-6 space-y-4"
>
  <div class="flex justify-between gap-3 items-center">
    <h2 class="text-xl font-semibold">Material planner</h2>
    <button
      class="min-h-11 text-sm reference-link"
      type="button"
      onclick={reset}
    >
      Reset
    </button>
  </div>
  <div class="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] text-sm">
    <div class="space-y-3">
      <label class="flex items-center justify-between gap-2">
        Quantity to make<input
          class={field}
          type="number"
          min="1"
          max={data.recipe.arrow_batch ? 999 : 999999}
          bind:value={goal}
        />
      </label>
      {#if chanceAt(0) < 100}
        <SkillControl
          id="recipe-skill"
          label={recipe.type}
          bind:value={skill}
        />
      {/if}
      <div aria-live="polite" class="space-y-2">
        {#if !chance}
          <p>Raise {recipe.type} to {minimum}% to try this recipe.</p>
        {:else if !plan}
          <p>
            Enter whole quantities. Choose 1–{recipe.arrow_batch
              ? 999
              : "999,999"} to make.
          </p>
        {:else if chance < 100}
          <dl class="grid grid-cols-2 gap-3 border-t pt-3">
            <div>
              <dt class="text-muted-foreground">Success per try</dt>
              <dd class="text-xl font-semibold tabular-nums">
                {formatNumber(chance, { decimals: 2 })}%
              </dd>
            </div>
            <div>
              <dt class="text-muted-foreground">Avg. failures</dt>
              <dd class="text-xl font-semibold tabular-nums">
                {plan.averageFailures < 0.01
                  ? "<0.01"
                  : formatNumber(plan.averageFailures, { decimals: 2 })}
              </dd>
            </div>
          </dl>
          <!-- Source: server-scripts/Player.cs:16132-16143,16156-16176,16438-16440,16464-16480 — ingredients are spent before brewing and baking rolls. -->
          <p class="text-muted-foreground">
            Each failure uses a full set of ingredients. Both plans assume fixed
            skill and round up to whole tries.
          </p>
        {:else}
          <p class="font-medium">
            {formatNumber(plan.produced)} × {output.item_name}
          </p>
          <p class="text-muted-foreground">
            {formatNumber(plan.successes)}
            {plan.successes === 1 ? "batch" : "batches"}
            {#if recipe.type === "Alchemy" || recipe.type === "Cooking"}
              · 100% success{/if}
          </p>
        {/if}
      </div>
    </div>
    <div
      class="min-w-0 border-t pt-4 md:border-t-0 md:pt-0 md:border-l md:pl-6"
    >
      {#if chance > 0 && chance < 100}
        <div
          role="group"
          aria-label="Ingredient budget"
          class="grid grid-cols-2 rounded-lg border p-1 mb-4 bg-background"
        >
          {#each [false, true] as safer (safer)}
            <button
              type="button"
              aria-pressed={reserve === safer}
              onclick={() => (reserve = safer)}
              class="min-h-11 rounded-md font-medium aria-pressed:bg-muted hover:underline"
            >
              {safer ? "90% or better" : "Average"}
            </button>
          {/each}
        </div>
      {/if}
      <div aria-live="polite" class="mb-4 space-y-1">
        {#if plan && chance < 100}
          <h3 class="font-semibold text-base">
            Ingredients for {formatNumber(plan.attempts)}
            {plan.attempts === 1 ? "try" : "tries"}
          </h3>
          <p class="text-muted-foreground">
            <strong class="text-foreground">
              {plan.completion >= 0.9995
                ? ">99.9"
                : formatNumber(plan.completion * 100, { decimals: 1 })}%
            </strong>
            chance of making {formatNumber(plan.produced)} or more at {skill}% {recipe.type}.
          </p>
        {:else}
          <h3 class="font-semibold text-base">
            {chance ? "Ingredients" : "Ingredients per try"}
          </h3>
        {/if}
      </div>
      <div class="divide-y">
        {#each data.obtainabilityTree.recipe?.materials ?? [] as mat (mat.item_id)}
          {@const total = plan?.required(mat.item_id, mat.amount)}
          {@const count = Object.hasOwn(owned, mat.item_id)
            ? owned[mat.item_id]
            : 0}
          <div
            class="grid gap-2 py-3 first:pt-0 grid-cols-[minmax(0,1fr)_auto] items-center"
          >
            <div class="min-w-0 flex flex-col gap-1 items-start">
              <ItemLink
                itemId={mat.item_id}
                itemName={mat.item_name}
                tooltipHtml={mat.tooltip_html}
                imageAvailable={mat.visual_public_path}
                quality={mat.quality}
                variant="reference"
                fallback={Package}
              />
              <p aria-live="polite" class="text-muted-foreground sm:pl-9">
                {#if !validCount(count, 0)}Enter a whole amount from 0 to
                  999,999.
                {:else if !chance}× {formatNumber(
                    mat.amount,
                  )}{:else if total !== undefined}
                  {#if count > 0}{formatNumber(total)} total ·
                  {/if}
                  <strong class="text-foreground">
                    {count >= total
                      ? "Have enough"
                      : "Need " +
                        formatNumber(total - count) +
                        (count ? " more" : "")}
                  </strong>
                {/if}
              </p>
            </div>
            <label
              class="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2 text-muted-foreground"
            >
              Owned<input
                class={field + " text-foreground"}
                aria-label={mat.item_name + " owned"}
                type="number"
                min="0"
                max="999999"
                value={count}
                oninput={(event) =>
                  (owned[mat.item_id] = event.currentTarget.valueAsNumber)}
              />
            </label>
          </div>
        {/each}
      </div>
    </div>
  </div>
</section>
