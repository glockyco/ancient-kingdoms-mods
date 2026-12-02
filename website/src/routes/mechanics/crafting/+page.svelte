<script lang="ts">
  import Breadcrumb from "$lib/components/Breadcrumb.svelte";
  import MechanicsLink from "$lib/components/MechanicsLink.svelte";
  import PageSections from "$lib/components/PageSections.svelte";
  import { MECHANICS_SECTIONS } from "$lib/data/mechanics-sections";
  import Seo from "$lib/components/Seo.svelte";
  import * as Card from "$lib/components/ui/card";
</script>

<Seo
  title="Crafting and Augments - Ancient Kingdoms"
  description="How station recipes, the Crafting journal, and equipment augments work."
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
      <Card.Description
        >Put materials into a Craft Station to craft the recipe they match.</Card.Description
      >
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/UICraftingStation.cs:400-453 — the current station chooses a recipe whose ingredient names and quantities match the selected materials, preferring the recipe with more ingredients. -->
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
          >recipe list</a
        > for ingredients and results.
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
            >Craft Station</a
          >
          consumes the materials and always produces the result.
        </li>
        <li>
          <a
            href="/professions/cooking"
            class="text-blue-600 hover:underline dark:text-blue-400">Cooking</a
          >
          rolls for success after consuming ingredients.
          <!-- Source: server-scripts/UICraftingStation.cs:Craft — cooking is refused when GetSuccessProbCooking is below 0.1. -->
          The oven refuses a dish whose success chance is below 10%.
        </li>
        <li>
          <a
            href="/professions/alchemy"
            class="text-blue-600 hover:underline dark:text-blue-400">Alchemy</a
          > requires a learned recipe and rolls for success.
        </li>
      </ul>
      <!-- Source: server-scripts/Player.cs:15938-15952,16021-16037 — equipment receives its maximum durability; pack recipes add the final item in the pack's final quantity. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>Crafted equipment starts at its maximum durability.</li>
        <li>
          A pack recipe puts the pack's contents straight into your inventory
          instead of giving you a pack to open.
        </li>
      </ul>
      <!-- Source: server-scripts/Player.cs:14836-14849 and server-scripts/UIJournal.cs:120-127,389-422 and server-scripts/UICraftingDetail.cs:40-89 — successful crafts are recorded, and discovered entries display their ingredients and count. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>Your Crafting journal records successful crafts.</li>
        <li>
          A discovered entry shows its material quantities and the number of
          successful crafts.
        </li>
      </ul>
      <!-- Source: server-scripts/Player.cs:14951-14957 — after each result, Craft All crafts again while the station panel stays open. -->
      <!-- Source: server-scripts/UICraftingStation.cs:400-454 — a craft stops when no recipe matches the materials or the result does not fit in the inventory. -->
      <p>
        Craft All repeats while the station is open, until you run out of
        materials for a recipe or inventory space for its result.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="augments" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Attaching and Removing Augments</Card.Title>
      <Card.Description
        >Each equipment piece holds one augment.</Card.Description
      >
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/UICraftingStation.cs:53-69,142-159,288-315 and server-scripts/Player.cs:15852-15894 — two station materials trigger attachment, equipment and augment must be in inventory, and the client checks defensive category compatibility. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          Put an augment and an equipment piece from your inventory into a
          <a
            href="/items/craft_station"
            class="text-blue-600 dark:text-blue-400 hover:underline"
            >Craft Station</a
          >.
        </li>
        <li>Ammunition cannot receive an augment.</li>
        <li>
          <span class="block">Defensive augments fit armor and shields.</span>
          <span class="block"
            >Offensive augments fit weapons and other equipment.</span
          >
        </li>
      </ul>
      <!-- Source: server-scripts/Player.cs:15867-15894 and server-scripts/Inventory.cs:67-92 — attaching requires an unaugmented copy, consumes the loose augment, and returns the equipment with maximum durability. -->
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
      <!-- Source: server-scripts/UINpcTrading.cs:274-292,340-358 and server-scripts/PlayerNpcTrading.cs:565-586 — the removal service lists carried and equipped items; its price depends on augment quality, and it needs space for the returned augment. -->
      <div class="space-y-2">
        <p>
          An <a
            href="/npcs?npcs.role_keys=is_augmenter"
            class="text-blue-600 dark:text-blue-400 hover:underline"
            >augment-removal merchant</a
          >
          can detach an augment from carried or equipped gear.
        </p>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-sm">
            <thead
              ><tr class="border-b border-border"
                ><th class="py-2 pr-4 text-left font-medium">Augment Quality</th
                ><th class="py-2 text-right font-medium">Removal Price</th></tr
              ></thead
            >
            <tbody>
              <tr class="border-b border-border/50"
                ><td class="py-2 pr-4">Normal and Uncommon</td><td
                  class="py-2 text-right tabular-nums">5&#8239;000 gold</td
                ></tr
              >
              <tr class="border-b border-border/50"
                ><td class="py-2 pr-4">Magic</td><td
                  class="py-2 text-right tabular-nums">10&#8239;000 gold</td
                ></tr
              >
              <tr class="border-b border-border/50"
                ><td class="py-2 pr-4">Epic</td><td
                  class="py-2 text-right tabular-nums">15&#8239;000 gold</td
                ></tr
              >
              <tr
                ><td class="py-2 pr-4">Legendary</td><td
                  class="py-2 text-right tabular-nums">20&#8239;000 gold</td
                ></tr
              >
            </tbody>
          </table>
        </div>
        <p>
          Removal preserves the equipment and returns the augment to your
          inventory. Leave room for it.
        </p>
      </div>
      <!-- Source: server-scripts/UINpcTrading.cs:156-163 — selling augmented equipment displays an attached-augment warning. -->
      <p>Remove an augment before selling if you want to keep it.</p>
      <p>
        For general equipment repair, see <MechanicsLink
          section="inventory#durability-and-repair"
          >Equipment Durability and Repair</MechanicsLink
        >.
      </p>
    </Card.Content>
  </Card.Root>
</div>
