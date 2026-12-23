<script lang="ts">
  import GatheringStep from "#lib/components/professions/GatheringStep.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import QuestTypeIcon from "#lib/components/QuestTypeIcon.svelte";
  import Store from "@lucide/svelte/icons/store";
  import Package from "@lucide/svelte/icons/package";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import RowMap from "#lib/components/RowMap.svelte";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import ProfessionCalculator from "#lib/components/professions/ProfessionCalculator.svelte";
  import CalculatorResults from "#lib/components/professions/CalculatorResults.svelte";
  import SkillControl from "#lib/components/professions/SkillControl.svelte";
  import MasteryCurve from "#lib/components/professions/MasteryCurve.svelte";
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import Leaf from "@lucide/svelte/icons/leaf";
  import {
    PROFESSION_MECHANICS,
    rawTierSuccessChance,
    isEffortlessAtTier,
    skillGainChance,
  } from "#lib/data/professions/mechanics.ts";

  let { data } = $props();

  // Skill level state (0-100%)
  let skillLevel = $state(0);

  // Roman numerals for level display
  const romanNumerals = ["I", "II", "III", "IV", "V"];

  const rule = PROFESSION_MECHANICS.herbalism;
  const tiers = $derived([
    ...new Set(data.resources.map((plant) => plant.level)),
  ]);
  let selectedTier = $state(0);
  const series = $derived(
    tiers.map((tier) => ({
      id: String(tier),
      label: "Tier " + romanNumerals[tier],
      chanceAt: (level: number) =>
        rawTierSuccessChance(rule.success, tier, level),
      isEffortlessAt: (level: number) =>
        level >= rule.capPercent ||
        isEffortlessAtTier(rule.effortless, tier, level),
    })),
  );
  // Source: server-scripts/GatherItem.cs:OnInteractServer — a harvest below the success floor is refused.
  const successFloorPercent =
    PROFESSION_MECHANICS.herbalism.success.floor * 100;

  const success = $derived(getSuccessChance(selectedTier));
  const available = $derived(success >= successFloorPercent);
  const training = $derived(available && !isEffortless(selectedTier));
  const gain = $derived(getSkillGainAmount(success));
  function getSuccessChance(resourceLevel: number): number {
    return (
      rawTierSuccessChance(
        PROFESSION_MECHANICS.herbalism.success,
        resourceLevel,
        skillLevel,
      ) * 100
    );
  }

  // Source: server-scripts/GatherItem.cs:586-595 — capped skill uses the shared quadratic gain rule.
  function getSkillGainChance(): number {
    return (
      skillGainChance(PROFESSION_MECHANICS.herbalism.skillGain, skillLevel) *
      100
    );
  }

  // Source: server-scripts/GatherItem.cs:586-595 — no gain at the cap, otherwise 1-3 divided by success and 1000.
  function getSkillGainAmount(successChance: number): [number, number] {
    if (successChance < successFloorPercent || skillLevel >= 100) return [0, 0];
    const successFraction = successChance / 100;
    const { range, divisor } = PROFESSION_MECHANICS.herbalism.skillGain;
    const min = (range[0] / (successFraction * divisor)) * 100;
    const max = (range[1] / (successFraction * divisor)) * 100;
    return [min, max];
  }

  // Source: server-scripts/GatherItem.cs:OnInteractServer
  // A successful gather grants no mastery once skill is strictly above 25% for tier I,
  // 50% for tier II, or 75% for tier III.
  function isEffortless(resourceLevel: number): boolean {
    return (
      skillLevel >= 100 ||
      isEffortlessAtTier(
        PROFESSION_MECHANICS.herbalism.effortless,
        resourceLevel,
        skillLevel,
      )
    );
  }
</script>

