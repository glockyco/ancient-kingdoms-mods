<script lang="ts">
  import { recipePlan, validCount } from "#lib/utils/quantities.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import type {
    RecipeDetailPageData,
    RecipeResult,
  } from "#lib/types/recipes.ts";
  let { data, output }: { data: RecipeDetailPageData; output: RecipeResult } =
    $props();
  const canFail = $derived(
    data.recipe.type === "Cooking" || data.recipe.type === "Alchemy",
  );
  let goal = $state<number | undefined>(1);
  let failures = $state<number | undefined>(0);
  let owned = $state<Record<string, number | undefined>>({});
  const plan = $derived(
    recipePlan(
      goal,
      output?.amount ?? 0,
      data.recipe.arrow_batch,
      canFail ? failures : 0,
    ),
  );
  const field =
    "min-h-11 w-24 rounded-md border bg-background px-2 text-right tabular-nums";
  function reset() {
    goal = 1;
    failures = 0;
    owned = {};
  }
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
      {#if canFail}
        <!-- Source: server-scripts/Player.cs:16132-16143,16156-16176,16438-16440,16464-16480 — ingredients are spent before brewing and baking rolls. -->
        <label class="flex items-center justify-between gap-2">
          Extra tries for failures<input
            class={field}
            type="number"
            min="0"
            max="999999"
            bind:value={failures}
          />
        </label>
        <p class="text-muted-foreground">
          Each failed {data.recipe.type === "Cooking" ? "dish" : "brew"} costs a full
          set of ingredients.
        </p>
      {/if}
      <p aria-live="polite" class="font-medium">
        {#if plan}{plan.produced} × {output.item_name}
          <span class="block text-muted-foreground">
            {plan.successes}
            {plan.successes === 1
              ? "batch"
              : "batches"}{#if canFail && failures}{` + ${failures} extra ${failures === 1 ? "try" : "tries"}`}{/if}
          </span>{:else}Enter whole quantities. Choose 1–{data.recipe
            .arrow_batch
            ? 999
            : "999,999"} to make.{/if}
      </p>
    </div>
    <div class="divide-y">
      {#each data.obtainabilityTree.recipe?.materials ?? [] as mat (mat.item_id)}
        {@const total = plan?.required(mat.item_id, mat.amount)}
        {@const count = Object.hasOwn(owned, mat.item_id)
          ? owned[mat.item_id]
          : 0}
        <div
          class="grid gap-2 py-3 first:pt-0 sm:grid-cols-[minmax(0,1fr)_auto] items-center"
        >
          <div>
            <ItemLink
              itemId={mat.item_id}
              itemName={mat.item_name}
              tooltipHtml={mat.tooltip_html}
              imageAvailable={mat.visual_public_path}
              quality={mat.quality}
              variant="reference"
              fallback={Package}
            />
          </div>
          <label
            class="flex items-center justify-between gap-2 text-muted-foreground"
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
          <p aria-live="polite" class="sm:col-span-2 text-muted-foreground">
            {#if !validCount(count, 0)}Enter a whole amount from 0 to 999,999.{:else if total !== undefined}{formatNumber(
                total,
              )} required ·
              <strong class="text-foreground">
                {count >= total
                  ? "Have enough"
                  : "Need " + formatNumber(total - count) + " more"}
              </strong>{/if}
          </p>
        </div>
      {/each}
    </div>
  </div>
</section>
