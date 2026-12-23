<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import { disclosureRow } from "#lib/components/disclosure-row.ts";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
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
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import ProfessionCalculator from "#lib/components/professions/ProfessionCalculator.svelte";
  import CalculatorResults from "#lib/components/professions/CalculatorResults.svelte";
  import SkillControl from "#lib/components/professions/SkillControl.svelte";

  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";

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

  function hasIngredients(recipe: (typeof data.recipes)[number]): boolean {
    return (
      !!recipe.obtainabilityTree.recipe &&
      recipe.obtainabilityTree.recipe.materials.length > 0
    );
  }

  // Source: server-scripts/Player.cs:UserCode_CmdMakePotion__Int32 — isScribingTable craft path
  // Source: server-scripts/ScrollItem.cs:148-164 — scroll use path
  // Both paths share the same gain chance:
  //   Mathf.Lerp(0.9, 0.02, scrollMasteryLevel^2) > Random.value, only while level < 1.
  function getMasteryGainChance(): number {
    const skill = skillLevel / 100;
    if (skill >= 1) return 0;
    const t = skill * skill;
    return (0.9 + (0.02 - 0.9) * t) * 100;
  }

  // Source: server-scripts/Player.cs:UserCode_CmdMakePotion__Int32 — crafting: Random.Range(5, 10) / 10000f
  // Source: server-scripts/ScrollItem.cs:150 — use: Random.Range(10, 20) / 10000f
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

