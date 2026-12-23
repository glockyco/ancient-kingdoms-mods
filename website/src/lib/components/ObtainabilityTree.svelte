<script lang="ts">
  import type { ObtainabilityNode } from "#lib/types/recipes.ts";
  import { SOURCE_TYPE_CONFIG } from "#lib/constants/source-types.ts";
  import ObtainabilityTree from "./ObtainabilityTree.svelte";
  import ItemLink from "./ItemLink.svelte";
  import SeasonLabel from "./SeasonLabel.svelte";
  import Package from "@lucide/svelte/icons/package";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Combine from "@lucide/svelte/icons/combine";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import { formatNumber } from "#lib/utils/format.ts";

  interface Props {
    node: ObtainabilityNode;
    defaultExpanded?: boolean;
    hideRootLink?: boolean;
  }

  let { node, defaultExpanded = true, hideRootLink = false }: Props = $props();
  // Capture initial prop value only - user controls toggle after mount
  let isExpanded = $state((() => defaultExpanded)());
  let isServiceExpanded = $state((() => defaultExpanded)());
  const displayAmount = $derived(node.produced_amount ?? node.amount);

  const hasRecipeChildren = $derived(
    !!node.recipe && node.recipe.materials.length > 0,
  );
  const hasServiceChildren = $derived(
    !!node.service && node.service.materials.length > 0,
  );
  const hasMergeChildren = $derived(
    !!node.merge && node.merge.materials.length > 0,
  );
  const hasLearningRequirement = $derived(!!node.recipe?.learningRequirement);
  const hasSources = $derived(node.sources.length > 0);
  const hasChildren = $derived(
    hasRecipeChildren ||
      hasServiceChildren ||
      hasMergeChildren ||
      hasLearningRequirement ||
      hasSources,
  );

  // Group sources by type
  const sourcesByType = $derived(
    Map.groupBy(node.sources, (source) => source.type),
  );
  // An ingredient with its own recipe lists its sources like any other node,
  // so the tree does not hide that it is also sold, dropped or rewarded.
</script>