{#snippet item(id: string, name: string)}
  {@const info = data.items[id]}
  <ItemLink
    variant="reference"
    fallback={Package}
    itemId={id}
    itemName={name}
    imageAvailable={info.imagePath}
    tooltipHtml={info.tooltipHtml}
    quality={info.quality}
  />
{/snippet}
<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description="Compare Herbalism success and skill gains by tier. Find plant locations, base yields, recipes, quests and vendors."
  path="/professions/herbalism"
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
    icon={Leaf}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[
      { id: "how-it-works", label: "Harvesting" },
      { id: "calculator", label: "Calculator" },
      { id: "plants", label: "Plant directory" },
      { id: "uses", label: "Uses" },
    ]}
  >
    Tier I plants always yield something. At 10% Herbalism, you can attempt all
    five tiers. Use the harvest in <a
      class="reference-link"
      href="/professions/alchemy"
    >
      Alchemy
    </a>
    and <a class="reference-link" href="/professions/cooking">Cooking</a>.
  </ProfessionHeader>
  <section id="how-it-works" class="space-y-4">
    <h2 class="text-xl font-semibold">Harvesting plants</h2>
    <!-- Source: server-scripts/GatherItem.cs:214-256,352-375 — a growing plant is not ready and a low-skill attempt is refused. -->
    <!-- Source: server-scripts/GatherItem.cs:404-425 — an allowed harvest starts regrowth before the success roll. -->
    <ol class="divide-y">
      <GatheringStep title="Check the plant">
        Wait for the plant to finish growing. You need inventory space and at
        least a 10% success chance to try.
      </GatheringStep><GatheringStep title="Harvest">
        The plant starts growing back as soon as you try to gather it, even if
        the harvest fails.
      </GatheringStep>
    </ol>
    <!-- Source: server-scripts/RegionalEvents.cs:RecordGather — a plant gathered in the region during The Apothecaries' Call advances its goal. -->
    <p class="text-sm text-muted-foreground">
      During <a
        class="reference-link"
        href="/mechanics/regional-events#regions"
      >
        The Apothecaries’ Call
      </a>, gather plants in the event region to help meet the goal.
    </p>
  </section>

  <section id="calculator" class="space-y-4">
    <h2 class="text-xl font-semibold">Herbalism calculator</h2>
    <ProfessionCalculator
      title="Harvest setup"
      reset={() => {
        skillLevel = 0;
        selectedTier = 0;
      }}
    >
      {#snippet controls()}
        <SkillControl
          label="Herbalism skill"
          id="skill-slider"
          bind:value={skillLevel}
        />
        <fieldset class="js-only">
          <legend class="mb-2 text-sm">Plant tier</legend>
          <div class="flex rounded-lg border bg-background p-1">
            {#each tiers as tier (tier)}<label
                class="relative flex min-h-11 flex-1 items-center justify-center rounded-md cursor-pointer focus-within:ring-2 focus-within:ring-ring {tier ===
                selectedTier
                  ? 'bg-muted font-semibold'
                  : 'text-muted-foreground'}"
              >
                <input
                  type="radio"
                  name="plant-tier"
                  class="sr-only"
                  bind:group={selectedTier}
                  value={tier}
                />{romanNumerals[tier]}
              </label>{/each}
          </div>
        </fieldset>
        <noscript>Tier I harvest</noscript>
        <!-- Source: server-scripts/Database.cs:CharacterCreate -->
        <p class="text-sm leading-relaxed text-muted-foreground">
          Felarii start with 5% Herbalism. Other races start at 0%.
        </p>
        <p class="text-sm leading-relaxed text-muted-foreground">
          Tiers I, II and III stop granting skill above 25%, 50% and 75%
          respectively. You can still harvest them for materials and <MechanicsLink
            section="experience#gathering-xp"
          >
            experience
          </MechanicsLink>.
        </p>
      {/snippet}
      <CalculatorResults
        label="Harvest success"
        value={available ? Number(success.toFixed(2)) + "%" : "—"}
        secondaryLabel="Skill gain per attempt"
        secondaryValue={available
          ? (training
              ? Number(((success * getSkillGainChance()) / 100).toFixed(2))
              : 0) + "%"
          : "—"}
      />
      <p class="mt-4 text-sm leading-relaxed" aria-live="polite">
        Tier {romanNumerals[selectedTier]} ·
        {#if !available}Below the 10% minimum. You cannot harvest this tier yet.
        {:else if !training}No further skill gain at this tier.
        {:else}Each successful harvest has a {Number(
            getSkillGainChance().toFixed(2),
          )}% chance to add {formatRange(
            gain[0].toFixed(2) + "%",
            gain[1].toFixed(2) + "%",
          )} skill.{/if}
      </p>
      <MasteryCurve
        {series}
        {skillLevel}
        floor={rule.success.floor}
        ariaLabel="Harvest success by plant tier"
        skillLabel="Herbalism skill"
      />
    </ProfessionCalculator>
  </section>
  <section id="plants" class="space-y-3">
    <h2 class="text-xl font-semibold">
      Plant directory ({data.resources.length})
    </h2>
    <!-- Source: server-scripts/GatherItem.cs:470-480 -->
    <p class="max-w-2xl text-sm text-muted-foreground">
      Each successful harvest rolls a quantity within the node’s range before
      extra gathering bonuses. Expand a tier to compare locations and yields.
    </p>
    {#each tiers as tier (tier)}
      {@const plants = data.resources.filter((plant) => plant.level === tier)}
      <details class="border-t">
        <summary class="cursor-pointer py-4 font-medium">
          Tier {romanNumerals[tier]}
          <span class="ml-2 text-sm font-normal text-muted-foreground">
            {plants.length}
            {plants.length === 1 ? "plant" : "plants"} · {getSuccessChance(
              tier,
            ) < successFloorPercent
              ? "Unavailable"
              : Number(getSuccessChance(tier).toFixed(2)) + "% success"}
          </span>
        </summary>
        <div class="grid gap-4 pb-5 md:grid-cols-2">
          {#each plants as plant (plant.id)}
            <div class="space-y-2 rounded-lg border p-4 text-sm">
              <div class="flex items-center justify-between gap-2">
                <a
                  class="reference-link font-medium"
                  href="/gather-items/{plant.id}"
                >
                  {plant.name}
                </a><RowMap entityType="resource" row={plant} />
              </div>
              {#each plant.products as product (product.id)}
                <p>
                  {@render item(product.id, product.name)} · {formatNumber(
                    plant.gathering_exp,
                  )} XP
                </p>
                {#each product.yields as entry (entry.zone_id + ":" + entry.minimum + ":" + entry.maximum)}
                  <div class="flex justify-between gap-3 text-muted-foreground">
                    <span>
                      {entry.zone} · {entry.nodes}
                      {entry.nodes === 1 ? "node" : "nodes"}
                    </span><strong class="text-foreground tabular-nums">
                      ×{entry.minimum === entry.maximum
                        ? entry.minimum
                        : formatRange(
                            String(entry.minimum),
                            String(entry.maximum),
                          )}
                    </strong>
                  </div>
                {/each}
              {/each}
            </div>
          {/each}
        </div>
      </details>
    {/each}
  </section>
  <section id="uses" class="space-y-3">
    <h2 class="text-xl font-semibold">Recipes, quests and vendors</h2>
    <div class="divide-y border-y">
      {#each data.resources as plant (plant.id)}
        {#each plant.products as product (product.id)}
          {#if product.recipes.length + product.quests.length + product.vendors.length}
            {@const imagePath = data.items[product.id].imagePath}
            <details>
              <summary class="cursor-pointer py-3 font-medium">
                <span
                  class="inline-flex max-w-[94%] items-center gap-3 align-middle"
                >
                  <EntityIcon
                    src={imagePath ? generatedImageAsset(imagePath) : null}
                    alt=""
                    fallback={Leaf}
                  />
                  <span>{product.name}</span>
                  {#if product.recipes.length}<span
                      class="text-sm font-normal text-muted-foreground"
                    >
                      {product.recipes.length}
                      {product.recipes.length === 1 ? "recipe" : "recipes"}
                    </span>{/if}
                </span>
              </summary>
              <div
                class="grid gap-6 pb-6 pt-2 text-sm md:grid-cols-2 md:gap-10"
              >
                {#if product.recipes.length}
                  <div class="min-w-0">
                    <h3 class="mb-1 font-semibold">Recipes</h3>
                    <ul class="divide-y">
                      {#each product.recipes as recipe (recipe.input_id)}
                        <li
                          class="flex items-center justify-between gap-3 py-2.5"
                        >
                          {@render item(recipe.id, recipe.name)}
                          <span class="shrink-0 text-muted-foreground">
                            <span class="capitalize">{recipe.kind}</span>
                            <span
                              class="ml-1 inline-block min-w-8 rounded bg-muted px-1.5 py-1 text-center font-medium tabular-nums text-foreground"
                            >
                              <span class="sr-only">
                                {product.name} required
                              </span>×{recipe.amount}
                            </span>
                          </span>
                        </li>
                      {/each}
                    </ul>
                  </div>{/if}
                <div class="min-w-0 space-y-5">
                  {#if product.quests.length}
                    <div>
                      <h3 class="mb-1 font-semibold">Quests</h3>
                      <ul class="divide-y">
                        {#each product.quests as quest (quest.objective_id)}
                          <li
                            class="flex min-h-12 items-center justify-between gap-3 py-2"
                          >
                            <span class="flex items-center gap-2">
                              <QuestTypeIcon type={quest.quest_type} /><a
                                class="reference-link"
                                href="/quests/{quest.id}"
                              >
                                {quest.name}
                              </a>
                            </span>
                            <span
                              class="shrink-0 text-muted-foreground tabular-nums"
                            >
                              {quest.role === "gather_counter"
                                ? "Gather"
                                : "Requires"}
                              {quest.amount}
                            </span>
                          </li>
                        {/each}
                      </ul>
                    </div>{/if}
                  {#if product.vendors.length}
                    <div>
                      <h3 class="mb-2 font-semibold">Sold by</h3>
                      <ul class="space-y-2">
                        {#each product.vendors as vendor (vendor.id)}
                          <li>
                            <EntityLink
                              variant="reference"
                              href="/npcs/{vendor.id}"
                              name={vendor.name}
                              domain="npc"
                              entityId={vendor.id}
                              imageKind="primary"
                              imageAvailable={data.portraits[vendor.id]}
                              fallback={Store}
                              size={32}
                            />
                          </li>
                        {/each}
                      </ul>
                    </div>{/if}
                </div>
              </div>
            </details>
          {/if}
        {/each}
      {/each}
    </div>
  </section>
</div>
