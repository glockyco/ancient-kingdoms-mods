<script lang="ts">
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import { MECHANICS_SECTIONS } from "#lib/data/mechanics-sections.ts";
  import Seo from "#lib/components/Seo.svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
  import { HOUSE_CHEST_SLOT_RANGES } from "#lib/inventory/house-chests.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();
  const byRole = (...roles: (string | null)[]) =>
    data.furniture.filter((piece) => roles.includes(piece.role));
</script>

<!-- One table per use, with the use explained once above it. A single table with
     a use column repeats the use on every row and doesn't fit a phone. -->
{#snippet furnitureTable(pieces: typeof data.furniture, showSlots = false)}
  <div class="overflow-x-auto">
    <table class="w-full border-collapse text-sm">
      <thead>
        <tr class="border-b border-border text-foreground">
          <th class="py-2 pr-4 text-left font-medium">Furniture</th>
          {#if showSlots}
            <th class="py-2 pr-4 text-left font-medium">Slots</th>
          {/if}
          <th class="py-2 pr-4 text-right font-medium">Price</th>
        </tr>
      </thead>
      <tbody>
        {#each pieces as piece (piece.id)}
          {@const slots = HOUSE_CHEST_SLOT_RANGES.get(piece.id)}
          <tr class="border-b border-border/50 hover:bg-muted/30">
            <td class="py-2 pr-4 font-medium">
              <ItemLink
                itemId={piece.id}
                itemName={piece.name}
                quality={piece.quality}
                tooltipHtml={piece.tooltip_html}
                imageAvailable={data.itemIconPaths[piece.id]}
                variant="reference"
                fallback="item"
              />
            </td>
            {#if showSlots}
              <td class="py-2 pr-4 font-mono whitespace-nowrap">
                {slots ? `${slots[0]} to ${slots[1]}` : ""}
              </td>
            {/if}
            <td class="py-2 pr-4 text-right font-mono">
              {formatNumber(piece.structure_price)}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/snippet}

<Seo
  title="Housing and Appearance - Ancient Kingdoms"
  description="How to travel home, place home furniture, visit a barber, and use the costume wardrobe."
  path="/mechanics/housing"
/>

<div class="container mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Mechanics", href: "/mechanics" },
      { label: "Housing and Appearance" },
    ]}
  />

  <h1 class="text-3xl font-bold">Housing and Appearance</h1>
  <PageSections sections={MECHANICS_SECTIONS["/mechanics/housing"]} />
  <Card.Root id="return-home" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="house">Return Home</Card.Title>
      <Card.Description>
        The house button in your inventory takes you to your house.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/UIInventoryTravelSlots.cs:OpenHomes; server-scripts/Player.cs:UserCode_CmdStartHomeTravel__String,UserCode_CmdTravelHome__String,GetHomeTravelFailure — the house button casts Teleport, then moves you to the house's return point, and refuses in combat. -->
      <p>
        Click the house at the top right of your equipment in the inventory
        window. After a 1.5-second cast, you arrive at your house. The cast
        dismounts you, and you can't start it in combat.
      </p>
      <!-- Source: server-scripts/UIInventoryTravelSlots.cs:Update — the house button is interactable, and drawn at full strength, only while the account owns a house. -->
      <p>
        The button stays dimmed until your account owns a house. See <a
          href="/mechanics/inventory#house-chests"
          class="reference-link"
        >
          house chests and shared storage
        </a> for buying one.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="furniture" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="craft">
        Furniture and Home Workstations
      </Card.Title>
      <Card.Description>
        Buy furniture for your account's house. Moving it costs no gold.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/CustomStrucUI.cs:Start,Update and server-scripts/StrucItemUi.cs:SetPreviewId — the house catalog lists furniture and prices and opens only in a zone belonging to the player's account. -->
      <p>
        The house panel lists furniture and its gold price while you are at a
        house owned by your account.
      </p>
      <p>
        See
        <a href="/mechanics/inventory#house-chests" class="reference-link">
          house chests and shared storage
        </a> for buying a house.
      </p>
      <!-- Source: server-scripts/CustomStrucUI.cs:Update and server-scripts/Player.cs:UserCode_CmdSpawnStruc__Int32__String__Vector3__Quaternion — placement requires a footprint inside the owned buildable zone without a structure overlap; gold is deducted when the structure is created. -->
      <!-- Source: server-scripts/CustomStrucUI.cs:RemoveButton,MoveStructureButton,Update and server-scripts/Player.cs:UserCode_CmdMoveStruc__UInt32__String__Vector3__Quaternion,UserCode_CmdRemoveStruc__UInt32 — movement repositions an owned structure without charging gold; confirmed removal deletes it and refunds its catalog price. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          A new piece must fit inside your house's buildable area without
          overlapping another structure.
        </li>
        <li>
          You pay the price shown in the house panel when you place the piece.
        </li>
        <li>Use Move mode to rearrange your furniture for free.</li>
        <li>
          Remove mode destroys the selected furniture after you confirm. You get
          its full price back.
        </li>
      </ul>

      <div id="furniture-workstations" class="space-y-2">
        <h3 class="font-medium text-foreground">Workstations</h3>
        <!-- Source: server-scripts/HousingManager.cs:strucItems and server-scripts/CustomStrucUI.cs:Start and server-scripts/CraftingStation.cs:itemsCrafting,isCookingOven,OnInteractClient and server-scripts/Player.cs:UserCode_CmdMakePotion__Int32,UserCode_CmdCraftItem__NetworkIdentity__Int32 — placed workstation structures retain their station ingredients and learned-recipe checks. -->
        <p>
          Home workstations use the same ingredients and recipes as stations
          elsewhere. Each workstation's page lists its recipes.
        </p>
        <p>An Alchemy Workbench requires learned potion recipes.</p>
        <p>
          See <MechanicsLink section="crafting#crafting">
            Crafting at a Station
          </MechanicsLink>,
          <a href="/professions/cooking" class="reference-link">Cooking</a>, and
          <a href="/professions/alchemy" class="reference-link">Alchemy</a>.
        </p>
        {@render furnitureTable(byRole("workstation"))}
      </div>

      <div id="furniture-chests" class="space-y-2">
        <h3 class="font-medium text-foreground">Chests</h3>
        <p>
          Each chest opens its own range of your <a
            href="/mechanics/inventory#house-chests"
            class="reference-link"
          >
            shared storage
          </a>.
        </p>
        {@render furnitureTable(byRole("house_chest"), true)}
      </div>

      <div id="furniture-beds" class="space-y-2">
        <h3 class="font-medium text-foreground">Beds</h3>
        <!-- Source: server-scripts/Structure.cs:isBed and server-scripts/Player.cs:AddSleepBuff — resting in a placed bed grants GameManager.sleepingBuff. -->
        <p>
          Rest in a placed bed for <a
            href="/skills/{data.restBuff.id}"
            class="reference-link"
          >
            {data.restBuff.name}
          </a>, which lasts {formatNumber(data.restBuff.duration_seconds / 60)} minutes.
        </p>
        {@render furnitureTable(byRole("bed"))}
      </div>

      <div id="furniture-bookshelf" class="space-y-2">
        <h3 class="font-medium text-foreground">Wardrobe and Bookshelf</h3>
        <p>
          The Wardrobe lets you select <a
            href="#appearance"
            class="reference-link"
          >
            saved appearances
          </a>.
        </p>
        <!-- Source: server-scripts/Bookcase.cs:IsInRange,TryGetLibrary,SelectTitles,BooksPerShelf; Database.cs:GetHouseLibraryBooks; Player.cs:UserCode_CmdBrowseBookcase__NetworkIdentity__String,LearnBook; BookItem.cs:libraryDifficulty — any player within 2 yd of a bookcase in its owner's house sees up to 6 books per bookcase the owner placed there, taken from the owner's account library in libraryDifficulty order, and can learn a listed book they have not read. -->
        <p>
          Each Bookshelf holds up to 6 of the books that characters on the house
          owner's account have read, so more shelves show more books. The
          shelves fill with the easiest books to find first. Any character,
          including a visitor, can open a shelf from within 2 yd and read a book
          there that it has not read yet, which grants the book's attribute
          bonus.
        </p>
        {@render furnitureTable(byRole("wardrobe", "bookcase"))}
      </div>

      <div id="furniture-decoration" class="space-y-2">
        <h3 class="font-medium text-foreground">Decoration</h3>
        <p>These pieces only decorate your house.</p>
        {@render furnitureTable(byRole(null))}
      </div>
    </Card.Content>
  </Card.Root>

  <Card.Root id="appearance" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="character">
        Barbers and Appearance
      </Card.Title>
      <Card.Description>
        Change your appearance at a barber or select saved outfits from your
        wardrobe.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Player.cs:IsBarberSessionValid,HasActiveAppearanceIllusion,UserCode_CmdStartBarber__NetworkIdentity,UserCode_CmdApplyBarberAppearance__String__String__String__String__String — requires a living player outside combat, within 2.5 yd of a living barber, without an illusion buff or Reaper Form; 100 gold is charged on Apply. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          A <a href="/npcs?npcs.role_keys=is_barber" class="reference-link">
            barber
          </a> changes your appearance for 100 gold.
        </li>
        <li>
          Visit while alive and out of combat, within 2.5 yd of the barber.
          Appearance-changing illusions and
          <a href="/skills/reaper_form" class="reference-link"> Reaper Form </a> prevent
          a visit.
        </li>
        <li>Have 100 gold available. You pay only when you Apply.</li>
        <li>
          <!-- Source: server-scripts/Player.cs:UpdateServer_BARBER,IsBarberSessionValid -->
          Entering combat, dying, being stunned or feared, or moving more than 2.5
          yd from the barber cancels the session.
        </li>
      </ul>
      <!-- Source: server-scripts/BarberAppearanceOptions.cs:GetHairStyles,GetSecondaryStyles,GetHairLabel,GetSecondaryLabel,SupportsColors and server-scripts/Player.cs:UserCode_CmdApplyBarberAppearance__String__String__String__String__String — race and gender determine available hair, secondary styles, and colors; only hair, beard, and eye appearance fields change. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>Style choices depend on your current race and gender.</li>
        <li>
          Felarii choose Pattern. Drassar choose Crest and Body Type. Male
          Humans, male Dwarves, and male Fire Goblins can choose Beard.
        </li>
        <li>
          Every race except Felarii and Drassar can change hair and eye colors.
        </li>
      </ul>
      <!-- Source: server-scripts/UIBarber.cs:OnColorChanged,PreviewCurrentAppearance,Apply,Cancel and server-scripts/Player.cs:PreviewBarberAppearance,RestoreBarberAppearancePreview — the preview changes the local appearance, hair color updates beard color, and Cancel restores the prior appearance without payment. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>Hair color changes beard color at the same time.</li>
        <li>Preview is free. Cancel keeps your previous appearance.</li>
      </ul>
      <!-- Source: server-scripts/EquipmentItem.cs:Use, server-scripts/Player.cs:UserCode_TargetRpcSaveCostume__String and server-scripts/Database.cs:SaveNewCostume,GetCostumes — using costume equipment consumes the item and stores its appearance for that character. -->
      <p>
        Using a costume item consumes it and saves its appearance to your
        character's wardrobe.
      </p>
      <!-- Source: server-scripts/Structure.cs:OnClick and server-scripts/UIWardrobe.cs:Start,Update,ShowWardrobe and server-scripts/Player.cs:UserCode_CmdEquipCostume__String__String — wardrobe furniture opens the saved appearances, with independent head, chest, and leg skin slots that can be cleared. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          <a href="/items/wardrobe" class="reference-link"> Wardrobe </a> furniture
          lets you select or clear saved Head, Chest, and Legs appearances.
        </li>
        <li>
          Those appearance slots change the displayed outfit without replacing
          equipment.
        </li>
      </ul>
      <!-- Source: server-scripts/GatherItem.cs:OnInteractFishServer — after a successful spot check, each selected Fisherman's costume piece adds 0.02 to the chance of receiving the selected fish from that spot. -->
      <p>
        The <a href="/items/fishermans_hat" class="reference-link">
          Fisherman's Hat
        </a>,
        <a href="/items/fishermans_garb" class="reference-link">
          Fisherman's Garb
        </a>, and
        <a href="/items/fishermans_trousers" class="reference-link">
          Fisherman's Trousers
        </a> each add 2% to the chance of catching a fish listed for that spot after
        a bite. Select their appearances in the wardrobe to receive the bonus.
      </p>
      <p>All three add 6% to the catch chance.</p>
      <p>
        See <a href="/professions/fishing" class="reference-link"> Fishing </a> for
        the separate catch checks.
      </p>
    </Card.Content>
  </Card.Root>
</div>
