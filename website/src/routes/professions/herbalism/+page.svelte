<script lang="ts">
  import SectionHeading from "#lib/components/page/SectionHeading.svelte";
  import CharacterLink from "#lib/components/CharacterLink.svelte";
  import GatheringSetup from "#lib/components/professions/GatheringSetup.svelte";
  import { afterNavigate } from "$app/navigation";
  import { validCount, batchesNeeded } from "#lib/utils/quantities.ts";
  import GatheringStep from "#lib/components/professions/GatheringStep.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import QuestTypeIcon from "#lib/components/QuestTypeIcon.svelte";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import RowMap from "#lib/components/RowMap.svelte";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import ProfessionCalculator from "#lib/components/professions/ProfessionCalculator.svelte";
  import CalculatorResults from "#lib/components/professions/CalculatorResults.svelte";
  import SkillControl from "#lib/components/professions/SkillControl.svelte";
  import MasteryCurve from "#lib/components/professions/MasteryCurve.svelte";
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import GuideColumns from "#lib/components/professions/GuideColumns.svelte";
  import ProfessionGuide from "#lib/components/professions/ProfessionGuide.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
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
  let desired = $state<number | undefined>(10);
  let productId = $state("");
  const harvestOptions = $derived(
    data.resources
      .flatMap((plant) => plant.products.map((product) => ({ plant, product })))
      .sort((a, b) => a.product.name.localeCompare(b.product.name)),
  );
  const selection = $derived(
    harvestOptions.find((o) => o.product.id === productId) ?? harvestOptions[0],
  );
  let planning = $state(false);
  afterNavigate(({ to }) => {
    const requested = to?.url.searchParams.get("item");
    if (requested && harvestOptions.some((o) => o.product.id === requested)) {
      planning = true;
      productId = requested;
      const count = Number(to?.url.searchParams.get("quantity"));
      desired = validCount(count) ? count : 10;
    }
  });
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

  // Source: server-scripts/GatherItem.cs:OnInteractServer — foragingLevel gains stop at the cap and use the shared quadratic gain rule.
  function getSkillGainChance(): number {
    return (
      skillGainChance(PROFESSION_MECHANICS.herbalism.skillGain, skillLevel) *
      100
    );
  }

  // Source: server-scripts/GatherItem.cs:OnInteractServer — no gain at the cap, otherwise 1-3 divided by success and 1000.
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
    fallback="item"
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