{#snippet link(id: string, name: string)}
  {@const item = data.items[id]}
  <ItemLink
    variant="reference"
    fallback={Package}
    itemId={id}
    itemName={name}
    tooltipHtml={item.tooltipHtml}
    quality={item.quality}
    imageAvailable={item.imagePath}
  />
{/snippet}
{#snippet providers(recipe: (typeof data.recipes)[number])}<div
    class="mb-4 flex flex-wrap items-center gap-3"
  >
    {#each recipe.stations as id (id)}{@const station = data.locations.find(
        (l) => l.id === id,
      )}
      <span>
        {station?.zone_name}
        <MapLink entityType="scribing_table" entityId={id} compact />
      </span>{/each}
    {#each recipe.homes as id (id)}<span>
        At home · {@render link(id, data.homeNames[id])}
      </span>{/each}
  </div>
{/snippet}
<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description={`${data.profession.description} View scroll recipes, Scribing Table locations, rank scaling, and Scroll Mastery gains.`}
  path="/professions/scroll_mastery"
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
    icon={Scroll}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[
      { id: "how-it-works", label: "Casting" },
      { id: "calculator", label: "Calculator" },
      { id: "craftable-scrolls", label: "Recipes" },
      { id: "other", label: "Other scrolls" },
      { id: "repairs", label: "Repairs" },
      { id: "scribing-tables", label: "Tables" },
    ]}
  >
    {data.profession.description} Higher mastery increases the rank of scaling spells.
    Fixed spells always cast at rank 1.
  </ProfessionHeader>
  <section
    class="max-w-2xl space-y-3 text-sm text-muted-foreground leading-relaxed"
    id="how-it-works"
  >
    <h2 class="text-xl font-semibold text-foreground">Scribing and casting</h2>
    <!-- Source: server-scripts/Player.cs:16156-16176,16215-16220; server-scripts/Utils.cs:GetSuccessProbAlchemy; website/data/compendium.db:scribing_recipes — listed level-zero recipes succeed at 100%, grant player level × 100 XP, and double-XP doubles that XP. --><!-- Source: server-scripts/ScrollItem.cs:UseAfterCast — a valid scroll casts its skill at rank RoundToInt(scrollMasteryLevel × 20), clamped between 1 and the skill's maximum rank, and consumes one charge unless infiniteCharges is set. --><!-- Source: server-scripts/ScrollItem.cs:165 — RoundToInt rounds an exact half to the even rank. --><!-- Source: server-scripts/PlayerInventory.cs:StartScrollCast,UpdateScrollCast; server-scripts/ScrollItem.cs:13,77-176 — instant-use scrolls apply after the usual checks without a cast or cast sound and preserve the current skill cast. Other scrolls take 1 second and apply effects, cooldown and charges only on successful completion. --><!-- Source: server-scripts/Player.cs:16179; server-scripts/ScrollItem.cs:148 — crafting and use stop granting Scroll Mastery at the cap. -->
    <p>
      All current <a class="reference-link" href="#scribing-tables">
        scribing table
      </a>
      recipes succeed. Each craft grants <MechanicsLink
        section="experience#scribing-xp"
      >
        100 XP per character level
      </MechanicsLink>, or twice that with double XP.
    </p>
    <p>
      Most scrolls take one second to cast. An <MechanicsLink
        section="inventory#scroll-casting"
      >
        interruption
      </MechanicsLink> costs no charge and starts no cooldown. Fireworks are instant.
    </p>
  </section>
  <section id="calculator" class="space-y-4">
    <h2 class="text-xl font-semibold">Scroll Mastery calculator</h2>
    <ProfessionCalculator title="Spell rank" reset={() => (skillLevel = 0)}>
      {#snippet controls()}
        <SkillControl
          label="Scroll Mastery"
          id="skill-slider"
          bind:value={skillLevel}
        />
        <p class="text-sm leading-relaxed text-muted-foreground">
          Divide mastery by five and round to the nearest rank, up to the
          spell’s cap. Halfway values round to the even rank, so 12.5% gives
          rank 2.
        </p>
      {/snippet}
      <CalculatorResults
        label="Scaling spell rank"
        value={selectedScrollRank + " / 20"}
        secondaryLabel="Mastery gain chance"
        secondaryValue={Number(getMasteryGainChance().toFixed(2)) + "%"}
      />
      <div
        class="mt-5 grid grid-cols-[repeat(20,minmax(0,1fr))] gap-1"
        aria-hidden="true"
      >
        {#each Array.from({ length: 20 }, (_, i) => i) as i (i)}<span
            class="h-6 rounded-sm {i < selectedScrollRank
              ? 'bg-amber-700 dark:bg-amber-400'
              : 'bg-muted'}"
          ></span>{/each}
      </div>
      <p class="mt-5 text-sm leading-relaxed">
        {#if skillLevel >= 100}Mastery is at the cap.{:else}A successful mastery
          roll adds {formatRange(
            CRAFT_MASTERY_GAIN_MIN + "%",
            CRAFT_MASTERY_GAIN_MAX + "%",
          )} when crafting or {formatRange(
            USE_MASTERY_GAIN_MIN + "%",
            USE_MASTERY_GAIN_MAX + "%",
          )} when casting. The game rolls for mastery before it sets the spell rank.{/if}
      </p>
    </ProfessionCalculator>
  </section>
  <section id="craftable-scrolls" class="space-y-4">
    <div>
      <h2 class="flex items-center gap-2 text-xl font-semibold">
        <Scroll class="h-5 w-5 text-purple-500" />
        Craftable Scrolls ({formatNumber(data.recipes.length)})
      </h2>
    </div>

    <div class="overflow-hidden rounded-lg border">
      <ScrollRegion label="Scroll recipes">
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
                use:disclosureRow
              >
                <td class="p-3">
                  <div class="flex items-center gap-1">
                    {#if canExpand}
                      <button
                        type="button"
                        data-disclosure
                        class="grid size-8 place-items-center rounded transition-colors hover:bg-muted"
                        aria-label="{recipe.item_name} ingredients"
                        aria-expanded={isExpanded}
                        onclick={() => toggleRecipe(recipe.recipe_id)}
                      >
                        {#if isExpanded}
                          <ChevronDown class="h-4 w-4 text-muted-foreground" />
                        {:else}
                          <ChevronRight class="h-4 w-4 text-muted-foreground" />
                        {/if}
                      </button>
                    {:else}
                      <span class="w-8"></span>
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
                    class="inline-flex min-h-6 items-center reference-link"
                  >
                    {recipe.skill_name}
                  </a>
                  <div class="text-sm text-muted-foreground">
                    <noscript>{@render providers(recipe)}</noscript>
                    {formatSkillType(recipe.skill_type)} · Rank {getScrollRank(
                      recipe.skill_max_level,
                    )}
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
                    {@render providers(recipe)}
                    <div class="mb-2 text-muted-foreground">
                      Ingredient sources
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
      </ScrollRegion>
    </div>
  </section>

  <details id="other" class="border-t">
    <summary class="cursor-pointer py-4 text-lg font-semibold">
      Scrolls without recipes ({data.other.length})
    </summary>
    <ul class="divide-y">
      {#each data.other as scroll (scroll.item_id)}<li
          class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
        >
          {@render link(scroll.item_id, scroll.item_name)}
          <span>
            <a href="/skills/{scroll.skill_id}" class="reference-link">
              {scroll.skill_name}
            </a>
            · Rank {getScrollRank(scroll.skill_max_level)}
          </span>
        </li>{/each}
    </ul>
  </details>
  <details id="repairs" class="border-t">
    <summary class="cursor-pointer py-4 text-lg font-semibold">
      Repair kits and hammers ({data.repairs.length})
    </summary>
    <p class="text-sm text-muted-foreground">
      Repairing equipment does not grant Scroll Mastery.
    </p>
    <ul class="divide-y">
      {#each data.repairs as tool (tool.id)}<li
          class="grid gap-3 py-3 text-sm sm:grid-cols-[1fr_2fr]"
        >
          {@render link(tool.id, tool.name)}<span>{tool.effect}</span>
        </li>{/each}
    </ul>
  </details>
  {#if data.locations.length > 0}
    <section id="scribing-tables" class="space-y-4">
      <h2 class="flex items-center gap-2 text-xl font-semibold">
        <MapPin class="h-5 w-5 text-emerald-500" />
        Scribing Table Locations ({formatNumber(data.locations.length)})
      </h2>
      <ScrollRegion label="Scribing tables" class="rounded-lg border">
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
                    entityType="scribing_table"
                    compact
                  />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ScrollRegion>
    </section>
  {/if}
</div>
