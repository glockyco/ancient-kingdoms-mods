<script lang="ts">
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import { MECHANICS_SECTIONS } from "#lib/data/mechanics-sections.ts";
  import Seo from "#lib/components/Seo.svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
  import { getQualityTextColorClass } from "#lib/utils/format.ts";
  import type { ArrowItem } from "./+page.server";

  let { data } = $props();
  const grades = [0, 1, 2, 3, 4];
  const damageTypes = [
    "Physical",
    "Fire",
    "Cold",
    "Poison",
    "Disease",
    "Magic",
  ];
  const arrowAt = (grade: number, damageType: string) =>
    grade === 0 && damageType === "Physical"
      ? data.baseArrow
      : data.craftedArrows.find(
          (arrow) => arrow.grade === grade && arrow.damageType === damageType,
        );
  const oreFor = (grade: number) => data.ores.find((ore) => ore.sets === grade);
  const reagentsFor = (damageType: string) =>
    data.reagents.filter((reagent) => reagent.sets === damageType);
</script>

{#snippet link(item: ArrowItem, mode: "text" | "icon" = "text")}
  <ItemLink
    itemId={item.id}
    itemName={item.name}
    colorClass={getQualityTextColorClass(item.quality)}
    tooltipHtml={item.tooltipHtml}
    imageAvailable={item.imagePath}
    quality={item.quality}
    variant={mode === "icon" ? "reference" : "text"}
    size={mode === "icon" ? 32 : 28}
    iconOnly={mode === "icon"}
  />
{/snippet}

<Seo
  title="Crafting and Augments - Ancient Kingdoms"
  description="How station recipes, the Crafting journal, equipment augments, and arrow upgrades work."
  path="/mechanics/crafting"
/>

<div class="container mx-auto max-w-5xl space-y-8 p-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Mechanics", href: "/mechanics" },
      { label: "Crafting and Augments" },
    ]}
  />

  <h1 class="text-4xl font-bold">Crafting and Augments</h1>
  <PageSections sections={MECHANICS_SECTIONS["/mechanics/crafting"]} />

  <Card.Root id="crafting" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Crafting at a Station</Card.Title>
      <Card.Description>
        Put materials into a Craft Station to craft the recipe they match.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/UICraftingStation.cs:464-486 — the current station chooses a recipe whose ingredient names and quantities match the selected materials, preferring the recipe with more ingredients. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          Supply the materials and quantities listed in a station's recipe.
        </li>
        <li>
          You can add extra materials. If they match more than one recipe, the
          station chooses the recipe with the longest ingredient list.
        </li>
      </ul>
      <p>
        See the <a
          href="/recipes"
          class="text-blue-600 hover:underline dark:text-blue-400"
        >
          recipe list
        </a> for ingredients and results.
      </p>
      <!-- Source: server-scripts/Player.cs:UserCode_CmdCraftItem__NetworkIdentity__Int32 — Craft Station crafting checks output capacity and ingredients, then produces non-food results without a success roll; cooking is a separate success check. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          You need every listed material and enough inventory space for the
          result.
        </li>
        <li>
          Crafting at a <a
            href="/items/craft_station"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Craft Station
          </a>
          consumes the materials and always produces the result.
        </li>
        <li>
          <a
            href="/professions/cooking"
            class="text-blue-600 hover:underline dark:text-blue-400"
          >
            Cooking
          </a>
          rolls for success after consuming ingredients.
          <!-- Source: server-scripts/UICraftingStation.cs:Craft — cooking is refused when GetSuccessProbCooking is below 0.1. -->
          The oven refuses a dish whose success chance is below 10%.
        </li>
        <li>
          <a
            href="/professions/alchemy"
            class="text-blue-600 hover:underline dark:text-blue-400"
          >
            Alchemy
          </a> requires a learned recipe and rolls for success.
        </li>
      </ul>
      <!-- Source: server-scripts/Player.cs:16337-16351,16420-16436 — equipment receives its maximum durability; pack recipes add the final item in the pack's final quantity. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>Crafted equipment starts at its maximum durability.</li>
        <li>
          A pack recipe puts the pack's contents straight into your inventory
          instead of giving you a pack to open.
        </li>
      </ul>
      <!-- Source: server-scripts/Player.cs:15213-15226 and server-scripts/UIJournal.cs:120-127,389-422 and server-scripts/UICraftingDetail.cs:40-89 — successful crafts are recorded, and discovered entries display their ingredients and count. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>Your Crafting journal records successful crafts.</li>
        <li>
          A discovered entry shows its material quantities and the number of
          successful crafts.
        </li>
      </ul>
      <!-- Source: server-scripts/Player.cs:15328-15334 — after each result, Craft All crafts again while the station panel stays open. -->
      <!-- Source: server-scripts/UICraftingStation.cs:464-514 — a craft stops when no recipe matches the materials or the result does not fit in the inventory. -->
      <p>
        Craft All repeats while the station is open, until you run out of
        materials for a recipe or inventory space for its result.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="augments" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Attaching and Removing Augments</Card.Title>
      <Card.Description>
        Each equipment piece holds one augment.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/UICraftingStation.cs:69-85,158-175,323-350 and server-scripts/Player.cs:16251-16293 — two station materials trigger attachment, equipment and augment must be in inventory, and the client checks defensive category compatibility. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          Put an augment and an equipment piece from your inventory into a
          <a
            href="/items/craft_station"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Craft Station
          </a>.
        </li>
        <li>Ammunition cannot receive an augment.</li>
        <li>
          <span class="block">Defensive augments fit armor and shields.</span>
          <span class="block">
            Offensive augments fit weapons and other equipment.
          </span>
        </li>
      </ul>
      <!-- Source: server-scripts/Player.cs:16266-16293 and server-scripts/Inventory.cs:67-92 — attaching requires an unaugmented copy, consumes the loose augment, and returns the equipment with maximum durability. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>Attaching consumes the augment.</li>
        <li>
          Attaching an augment restores the equipment to full durability, even
          if it was damaged.
        </li>
      </ul>
      <!-- Source: server-scripts/PlayerEquipment.cs:282-381 — equipment and attached augment attributes are applied only while the equipped piece has positive durability. -->
      <p>
        Augments grant their bonuses only while the equipment is worn and has
        durability above zero.
      </p>
      <!-- Source: server-scripts/UINpcTrading.cs:370-388,436-454 and server-scripts/PlayerNpcTrading.cs:565-586 — the removal service lists carried and equipped items; its price depends on augment quality, and it needs space for the returned augment. -->
      <div class="space-y-2">
        <p>
          An <a
            href="/npcs?npcs.role_keys=is_augmenter"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            augment-removal merchant
          </a>
          can detach an augment from carried or equipped gear.
        </p>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-sm">
            <thead>
              <tr class="border-b border-border">
                <th class="py-2 pr-4 text-left font-medium">
                  Augment Quality
                </th><th class="py-2 text-right font-medium">Removal Price</th>
              </tr>
            </thead>
            <tbody>
              <tr class="border-b border-border/50">
                <td class="py-2 pr-4">Normal and Uncommon</td><td
                  class="py-2 text-right tabular-nums"
                >
                  5&#8239;000 gold
                </td>
              </tr>
              <tr class="border-b border-border/50">
                <td class="py-2 pr-4">Magic</td><td
                  class="py-2 text-right tabular-nums"
                >
                  10&#8239;000 gold
                </td>
              </tr>
              <tr class="border-b border-border/50">
                <td class="py-2 pr-4">Epic</td><td
                  class="py-2 text-right tabular-nums"
                >
                  15&#8239;000 gold
                </td>
              </tr>
              <tr>
                <td class="py-2 pr-4">Legendary</td><td
                  class="py-2 text-right tabular-nums"
                >
                  20&#8239;000 gold
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Removal preserves the equipment and returns the augment to your
          inventory. Leave room for it.
        </p>
      </div>
      <!-- Source: server-scripts/UINpcTrading.cs:240-247 — selling augmented equipment displays an attached-augment warning. -->
      <p>Remove an augment before selling if you want to keep it.</p>
      <p>
        For general equipment repair, see <MechanicsLink
          section="inventory#durability-and-repair"
        >
          Equipment Durability and Repair
        </MechanicsLink>.
      </p>
    </Card.Content>
  </Card.Root>

  <!-- Source: server-scripts/ArrowBatch.cs:Resolve,Cost; Player.cs:AtArrowBench — at a station that is not a cooking oven, an ore sets the grade and a reagent the damage type, one of each per 100 arrows. -->
  <!-- Source: server-scripts/TargetProjectileSkill.cs:309-321; AmmoItem.cs:CanUse,Use; MercenaryEquipment.cs:UserCode_CmdSelectArrows__Int32__Int32 — a readied stack adds 2% per grade to Archer Shot and replaces its damage type; only a Ranger readies one, and a Ranger mercenary uses the stack picked for it. -->
  <Card.Root id="arrows" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Upgrading Arrows</Card.Title>
      <Card.Description>
        Tip arrows with ore or a reagent to strengthen <a
          href="/skills/archer_shot"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          Archer Shot
        </a>.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <ul class="list-disc space-y-1 pl-5">
        <li>
          Put a stack of {@render link(data.baseArrow)} or crafted arrows with an
          ore, a reagent or both into a {@render link(data.craftStation)}.
        </li>
        <li>One ore and one reagent tip up to 100 arrows.</li>
        <li>
          Each grade adds 2% damage, and the reagent's damage type replaces
          physical damage.
        </li>
        <li>
          A <a
            href="/classes/ranger"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Ranger
          </a>
          clicks a stack to ready it. A
          <a
            href="/mercenaries"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Ranger mercenary
          </a> uses the stack you pick in its equipment window.
        </li>
      </ul>
      <!-- Rows hold the six damage types and columns the five grades, so the grid fits a phone without scrolling. Wider screens get more room between cells. -->
      <div class="overflow-x-auto">
        <table
          class="mx-auto border-separate border-spacing-1 text-sm sm:border-spacing-x-3 sm:border-spacing-y-2"
        >
          <thead>
            <tr>
              <td></td>
              {#each grades as grade (grade)}
                {@const ore = oreFor(grade)}
                <th
                  scope="col"
                  class="rounded-md bg-muted/40 px-0.5 py-1.5 align-bottom font-medium text-foreground sm:px-2 sm:py-2"
                >
                  {#if ore}
                    <span class="flex justify-center">
                      {@render link(ore, "icon")}
                    </span>
                    <span class="mt-1 block tabular-nums">+{grade * 2}%</span>
                  {:else}
                    <span class="block leading-tight">No ore</span>
                  {/if}
                </th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each damageTypes as damageType (damageType)}
              <tr>
                <th
                  scope="row"
                  class="rounded-md bg-muted/40 px-1.5 py-1 text-center font-medium text-foreground sm:px-3 sm:py-1.5"
                >
                  <span class="flex justify-center gap-0.5">
                    {#each reagentsFor(damageType) as reagent (reagent.id)}
                      {@render link(reagent, "icon")}
                    {/each}
                  </span>
                  <span class="block">{damageType}</span>
                </th>
                {#each grades as grade (grade)}
                  {@const arrow = arrowAt(grade, damageType)}
                  <td class="text-center">
                    {#if arrow}{@render link(arrow, "icon")}{/if}
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </Card.Content>
  </Card.Root>
</div>