<ProfessionGuide name={data.profession.name}>
  <ProfessionHeader
    profession={data.profession}
    sections={[
      { id: "how-it-works", label: "Harvesting" },
      { id: "calculator", label: "Calculator" },
      { id: "harvest-plan", label: "Quantities" },
      { id: "plants", label: "Plant Directory" },
      { id: "uses", label: "Uses" },
    ]}
  >
    Gather herbs for <a class="reference-link" href="/professions/alchemy">
      potions
    </a>
    and <a class="reference-link" href="/professions/cooking">meals</a>.
  </ProfessionHeader>
  <section id="how-it-works" class="space-y-4">
    <SectionHeading topic="gathering">Harvesting Plants</SectionHeading>
    <!-- Source: server-scripts/GatherItem.cs:Update,OnInteractServer — a growing plant is not ready and a low-skill attempt is refused. -->
    <!-- Source: server-scripts/GatherItem.cs:OnInteractServer — an allowed harvest starts regrowth before the success roll. -->
    <GuideColumns ordered>
      <GatheringStep title="Check the Plant">
        Choose a fully grown plant and leave room in your inventory. You need at
        least a 10% chance to harvest it.
      </GatheringStep><GatheringStep title="Harvest">
        Tier I harvests always succeed. At 10% Herbalism you can try all five
        tiers. Even a failed harvest starts the regrowth timer.
      </GatheringStep>
    </GuideColumns>
    <!-- Source: server-scripts/RegionalEvents.cs:RecordGather — a plant gathered in the region during The Apothecaries' Call advances its goal. -->
    <p class="text-sm text-muted-foreground">
      During <a
        class="reference-link"
        href="/mechanics/regional-events#regions"
      >
        The Apothecaries' Call
      </a>, gather plants in the event region to help meet the goal.
    </p>
  </section>

  <section id="calculator" class="space-y-4">
    <SectionHeading topic="chance">Herbalism Calculator</SectionHeading>
    <ProfessionCalculator
      title="Harvest Setup"
      reset={() => {
        skillLevel = 0;
        selectedTier = 0;
      }}
    >
      {#snippet controls()}
        <SkillControl
          label="Herbalism Skill"
          id="skill-slider"
          bind:value={skillLevel}
        />
        <fieldset class="js-only">
          <legend class="mb-2 text-sm">Plant Tier</legend>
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
        <GatheringSetup profession="herbalism" bind:skill={skillLevel} />
      {/snippet}
      <CalculatorResults
        label="Harvest Success"
        value={available ? Number(success.toFixed(2)) + "%" : "—"}
        secondaryLabel="Chance to gain skill per attempt"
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
  {#if selection}
    {@const { plant, product } = selection}
    {@const chance = getSuccessChance(plant.level)}
    <details
      id="harvest-plan"
      bind:open={planning}
      class="reference-disclosure"
    >
      <summary class="px-5"> How Many Harvests? </summary>
      <div class="grid border-t md:grid-cols-[2fr_3fr] text-sm">
        <div class="p-5 space-y-4 border-b md:border-b-0 md:border-r">
          <label class="block font-medium">
            Ingredient
            <select
              class="mt-2 block w-full min-h-11 rounded-lg border bg-background px-3"
              value={product.id}
              onchange={(event) => (productId = event.currentTarget.value)}
            >
              {#each harvestOptions as option (option.plant.id)}<option
                  value={option.product.id}
                >
                  {option.product.name}
                </option>{/each}
            </select>
          </label>
          <label class="flex items-center justify-between gap-2 font-medium">
            Quantity
            <input
              type="number"
              min="1"
              max="999999"
              bind:value={desired}
              class="min-h-11 w-28 rounded-lg border bg-background px-3 text-right"
            />
          </label>
          <p>
            {skillLevel}% Herbalism
            <a class="reference-link ml-2" href="#calculator">Change skill</a>
          </p>
        </div>
        <div class="p-5 space-y-3">
          <div class="flex items-center justify-between gap-2">
            {@render item(product.id, product.name)}<RowMap
              entityType="resource"
              row={plant}
            />
          </div>
          <div aria-live="polite" class="space-y-3">
            {#if validCount(desired)}
              {#if chance < successFloorPercent}<p class="font-medium">
                  You need at least a {successFloorPercent}% chance to harvest
                  this plant.
                </p>{/if}
              {#each product.yields.filter((y, index, rows) => rows.findIndex((r) => r.minimum === y.minimum && r.maximum === y.maximum) === index) as entry (entry.minimum + ":" + entry.maximum)}
                {@const bounds = batchesNeeded(
                  desired,
                  entry.minimum,
                  entry.maximum,
                )}
                <div>
                  {#if chance >= successFloorPercent && bounds}<p
                      class="font-medium"
                    >
                      <strong class="mr-1 text-xl tabular-nums">
                        {bounds.fewest === bounds.most
                          ? bounds.fewest
                          : formatRange(bounds.fewest, bounds.most)}
                      </strong>
                      successful {bounds.most === 1 ? "harvest" : "harvests"}
                    </p>{/if}
                  <p class="text-muted-foreground">
                    {#each product.yields.filter((y) => y.minimum === entry.minimum && y.maximum === entry.maximum) as location, i (location.zone_id)}{#if i},
                      {/if}<a
                        class="reference-link"
                        href="/zones/{location.zone_id}"
                      >
                        {location.zone}
                      </a>{/each}
                    · {entry.minimum === entry.maximum
                      ? entry.minimum
                      : formatRange(entry.minimum, entry.maximum)}
                    per harvest before bonuses
                  </p>
                </div>
              {/each}
              {#if chance >= successFloorPercent}<p>
                  {Number(chance.toFixed(2))}% success per attempt. {#if chance < 100}A
                    failed harvest gives no items and the plant must regrow.{/if}
                </p>{/if}
              {#each product.vendors as vendor (vendor.id)}
                <div
                  class="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                >
                  <CharacterLink
                    domain="npc"
                    id={vendor.id}
                    name={vendor.name}
                    portraits={data.portraits}
                  />
                  {#if vendor.gold !== null}<span>
                      <strong class="tabular-nums">
                        {formatNumber(vendor.gold * desired)}g
                      </strong>
                      for {desired} ({vendor.gold}g each)
                    </span>{/if}
                  {#if vendor.access}<span class="w-full text-muted-foreground">
                      {vendor.access}
                    </span>{/if}
                </div>
              {/each}
            {:else}<p>Enter a whole number from 1 to 999&#8239;999.</p>{/if}
          </div>
        </div>
      </div>
    </details>
  {/if}
  <section id="plants" class="space-y-4">
    <SectionHeading topic="details">
      Plant Directory ({data.resources.length})
    </SectionHeading>
    <!-- Source: server-scripts/GatherItem.cs:OnInteractServer — a harvest gives Random.Range(1, giftToPlayer.amount + 1) items before ApplyExtraGatherItemBonus. -->
    <p class="max-w-2xl text-sm text-muted-foreground">
      The yield range shows how much you can gather in one successful harvest
      before bonuses.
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
  <section id="uses" class="space-y-4">
    <SectionHeading topic="use">Recipes, Quests and Vendors</SectionHeading>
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
                    fallback="gathering"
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
                              fallback="shop"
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
</ProfessionGuide>
