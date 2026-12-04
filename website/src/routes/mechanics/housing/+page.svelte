<script lang="ts">
  import Package from "@lucide/svelte/icons/package";
  import Breadcrumb from "$lib/components/Breadcrumb.svelte";
  import ItemLink from "$lib/components/ItemLink.svelte";
  import MechanicsLink from "$lib/components/MechanicsLink.svelte";
  import PageSections from "$lib/components/PageSections.svelte";
  import { MECHANICS_SECTIONS } from "$lib/data/mechanics-sections";
  import Seo from "$lib/components/Seo.svelte";
  import * as Card from "$lib/components/ui/card";
  import { HOUSE_CHEST_SLOT_RANGES } from "$lib/inventory/house-chests";
  import { formatNumber } from "$lib/utils/format";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();
  const link = "text-blue-600 hover:underline dark:text-blue-400";
</script>

<Seo
  title="Housing and Appearance - Ancient Kingdoms"
  description="How to travel home, place home furniture, visit a barber, and use the costume wardrobe."
  path="/mechanics/housing"
/>

<div class="container mx-auto max-w-5xl space-y-8 p-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Mechanics", href: "/mechanics" },
      { label: "Housing and Appearance" },
    ]}
  />

  <h1 class="text-4xl font-bold">Housing and Appearance</h1>
  <PageSections sections={MECHANICS_SECTIONS["/mechanics/housing"]} />
  <Card.Root id="return-home" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Return Home</Card.Title>
      <Card.Description
        >The house button in your inventory takes you to your house.</Card.Description
      >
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
          class="text-blue-600 hover:underline dark:text-blue-400"
          >house chests and shared storage</a
        > for buying one.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="furniture" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Furniture and Home Workstations</Card.Title>
      <Card.Description
        >Buy furniture for your account's house. Moving it costs no gold.</Card.Description
      >
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/CustomStrucUI.cs:85-96,213-257 and server-scripts/StrucItemUi.cs:27-45 — the house catalog lists furniture and prices and opens only in a zone belonging to the player's account. -->
      <p>
        The house panel lists furniture and its gold price while you are at a
        house owned by your account.
      </p>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-border text-foreground">
              <th class="py-2 pr-4 text-left font-medium">Furniture</th>
              <th class="py-2 pr-4 text-right font-medium">Price</th>
              <th class="py-2 pr-4 text-left font-medium">Use</th>
            </tr>
          </thead>
          <tbody>
            {#each data.furniture as piece (piece.id)}
              <tr class="border-b border-border/50 hover:bg-muted/30">
                <td class="py-2 pr-4 font-medium">
                  <ItemLink
                    itemId={piece.id}
                    itemName={piece.name}
                    quality={piece.quality}
                    tooltipHtml={piece.tooltip_html}
                    imageAvailable={data.itemIconPaths[piece.id]}
                    variant="reference"
                    fallback={Package}
                  />
                </td>
                <td class="py-2 pr-4 text-right font-mono"
                  >{formatNumber(piece.structure_price)}</td
                >
                <td class="py-2 pr-4">
                  {#if piece.role === "workstation"}
                    Workstation, see its recipes
                  {:else if piece.role === "bed"}
                    <a href="#furniture-beds" class={link}>Rest</a> for
                    <a href="/skills/{data.restBuff.id}" class={link}
                      >{data.restBuff.name}</a
                    >
                  {:else if piece.role === "wardrobe"}
                    <a href="#appearance" class={link}
                      >Select saved appearances</a
                    >
                  {:else if piece.role === "bookcase"}
                    <a href="#furniture-bookshelf" class={link}
                      >Reread learned books</a
                    >
                  {:else if piece.role === "house_chest"}
                    {@const slots = HOUSE_CHEST_SLOT_RANGES.get(piece.id)}
                    <a href="/mechanics/inventory#house-chests" class={link}
                      >Shared storage</a
                    >{#if slots}, slots {slots[0]} to {slots[1]}{/if}
                  {:else}
                    Decoration
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p>
        See
        <a
          href="/mechanics/inventory#house-chests"
          class="text-blue-600 dark:text-blue-400 hover:underline"
          >house chests and shared storage</a
        > for buying a house and placing chests.
      </p>
      <!-- Source: server-scripts/CustomStrucUI.cs:267-361 and server-scripts/Player.cs:UserCode_CmdSpawnStruc__Int32__String__Vector3__Quaternion — placement requires a footprint inside the owned buildable zone without a structure overlap; gold is deducted when the structure is created. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          A new piece must fit inside your house's buildable area without
          overlapping another structure.
        </li>
        <li>
          You pay the price shown in the house panel when you place the piece.
        </li>
      </ul>
      <!-- Source: server-scripts/CustomStrucUI.cs:158-171,323-329,364-418 and server-scripts/Player.cs:UserCode_CmdMoveStruc__UInt32__String__Vector3__Quaternion,UserCode_CmdRemoveStruc__UInt32 — movement repositions an owned structure without charging gold; confirmed removal deletes it and refunds its catalog price. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>Use Move mode to rearrange your furniture for free.</li>
        <li>
          Remove mode destroys the selected furniture after you confirm. You get
          its full price back.
        </li>
      </ul>
      <!-- Source: server-scripts/HousingManager.cs:18-19 and server-scripts/CustomStrucUI.cs:85-96 and server-scripts/CraftingStation.cs:9,19,52-65 and server-scripts/Player.cs:15861-15878,16167-16213 — placed workstation structures retain their station ingredients and learned-recipe checks. -->
      <!-- Source: server-scripts/HousingManager.cs:strucItems — the 0.9.35.5 house catalog, read in the running game, offers a Craft Station, Cooking Oven, Alchemy Workbench and Scribing Table. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          Home workstations include a <a
            href="/items/craft_station"
            class="text-blue-600 dark:text-blue-400 hover:underline"
            >Craft Station</a
          >,
          <a
            href="/items/cooking_oven"
            class="text-blue-600 dark:text-blue-400 hover:underline"
            >Cooking Oven</a
          >,
          <a
            href="/items/alchemy_workbench"
            class="text-blue-600 dark:text-blue-400 hover:underline"
            >Alchemy Workbench</a
          >, and
          <a
            href="/items/scribing_table"
            class="text-blue-600 dark:text-blue-400 hover:underline"
            >Scribing Table</a
          >.
        </li>
        <li>
          Home workstations use the same ingredients and recipes as stations
          elsewhere.
        </li>
        <li>An Alchemy Workbench requires learned potion recipes.</li>
      </ul>
      <!-- Source: server-scripts/Bookcase.cs:IsInRange,OnInteractServer; UIBooks.cs:ShowLibrary; Database.cs:GetBooksReadByOtherCharacters — a placed bookcase opens within 2 yd for the owning account and lists the learned books of every character on the account by name, without the learn button. -->
      <!-- Source: server-scripts/HousingManager.cs:strucItems — in the running 0.9.35.5 game, the Bookshelf is the only catalog structure whose prefab carries a Bookcase component. -->
      <ul id="furniture-bookshelf" class="list-disc space-y-1 pl-5">
        <li>
          A placed <a
            href="/items/bookshelf"
            class="text-blue-600 dark:text-blue-400 hover:underline"
            >Bookshelf</a
          > lets you reread every book any of your characters has learned, listed
          by name.
        </li>
        <li>
          Only characters on the house owner's account can open it, from within
          2 yd.
        </li>
      </ul>
      <!-- Source: server-scripts/Structure.cs:isBed and server-scripts/Player.cs:UserCode_CmdSleeping,AddSleepBuff — confirming rest within 2 yd stuns for 6 seconds, then grants GameManager.sleepingBuff to the player and each living active mercenary and removes their debuffs. -->
      <ul id="furniture-beds" class="list-disc space-y-1 pl-5">
        <li>
          Click a placed bed from within 2 yd and confirm to rest. You can't act
          for 6 seconds.
        </li>
        <li>
          You then get <a href="/skills/{data.restBuff.id}" class={link}
            >{data.restBuff.name}</a
          >
          for {formatNumber(data.restBuff.duration_seconds / 60)} minutes, and rest
          removes your debuffs. Your active mercenaries get the same.
        </li>
      </ul>
      <p>
        See <MechanicsLink section="crafting#crafting"
          >Crafting at a Station</MechanicsLink
        >,
        <a
          href="/professions/cooking"
          class="text-blue-600 hover:underline dark:text-blue-400">Cooking</a
        >, and
        <a
          href="/professions/alchemy"
          class="text-blue-600 hover:underline dark:text-blue-400">Alchemy</a
        >.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="appearance" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Barbers and Appearance</Card.Title>
      <Card.Description
        >Change your appearance at a barber or select saved outfits from your
        wardrobe.</Card.Description
      >
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Player.cs:IsBarberSessionValid,HasActiveAppearanceIllusion,UserCode_CmdStartBarber__NetworkIdentity,UserCode_CmdApplyBarberAppearance__String__String__String__String__String — requires a living player outside combat, within 2.5 yd of a living barber, without an illusion buff or Reaper Form; 100 gold is charged on Apply. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          A <a
            href="/npcs?npcs.role_keys=is_barber"
            class="text-blue-600 dark:text-blue-400 hover:underline">barber</a
          > changes your appearance for 100 gold.
        </li>
        <li>
          Visit while alive and out of combat, within 2.5 yd of the barber.
          Appearance-changing illusions and
          <a
            href="/skills/reaper_form"
            class="text-blue-600 dark:text-blue-400 hover:underline"
            >Reaper Form</a
          > prevent a visit.
        </li>
        <li>Have 100 gold available. You pay only when you Apply.</li>
        <li>
          <!-- Source: server-scripts/Player.cs:UpdateServer_BARBER,IsBarberSessionValid -->
          Entering combat, dying, being stunned or feared, or moving more than 2.5
          yd from the barber cancels the session.
        </li>
      </ul>
      <!-- Source: server-scripts/BarberAppearanceOptions.cs:8-75 and server-scripts/Player.cs:11719-11742 — race and gender determine available hair, secondary styles, and colors; only hair, beard, and eye appearance fields change. -->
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
      <!-- Source: server-scripts/UIBarber.cs:503-519,530-562 and server-scripts/Player.cs:7404-7446 — the preview changes the local appearance, hair color updates beard color, and Cancel restores the prior appearance without payment. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>Hair color changes beard color at the same time.</li>
        <li>Preview is free. Cancel keeps your previous appearance.</li>
      </ul>
      <!-- Source: server-scripts/EquipmentItem.cs:330-342, server-scripts/Player.cs:16966-16977 and server-scripts/Database.cs:2064-2080 — using costume equipment consumes the item and stores its appearance for that character. -->
      <p>
        Using a costume item consumes it and saves its appearance to your
        character's wardrobe.
      </p>
      <!-- Source: server-scripts/Structure.cs:154-161 and server-scripts/UIWardrobe.cs:38-57,97-118,146-180 and server-scripts/Player.cs:17035-17053 — wardrobe furniture opens the saved appearances, with independent head, chest, and leg skin slots that can be cleared. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          <a
            href="/items/wardrobe"
            class="text-blue-600 dark:text-blue-400 hover:underline">Wardrobe</a
          > furniture lets you select or clear saved Head, Chest, and Legs appearances.
        </li>
        <li>
          Those appearance slots change the displayed outfit without replacing
          equipment.
        </li>
      </ul>
      <!-- Source: server-scripts/GatherItem.cs:OnInteractFishServer — after a successful spot check, each selected Fisherman's costume piece adds 0.02 to the chance of receiving the selected fish from that spot. -->
      <p>
        The <a
          href="/items/fishermans_hat"
          class="text-blue-600 dark:text-blue-400 hover:underline"
          >Fisherman's Hat</a
        >,
        <a
          href="/items/fishermans_garb"
          class="text-blue-600 dark:text-blue-400 hover:underline"
          >Fisherman's Garb</a
        >, and
        <a
          href="/items/fishermans_trousers"
          class="text-blue-600 dark:text-blue-400 hover:underline"
          >Fisherman's Trousers</a
        > each add 2% to the chance of catching a fish listed for that spot after
        a bite. Select their appearances in the wardrobe to receive the bonus.
      </p>
      <p>All three add 6% to the catch chance.</p>
      <p>
        See <a
          href="/professions/fishing"
          class="text-blue-600 hover:underline dark:text-blue-400">Fishing</a
        > for the separate catch checks.
      </p>
    </Card.Content>
  </Card.Root>
</div>
