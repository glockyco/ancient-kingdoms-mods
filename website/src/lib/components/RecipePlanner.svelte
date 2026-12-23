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
    planning = $bindable(),
    goal = $bindable(),
    skill = $bindable(),
    reserve = $bindable(),
    owned = $bindable(),
    reset,
  }: {
    data: RecipeDetailPageData;
    output: RecipeResult;
    planning: boolean;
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
  const shopping = $derived.by(() => {
    if (!plan) return null;
    const rows = [];
    for (const mat of data.obtainabilityTree.recipe?.materials ?? []) {
      const count = Object.hasOwn(owned, mat.item_id) ? owned[mat.item_id] : 0;
      if (!validCount(count, 0)) return null;
      const missing = plan.required(mat.item_id, mat.amount) - count;
      if (missing > 0) rows.push({ missing, sources: mat.sources });
    }
    if (rows.length < 2) return null;
    for (const merchant of rows[0].sources.filter((s) => s.unitGold)) {
      const prices = rows.map(
        (row) =>
          row.sources.find(
            (s) =>
              s.id === merchant.id &&
              s.unitGold &&
              s.standing === merchant.standing,
          )?.unitGold,
      );
      if (prices.every(Boolean))
        return {
          merchant,
          gold: rows.reduce((sum, row, i) => sum + row.missing * prices[i]!, 0),
        };
    }
    return null;
  });
  const field =
    "min-h-11 w-20 sm:w-24 rounded-md border bg-background px-2 text-right tabular-nums";
</script>

<details
  bind:open={planning}
  id="materials"
  class="js-only rounded-xl border bg-card px-5"
>
  <summary class="cursor-pointer py-4 font-semibold">
    Plan ingredients for a batch
  </summary>
  <div class="space-y-4 border-t py-4">
    <div class="flex justify-between gap-3 items-center">
      <h2 class="font-medium">Material planner</h2>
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
              Each failure uses a full set of ingredients. Both plans assume
              fixed skill and round up to whole tries.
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
        {#if shopping}<div
            class="mb-3 rounded-lg border p-3 bg-background text-sm"
          >
            <div class="flex flex-wrap justify-between gap-1">
              <a class="reference-link" href="/npcs/{shopping.merchant.id}">
                {shopping.merchant.name}
              </a>
              <strong class="tabular-nums">
                {formatNumber(shopping.gold)}g before discounts
              </strong>
            </div>
            <p class="mt-1 text-muted-foreground">
              Covers all missing ingredients. {#if shopping.merchant.standing}Requires
                {shopping.merchant.standing}.{/if}
            </p>
          </div>{/if}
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
              {#if total !== undefined && validCount(count, 0) && count < total && mat.sources.some((s) => (s.unitGold && shopping?.merchant.id !== s.id) || s.type === "gather")}
                <div
                  class="col-span-2 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground sm:pl-9"
                >
                  {#each mat.sources as source (source.type + ":" + source.id + ":" + source.seasons?.join(","))}
                    {#if source.unitGold && shopping?.merchant.id !== source.id}<div>
                        <a class="reference-link" href="/npcs/{source.id}">
                          {source.name}
                        </a>
                        · {formatNumber((total - count) * source.unitGold)}g
                        before discounts
                        {#if source.standing}<span class="block text-sm mt-1">
                            Requires {source.standing}
                          </span>{/if}
                      </div>
                    {:else if source.type === "gather"}<a
                        aria-label={source.plant && validCount(total - count)
                          ? "Plan harvest for " + mat.item_name
                          : "Gather " + source.name}
                        href={source.plant && validCount(total - count)
                          ? `/professions/herbalism?item=${mat.item_id}&quantity=${total - count}#harvest-plan`
                          : `/gather-items/${source.id}`}
                        class="reference-link"
                      >
                        {source.plant
                          ? "Plan harvest"
                          : "Gather " + source.name}
                      </a>{/if}
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    </div>
  </div>
</details>