{#snippet sourceList(
  groups: Map<
    ObtainabilityNode["sources"][number]["type"],
    ObtainabilityNode["sources"]
  >,
)}
  {#each groups as [type, sources] (type)}
    {@const config = SOURCE_TYPE_CONFIG[type]}
    {@const totalForType = node.sourceCountsByType[type] || sources.length}
    {@const moreCount = totalForType - sources.length}
    <div class="flex flex-wrap items-center gap-1.5 py-1 pl-4">
      <config.icon class="h-4 w-4 shrink-0 {config.color}" />
      <span class="text-muted-foreground">{config.label}:</span>
      <div class="flex flex-wrap items-center gap-1">
        {#each sources as source, i (`${source.id}_${i}`)}<span>
            {#if type === "seasonal" && source.seasons?.length}
              {#each source.seasons as season (season)}
                <SeasonLabel {season} variant="inline" />
              {/each}
            {:else}
              <a href="{config.linkPrefix}{source.id}" class="reference-link">
                {source.name}
              </a>
              {#if source.standing}<span class="text-muted-foreground">
                  (requires {source.standing})
                </span>{/if}
              {#each source.seasons ?? [] as season (season)}
                <SeasonLabel {season} variant="inline" />
              {/each}
            {/if}
            {#if i < sources.length - 1 || moreCount > 0}<span
                class="text-muted-foreground"
              >
                ,
              </span>{/if}
          </span>
        {/each}
        {#if moreCount > 0}
          <span class="text-muted-foreground">
            +{formatNumber(moreCount)} more
          </span>
        {/if}
      </div>
    </div>
  {/each}
{/snippet}

<div class={node.depth > 0 ? "ml-6" : ""}>
  <div class="flex items-center gap-2 py-1.5">
    {#if hasChildren}
      <button
        onclick={() => (isExpanded = !isExpanded)}
        class="p-0.5 rounded hover:bg-muted transition-colors"
        aria-label="{node.item_name} sources"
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

    {#if !node.item_id || (hideRootLink && node.isRoot)}
      <span>{node.item_name}</span>
    {:else}
      <ItemLink
        itemId={node.item_id}
        itemName={node.item_name}
        tooltipHtml={node.tooltip_html}
        imageAvailable={node.visual_public_path}
        quality={node.quality}
        fallback={Package}
        variant="reference"
      />
    {/if}

    {#if displayAmount > 1}
      <span class="text-muted-foreground text-sm">
        x{formatNumber(displayAmount)}
      </span>
    {/if}

    {#if !hasChildren}
      <span class="text-sm text-muted-foreground ml-2">Source Unknown</span>
    {/if}
  </div>

  {#if hasChildren && isExpanded}
    <div class="border-l-2 border-muted ml-2.5">
      {#if hasRecipeChildren || hasLearningRequirement}
        {#if !node.isRoot}
          {@render sourceList(sourcesByType)}
        {/if}
        {#each node.recipe?.materials ?? [] as child, index (`${child.item_id}_${index}`)}
          <ObtainabilityTree node={child} />
        {/each}
        {#if node.recipe?.learningRequirement}
          <div class="ml-6 py-1.5 flex items-center gap-1.5">
            <BookOpen class="h-4 w-4 shrink-0 text-orange-500" />
            <span class="text-muted-foreground text-sm">Requires Recipe:</span>
          </div>
          <ObtainabilityTree node={node.recipe.learningRequirement} />
        {/if}
      {:else if hasServiceChildren}
        {#each sourcesByType as [type, sources] (type)}
          {@const config = SOURCE_TYPE_CONFIG[type]}
          {@const totalForType =
            node.sourceCountsByType[type] || sources.length}
          {@const moreCount = totalForType - sources.length}
          <div class="ml-6">
            <div class="flex items-center gap-1.5 py-1.5">
              <button
                onclick={() => (isServiceExpanded = !isServiceExpanded)}
                class="p-0.5 rounded hover:bg-muted transition-colors"
                aria-label="{node.item_name}: {config.label}"
                aria-expanded={isServiceExpanded}
              >
                {#if isServiceExpanded}
                  <ChevronDown class="h-4 w-4 text-muted-foreground" />
                {:else}
                  <ChevronRight class="h-4 w-4 text-muted-foreground" />
                {/if}
              </button>
              <config.icon class="h-4 w-4 shrink-0 {config.color}" />
              <span class="text-muted-foreground">{config.label}:</span>
              <div class="flex flex-wrap items-center gap-1">
                {#each sources as source, i (`${source.id}_${i}`)}<span>
                    {#if type === "seasonal" && source.seasons?.length}
                      {#each source.seasons as season (season)}
                        <SeasonLabel {season} variant="inline" />
                      {/each}
                    {:else}
                      <a
                        href="{config.linkPrefix}{source.id}"
                        class="reference-link"
                      >
                        {source.name}
                      </a>
                      {#if source.standing}<span class="text-muted-foreground">
                          (requires {source.standing})
                        </span>{/if}
                      {#each source.seasons ?? [] as season (season)}
                        <SeasonLabel {season} variant="inline" />
                      {/each}
                    {/if}
                    {#if i < sources.length - 1 || moreCount > 0}<span
                        class="text-muted-foreground"
                      >
                        ,
                      </span>{/if}
                  </span>
                {/each}
                {#if moreCount > 0}
                  <span class="text-muted-foreground">
                    +{formatNumber(moreCount)} more
                  </span>
                {/if}
              </div>
            </div>
            {#if isServiceExpanded}
              <div class="border-l-2 border-muted ml-2.5">
                {#each node.service?.materials ?? [] as child (child.item_id)}
                  <ObtainabilityTree node={child} />
                {/each}
              </div>
            {/if}
          </div>
        {/each}
      {:else if hasMergeChildren}
        <div class="ml-6 py-1.5 flex items-center gap-1.5">
          <Combine class="h-4 w-4 shrink-0 text-purple-500" />
          <span class="text-muted-foreground text-sm">
            {node.merge?.kind === "augment_upgrade"
              ? "Augment Upgrade Inputs:"
              : "Merge Components:"}
          </span>
        </div>
        {#each node.merge?.materials ?? [] as child, index (`${child.item_id}_${index}`)}
          <ObtainabilityTree node={child} />
        {/each}
      {:else if hasSources}
        {@render sourceList(sourcesByType)}
      {/if}
    </div>
  {/if}
</div>
