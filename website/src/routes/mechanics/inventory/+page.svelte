<script lang="ts">
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import Package from "@lucide/svelte/icons/package";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import { MECHANICS_SECTIONS } from "#lib/data/mechanics-sections.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
  import Calculation from "#lib/components/Calculation.svelte";
  import { repairCost, merchantPrice } from "#lib/calculation/inventory.ts";
  import { EQUIPMENT_TEMPLATE_COSTS } from "#lib/data/equipment-templates.ts";
  import {
    SOURCE_TYPE_CONFIG,
    type ItemSourceType,
  } from "#lib/constants/source-types.ts";
  import { formatNumber, getQualityTextColorClass } from "#lib/utils/format.ts";
  import { reputationTierName } from "#lib/utils/reputation.ts";
  import type {
    BackpackSource,
    HouseStorageLocation,
    InventoryMechanicsPageData,
  } from "./+page.server";

  const MAX_VISIBLE_SOURCES_PER_TYPE = 3;
  const BANK_TAB_COSTS = [
    0, 200, 1000, 2000, 5000, 10000, 15000, 20000, 50000, 100000,
  ];
  const BANK_TAB_ROWS = BANK_TAB_COSTS.map((cost, index) => ({
    tab: index + 1,
    cost,
    totalSlots: (index + 1) * 30,
  }));
  const EQUIPMENT_TEMPLATE_ROWS = EQUIPMENT_TEMPLATE_COSTS.map(
    (cost, index) => ({
      template: index + 1,
      cost,
    }),
  );

  let { data }: { data: InventoryMechanicsPageData } = $props();

  function getHouseRequirement(house: HouseStorageLocation): string {
    if (house.faction_id && house.faction_required > 0) {
      return `${reputationTierName(data.reputationTiers, house.faction_required)} (${formatNumber(house.faction_required)})`;
    }
    if (house.faction_id) return "No reputation requirement";
    return "None recorded";
  }

  function getSourcesByType(
    sources: BackpackSource[],
  ): [ItemSourceType, BackpackSource[]][] {
    const grouped: [ItemSourceType, BackpackSource[]][] = [];

    for (const source of sources) {
      const group = grouped.find(([type]) => type === source.type);
      if (group) {
        group[1].push(source);
      } else {
        grouped.push([source.type, [source]]);
      }
    }

    return grouped;
  }

  function visibleSources(sources: BackpackSource[]): BackpackSource[] {
    return sources.slice(0, MAX_VISIBLE_SOURCES_PER_TYPE);
  }
</script>

<Seo
  title="Inventory Mechanics - Ancient Kingdoms"
  description="Inventory, the Combined Backpack, bank tabs, account-shared house chests, merchants, equipment, and consumables in Ancient Kingdoms."
  path="/mechanics/inventory"
/>

<div class="container mx-auto max-w-5xl space-y-8 p-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Mechanics", href: "/mechanics" },
      { label: "Inventory" },
    ]}
  />

  <h1 class="text-4xl font-bold">Inventory Mechanics</h1>

  <PageSections sections={MECHANICS_SECTIONS["/mechanics/inventory"]} />

  <Card.Root id="overview" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Storage at a Glance</Card.Title>
      <Card.Description>
        Compare storage capacity for one character with storage shared across
        your account.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-6">
      <ScrollRegion label="Storage capacity">
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-border">
              <th class="py-2 pr-4 text-left font-medium">Storage</th>
              <th class="py-2 pr-4 text-left font-medium">Scope</th>
              <th class="py-2 pr-4 text-left font-medium">Capacity</th>
              <th class="py-2 text-left font-medium">How to Expand</th>
            </tr>
          </thead>
          <tbody>
            <!-- Source: server-scripts/UIHousing.cs:Start — online houses are bound to the server on which they were purchased. -->
            <!-- Source: server-scripts/UIInventoryTravelSlots.cs:Initialize; server-scripts/PlayerInventory.cs:UserCode_CmdSwapMount__Int32__Int32__Int32 — the equipment's mount slot holds one mount, swapped out of the bag slot it came from. -->
            {#each [["Inventory", "Character", "24 base inventory slots plus backpack storage", "Equip backpacks"], ["Backpack slots", "Character", "9 dedicated bag slots", "Fixed"], ["Mount slot", "Character", "1 mount, outside your bags", "Fixed"], ["Bank item storage", "Character", "300 slots, 30 per tab", "Unlock bank tabs with gold"], ["House chests", "Account (on the server where you bought the house)", "560 slots, 8 chest sections", "Buy a house, then buy chests"], ["Banked gold", "Account", "Separate gold vault", "Fixed"], ["Equipment", "Character", "16 equipped slots", "Fixed"], ["Keys", "Character", "Separate key storage", "Fixed"]] as row (row[0])}
              <tr class="border-b border-border/50 hover:bg-muted/30">
                <td class="py-2 pr-4 font-medium">{row[0]}</td>
                <td class="py-2 pr-4">{row[1]}</td>
                <td class="py-2 pr-4">{row[2]}</td>
                <td class="py-2">{row[3]}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ScrollRegion>
    </Card.Content>
  </Card.Root>

  <Card.Root id="backpacks" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Backpacks</Card.Title>
      <Card.Description>
        Equip up to nine backpacks in the Combined Backpack window. Each bag
        adds storage beyond your 24 base inventory slots.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-5">
      <ul class="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>
          <!-- Source: server-scripts/UIBigBackpack.cs:ShowBigBackpack; GameManager.cs:OnBackpackKeyPressed — the Backpack input action shows or hides the UIBigBackpack panel. -->Open
          the Combined Backpack window with the Backpack key (default
          <kbd
            class="rounded border border-border bg-muted px-1 py-0.5 font-mono text-sm"
          >
            B
          </kbd>) or the skillbar button.
        </li>
        <li>
          <!-- Source: server-scripts/PlayerInventory.cs:1084-1090 — backpack slots reject non-backpack items. -->Backpack
          slots accept backpacks only.
        </li>
        <li>
          <!-- Source: server-scripts/PlayerInventory.cs:1138-1152 and server-scripts/BackpackItem.cs:7,11-18 — only backpacks marked Unique are blocked when the same name is already equipped. -->
          <span class="block">
            You can equip only one of each Unique backpack.
          </span>
          <span class="block">
            You can equip multiple copies of other backpacks.
          </span>
        </li>
        <li>
          <!-- Source: server-scripts/UIBigBackpack.cs:320-332; server-scripts/PlayerInventory.cs:2950-2970,1305-1326 — clicking an equipped backpack moves it to the first empty base slot unless removal would lock occupied storage slots or all 24 base slots are full. -->
          To take a backpack off, click it in the Combined Backpack window. It moves
          to your main inventory, which needs a free slot.
        </li>
        <li>
          <!-- Source: server-scripts/PlayerInventory.cs:1123-1139 — removal or downgrade is blocked if items would be locked away. -->You
          cannot remove or replace a bag with a smaller one if stored items
          would lose their slots.
        </li>
        <!-- Source: server-scripts/PlayerInventory.cs:1186-1196,1235-1241,1329-1335 — the bag drag handler blocks extended slots after the first; bank and house chest drags reject equipped bags. -->
        <li>
          <span class="block">
            You cannot move an equipped bag directly to the bank or a house
            chest.
          </span>
          <span class="block">
            Move an equipped bag into base inventory before changing it.
          </span>
          <span class="block">
            <!-- Source: server-scripts/PlayerInventory.cs:OnDragAndDrop_InventorySlot_InventorySlot; docs/game-bugs/moving-the-only-backpack-into-its-first-storage-slot-hides-it.md — observed defect hides the only bag after dropping it in extension slot 24. -->
            Because of a game defect, dropping your only equipped bag onto the first
            backpack storage slot hides it from both inventory windows. Do not move
            it there.
          </span>
        </li>
      </ul>

      <p class="text-sm text-muted-foreground">
        Source Level estimates where you can obtain the bag. It does not
        restrict which characters can equip it.
      </p>

      {#if data.backpacks.length > 0}
        <ScrollRegion label="Bag sources">
          <table class="w-full border-collapse text-sm">
            <thead>
              <tr class="border-b border-border">
                <th class="py-2 pr-4 text-left font-medium">Bag</th>
                <th class="py-2 pr-4 text-right font-medium">Slots</th>
                <th class="py-2 pr-4 text-right font-medium">Unique</th>
                <th class="py-2 pr-4 text-right font-medium">Source Level</th>
                <th class="py-2 text-left font-medium">Known Sources</th>
              </tr>
            </thead>
            <tbody>
              {#each data.backpacks as backpack (backpack.id)}
                <tr
                  class="border-b border-border/50 align-top hover:bg-muted/30"
                >
                  <td class="py-2 pr-4">
                    <ItemLink
                      itemId={backpack.id}
                      itemName={backpack.name}
                      quality={backpack.quality}
                      colorClass={getQualityTextColorClass(backpack.quality)}
                      tooltipHtml={backpack.tooltip_html}
                      imageAvailable={data.itemIconPaths[backpack.id]}
                      variant="reference"
                      fallback={Package}
                      maxWidth="185px"
                    />
                  </td>
                  <td class="py-2 pr-4 text-right font-mono">
                    {formatNumber(backpack.backpack_slots)}
                  </td>
                  <td class="py-2 pr-4 text-right font-mono">
                    {backpack.backpack_is_unique ? "Yes" : "No"}
                  </td>
                  <td class="py-2 pr-4 text-right font-mono">
                    {#if backpack.min_source_level !== null}
                      {backpack.min_source_level}
                    {:else}
                      <span class="text-muted-foreground">—</span>
                    {/if}
                  </td>
                  <td class="py-2">
                    {#if backpack.sources.length === 0}
                      <span class="text-muted-foreground">No known source</span>
                    {:else}
                      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                        {#each getSourcesByType(backpack.sources) as [type, sources] (type)}
                          {@const sourceConfig = SOURCE_TYPE_CONFIG[type]}
                          <div class="flex flex-wrap items-center gap-1.5">
                            <sourceConfig.icon
                              class="h-4 w-4 shrink-0 {sourceConfig.color}"
                            />
                            {#if type !== "fishing"}
                              <span class="text-muted-foreground">
                                {type === "random"
                                  ? "Opened from"
                                  : sourceConfig.label}{type === "crafting"
                                  ? ":"
                                  : ""}
                              </span>
                            {/if}
                            {#each visibleSources(sources) as source, i (source.id)}
                              <span>
                                <a
                                  href="{sourceConfig.linkPrefix}{source.id}"
                                  class="text-blue-600 dark:text-blue-400 hover:underline"
                                >
                                  {type === "crafting"
                                    ? `${backpack.name} recipe`
                                    : source.name}
                                </a>{i < visibleSources(sources).length - 1
                                  ? ","
                                  : ""}
                              </span>
                            {/each}
                            {#if sources.length > MAX_VISIBLE_SOURCES_PER_TYPE}
                              <a
                                href="/items/{backpack.id}"
                                class="text-sm text-muted-foreground hover:underline"
                              >
                                +{sources.length - MAX_VISIBLE_SOURCES_PER_TYPE}
                                more
                              </a>
                            {/if}
                          </div>
                        {/each}
                      </div>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </ScrollRegion>
      {:else}
        <p class="text-sm text-muted-foreground">No backpack data found.</p>
      {/if}
    </Card.Content>
  </Card.Root>

  <Card.Root id="bank" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Bank Tabs and Gold</Card.Title>
    </Card.Header>
    <Card.Content class="space-y-5">
      <p class="text-sm text-muted-foreground">
        <!-- Source: server-scripts/Player.cs:421 — characters start with one bank tab unlocked. -->
        <!-- Source: server-scripts/Player.cs:16254-16279 and 16289-16317 — bank gold withdraw and deposit commands. -->
        <span class="block">
          New characters start with bank tab 1 unlocked.
        </span>
        <span class="block">Unlock additional tabs in order.</span>
        <span class="block">
          Depositing transfers carried gold to your account's vault.
        </span>
        <span class="block">
          Withdrawing transfers vault gold back to your character.
        </span>
      </p>
      <!-- Source: server-scripts/Npc.cs:1744,1781-1786 and server-scripts/UIBank.cs:83-99 — interacting with a nearby banker opens the bank, which requires the player to remain alive and out of combat. -->
      <p class="text-sm text-muted-foreground">
        Open the bank at a banker while alive and out of combat.
      </p>
      <!-- Source: server-scripts/UIBank.cs:83-99 — bank closes without a living, out-of-combat player targeting a nearby banker within 2 units. -->
      <p class="text-sm text-muted-foreground">
        <span class="block">
          The bank stays open only while you are alive, out of combat, and
          within 2 yd of the selected banker.
        </span>
        <span class="block">Moving away or entering combat closes it.</span>
      </p>
      <!-- Source: server-scripts/PlayerBank.cs:400-459 — Auto Stack moves carried stackable items only when the selected tab already contains that item, filling existing stacks before empty slots. -->
      <p class="text-sm text-muted-foreground">
        <span class="block">Auto Stack checks the selected tab only.</span>
        <span class="block">
          It deposits stackable items from your inventory only if that tab
          already has the item.
        </span>
        <span class="block">
          It fills matching stacks, then uses empty slots in that tab for any
          remainder.
        </span>
        <span class="block">Other items stay in your inventory.</span>
      </p>
      <ScrollRegion label="Bank tab prices">
        <!-- Source: server-scripts/UIBank.cs:294-307 — bank tab unlock price ladder. -->
        <!-- Source: server-scripts/Player.cs:UserCode_CmdSetNumberBankTabsUnlocked__Int32 — server charges current unlock price before increasing unlocked bank tabs. -->
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-border">
              <th class="py-2 pr-4 text-left font-medium">Unlocking Tab</th>
              <th class="py-2 pr-4 text-right font-medium">Gold Cost</th>
              <th class="py-2 text-right font-medium">Total Slots</th>
            </tr>
          </thead>
          <tbody>
            {#each BANK_TAB_ROWS as row (row.tab)}
              <tr class="border-b border-border/50 hover:bg-muted/30">
                <td class="py-2 pr-4">{row.tab}</td>
                <td class="py-2 pr-4 text-right font-mono">
                  {row.cost === 0 ? "Free" : formatNumber(row.cost)}
                </td>
                <td class="py-2 text-right font-mono">
                  {formatNumber(row.totalSlots)}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ScrollRegion>
    </Card.Content>
  </Card.Root>

  <Card.Root id="house-chests" class="bg-muted/30">
    <Card.Header>
      <Card.Title>House Chests and Shared Storage</Card.Title>
    </Card.Header>
    <Card.Content class="space-y-6">
      <p class="text-sm text-muted-foreground">
        <!-- Source: server-scripts/Housing.cs:36-52 — entering an unowned house area opens the house purchase flow. -->
        <!-- Source: server-scripts/ChestHouse.cs:OnInteractClient and UserCode_CmdOpenChestHouse__NetworkIdentity__String — only the owning account can open house chest UI. -->
        <!-- Source: server-scripts/UIChest.cs:42-56; server-scripts/PlayerChest.cs:266-297,316-325 — chest type selects a shared section and fixed 70-slot range. -->
        <span class="block">Your account can own a house.</span>
        <span class="block">
          A house claimed by another account cannot be purchased.
        </span>
        <span class="block">
          Each chest type opens one account-wide section with 70 slots.
        </span>
        <!-- Source: server-scripts/UIHousing.cs:Start — houses bought online are bound to that server. -->
        <span class="block">
          Online houses are bound to the server where you buy them.
        </span>
        <span class="block">
          Additional chests of the same type open the same shared section.
        </span>
      </p>
      <!-- Source: server-scripts/Housing.cs:36-52 and server-scripts/ChestHouse.cs:84-99,167-175 — the house claim and chest access compare account identity. -->
      <p class="text-sm text-muted-foreground">
        <span class="block">
          Only the owning account can access its house chests.
        </span>
        <span class="block">Bank items remain character-specific.</span>
      </p>

      <div class="space-y-2 text-sm text-muted-foreground">
        <h3 class="font-semibold text-foreground">Buying and Placing Chests</h3>
        <p>
          <!-- Source: server-scripts/Housing.cs:36-41 — owned house trigger shows the H-key house panel prompt. -->
          <!-- Source: server-scripts/CustomStrucUI.cs:213-225 — H opens the structure panel only inside an owned house buildable zone. -->
          While inside a house you own, press
          <kbd
            class="rounded border border-border bg-muted px-1.5 py-0.5 text-sm text-foreground"
          >
            H
          </kbd> to open the house panel.
        </p>
        <p>
          <!-- Source: server-scripts/CustomStrucUI.cs:85-96 — panel lists structure items and prices from HousingManager.strucItems. -->
          <!-- Source: server-scripts/StrucItemUi.cs:29-38 — selecting a chest checks gold, shows the shared-storage warning, and enters placement mode. -->
          Choose a chest from that panel, confirm the purchase warning, then place
          it inside the buildable house area.
        </p>
        <p>
          <span class="block">
            <!-- Source: server-scripts/CustomStrucUI.cs:307-330 — left click or F places the selected structure, or drops a moved one at the new spot. -->
            <!-- Source: server-scripts/CustomStrucUI.cs:166-172, 439-458 and Player.cs:16004-16016 — move mode hides the structure, then repositions the same one without charging gold. -->
            Place the selected chest with left click or
            <kbd
              class="rounded border border-border bg-muted px-1.5 py-0.5 text-sm text-foreground"
            >
              F
            </kbd>.
          </span>
          <span class="block">
            Chests can be moved after placement without paying again.
          </span>
          <span class="block">
            Moving a chest does not remove its stored items.
          </span>
        </p>
        <p>
          <!-- Source: server-scripts/CustomStrucUI.cs:158-163 and 364-384; Player.cs:UserCode_CmdRemoveStruc__UInt32 — remove mode destroys a selected structure and refunds its catalog price. -->
          <!-- Source: server-scripts/CustomStrucUI.cs:188-199 and Player.cs:12957-12990 — selling a house pays its resale value and destroys the placed structures; warning says chest items can be retrieved after buying another house. -->
          <span class="block">
            You can destroy an individual chest and get its full price back.
          </span>
          <span class="block">
            Selling the house removes its <a
              href="/mechanics/housing#furniture"
              class="text-blue-600 hover:underline dark:text-blue-400"
            >
              furniture
            </a>.
          </span>
          <span class="block">
            Account-wide chest items remain available after you buy another
            house.
          </span>
        </p>
      </div>

      <div class="space-y-2">
        <h3 class="font-semibold">House Locations</h3>
        {#if data.houses.length > 0}
          <ScrollRegion label="House locations and prices">
            <table class="w-full border-collapse text-sm">
              <thead>
                <tr class="border-b border-border">
                  <th class="py-2 pr-4 text-left font-medium">House</th>
                  <th class="py-2 pr-4 text-left font-medium">Zone</th>
                  <th class="py-2 pr-4 text-right font-medium">Base Price</th>
                  <th class="py-2 pr-4 text-left font-medium">Requirement</th>
                  <th class="py-2 text-left font-medium">Map</th>
                </tr>
              </thead>
              <tbody>
                {#each data.houses as house (house.id)}
                  <tr class="border-b border-border/50 hover:bg-muted/30">
                    <td class="py-2 pr-4 font-medium">{house.name}</td>
                    <td class="py-2 pr-4">
                      {#if house.zone_id}<a
                          href="/zones/{house.zone_id}"
                          class="text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {house.zone_name}
                        </a>{:else}Unknown{/if}
                    </td>
                    <td class="py-2 pr-4 text-right font-mono">
                      {formatNumber(house.base_price)}
                    </td>
                    <td class="py-2 pr-4">
                      <!-- Source: server-scripts/Player.cs:TargetRpcHouse; Utils.cs:GetFactionRankName — the purchase panel names the required reputation rank. -->
                      {#if house.faction_id}<a
                          href="/factions/{house.faction_id}"
                          class="text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {house.faction_name}
                        </a>:
                      {/if}{getHouseRequirement(house)}
                    </td>
                    <td class="py-2">
                      <MapLink entityId={house.id} entityType="house" compact />
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </ScrollRegion>
        {:else}
          <p class="text-sm text-muted-foreground">
            No house purchase data found.
          </p>
        {/if}
      </div>
      <!-- Source: server-scripts/Housing.cs:OnTriggerEnter2D; Player.cs:UserCode_CmdSpawnStruc__Int32__String__Vector3__Quaternion — house purchase applies Charisma; placed structures charge their catalog price. -->
      <p class="text-sm text-muted-foreground">
        House prices are before the Charisma discount of up to 25% (<a
          href="#merchants"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          Merchants
        </a>). Chest and furniture prices are not discounted.
      </p>

      <div class="space-y-2">
        <h3 class="font-semibold">Chest Sections</h3>
        {#if data.houseChests.length > 0}
          <ScrollRegion label="House chest costs">
            <table class="w-full border-collapse text-sm">
              <thead>
                <tr class="border-b border-border">
                  <th class="py-2 pr-4 text-left font-medium">Chest</th>
                  <th class="py-2 pr-4 text-left font-medium">Slots</th>
                  <th class="py-2 pr-4 text-right font-medium">Cost</th>
                </tr>
              </thead>
              <tbody>
                {#each data.houseChests as chest (chest.id)}
                  <tr class="border-b border-border/50 hover:bg-muted/30">
                    <td class="py-2 pr-4 font-medium">
                      <ItemLink
                        itemId={chest.id}
                        itemName={chest.name}
                        quality={chest.quality}
                        tooltipHtml={chest.tooltip_html}
                        imageAvailable={data.itemIconPaths[chest.id]}
                        variant="reference"
                        fallback={Package}
                      />
                    </td>
                    <td class="py-2 pr-4 font-mono">
                      {formatNumber(chest.slot_end - chest.slot_start + 1)} slots
                    </td>
                    <td class="py-2 pr-4 text-right font-mono">
                      {formatNumber(chest.structure_price)}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </ScrollRegion>
        {:else}
          <p class="text-sm text-muted-foreground">
            No house chest item data found.
          </p>
        {/if}
      </div>
    </Card.Content>
  </Card.Root>

  <Card.Root id="item-movement" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Item Movement and Stacks</Card.Title>
      <Card.Description>
        Items fill base inventory slots before backpack storage slots. You can
        split stacks or move items between storage locations.
      </Card.Description>
    </Card.Header>
    <Card.Content>
      <ul class="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>
          <!-- Source: server-scripts/PlayerInventory.cs:742-768 — preferred slot order yields base slots first, then unlocked backpack extension slots. -->New
          items go into base inventory slots first, then unlocked backpack
          storage slots.
        </li>
        <li>
          <!-- Source: server-scripts/ItemSlot.cs:23-27 and PlayerInventory.cs:2734-2748 — stack increases are clamped by target max stack. -->Matching
          stacks merge up to the target stack limit.
        </li>
        <li>
          <!-- Source: server-scripts/PlayerInventory.cs:1155-1160 and 1204-1217 — a drag between two inventory slots with Shift held opens an amount picker when the source stack holds more than one item and the target slot is empty. PlayerInventory.cs:1717-1729 — the server validates and splits the requested amount. -->Hold
          Shift while you drag a stack onto an empty slot, then choose how many
          items to move.
        </li>
        <!-- Source: server-scripts/PlayerInventory.cs:1235-1291,1329-1387,2656-2718 and server-scripts/PlayerBank.cs:60-79 — splitting supports carried slots and transfers to or from bank and house chest slots. -->
        <li>
          <span class="block">
            Splitting also works between inventory and bank or house chest
            slots.
          </span>
          <span class="block">
            Use an empty destination for an exact quantity.
          </span>
        </li>
        <li>
          <!-- Source: server-scripts/PlayerInventory.cs:1219-1222 — non-split, non-merge inventory drag swaps slots. -->Dragging
          an item between inventory slots swaps their contents unless you split
          or merge a stack.
        </li>
        <li>
          <!-- Source: server-scripts/PlayerInventory.cs:OnDragAndClear_InventorySlot; ScriptableItem.cs:ToolTip — destruction checks destroyable; the tooltip tag is No-Destroy. -->
          Items tagged No-Destroy cannot be destroyed.
        </li>
      </ul>
    </Card.Content>
  </Card.Root>
  <Card.Root id="merchants" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Merchants, Buyback, and Repairs</Card.Title>
      <Card.Description>
        Buy, sell, or repair gear at a merchant. Buy back recently sold items.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/PlayerNpcTrading.cs:346-414 — trading requires an idle player near a merchant; purchases check token or gold cost and storage for the full delivered quantity, including pack contents. -->
      <p>
        <span class="block">
          Buying requires an idle character within 2.4 yd of a merchant.
        </span>
        <span class="block">Selling and buyback work within 2 yd.</span>
        <span class="block">Purchases cost gold or the specified token.</span>
        <span class="block">The full quantity must fit in inventory.</span>
        <span class="block">
          Buying a pack puts its contents directly in inventory.
        </span>
      </p>
      <!-- Source: server-scripts/PlayerNpcTrading.cs:438-506,57-65 — only sellable items are accepted; damaged equipment loses sale value; Charisma adds at most 25% to the sale price. -->
      <p>Damaged equipment sells for less.</p>
      <!-- Source: server-scripts/UINpcTrading.cs:CalculatePurchaseItemPrice; website/src/routes/items/[id]/+page.svelte — item pages expose Buy Price; the merchant displays the discounted result. -->
      <p>
        Find your item through the <a
          href="/items"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          item list
        </a> and use its item page's Buy Price for the purchase calculation.
      </p>
      <Calculation calculation={merchantPrice(false)} />
      <Calculation calculation={merchantPrice(true)} />
      <!-- Source: server-scripts/UINpcTrading.cs:252-259 and server-scripts/PlayerNpcTrading.cs:565-585 — the sale dialog warns about attached augments; removal returns an augment when there is carried space. -->
      <p>
        <span class="block">Selling augmented gear triggers a warning.</span>
        <span class="block">
          Remove an augment you want to keep before selling the equipment.
        </span>
        <span class="block">
          <a
            href="/mechanics/crafting#augments"
            class="text-blue-600 hover:underline dark:text-blue-400"
          >
            Augment removal
          </a> needs room in your inventory for the returned augment.
        </span>
      </p>
      <!-- Source: server-scripts/PlayerNpcTrading.cs:18,483-505,683-714 — sales enter a 20-stack player buyback list for 600 seconds; any trading NPC can sell the full stack back for the recorded payout if it fits. -->
      <p>
        <span class="block">
          You can buy back up to 20 recently sold stacks for 10 minutes.
        </span>
        <span class="block">
          Any trading merchant can sell a stack back for the gold you received.
        </span>
        <span class="block">The entire stack must fit in inventory.</span>
        <span class="block">New sales push out the oldest entries.</span>
      </p>
      <!-- Source: server-scripts/PlayerNpcTrading.cs:CanRepairAtCurrentNpc,CalculateRepairItemPrice,UserCode_CmdRepairItem__Int32__Int64__Boolean,UserCode_CmdRepairMercenaryItem__String__Int32__Int64 — only repair-enabled merchants repair damaged gear; price uses half the sell value times missing durability fraction, or the item's own gold per missing durability point, less a capped Charisma discount, at least 1 gold. -->
      <p>
        <span class="block">
          Only repair merchants restore damaged equipment.
        </span>
        <span class="block">
          They repair equipped and carried gear and active mercenary equipment,
          one item at a time.
        </span>
      </p>
      <!-- Source: server-scripts/PlayerNpcTrading.cs:GetRepairAllContainers,ProcessRepairAll,UserCode_CmdRepairAll__UInt32__Int64 — Repair All covers the player's equipped and inventory slots, active mercenaries' equipped slots, and the gear stored in their equipment templates, and sums the single-item prices. -->
      <p>
        Repair All fixes your equipped and carried gear and your active
        mercenaries' equipped gear at once, including gear stored in your and
        their equipment templates, for the total of the single repair prices.
      </p>
      <Calculation calculation={repairCost(data.repairRates)} />
    </Card.Content>
  </Card.Root>

  <Card.Root id="loot" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Loot Pickup</Card.Title>
      <Card.Description>
        Gold, keys, quest items, and rolled drops enter different storage
        locations when you collect them.
      </Card.Description>
    </Card.Header>
    <Card.Content>
      <ul class="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>
          <!-- Source: server-scripts/PlayerLooting.cs:UserCode_CmdTakeItem__Entity__Int32__Boolean — loot pickup states and 2.4-unit reach check. -->Loot
          pickup works within 2.4 yd.
        </li>
        <li>
          <!-- Source: server-scripts/PlayerLooting.cs:UserCode_CmdTakeItem__Entity__Int32__Boolean — gold deposits directly as carried gold and splits among nearby party members. -->Gold
          goes directly to carried gold.
        </li>
        <li>
          Nearby party members <a
            href="/mechanics/party#shared-rewards"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            split gold pickups
          </a>.
        </li>
        <li>
          <!-- Source: server-scripts/PlayerLooting.cs:UserCode_CmdTakeItem__Entity__Int32__Boolean — keys are added to key storage instead of inventory slots. -->Keys
          go to key storage.
        </li>
        <li>
          <!-- Source: server-scripts/PlayerLooting.cs:UserCode_CmdTakeItem__Entity__Int32__Boolean; GatherInventoryQuest.cs:OnCompleted — Gather consumes on pickup; Have and Deliver count inventory; Deliver removes on completion. -->
          Picking up an item for an accepted Gather quest advances the quest and uses
          the item up.
        </li>
        <li>
          Have and Deliver <a
            href="/quests"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            quests
          </a>
          count items in your inventory. A Deliver quest takes them when you turn
          it in.
        </li>
        <li>
          <!-- Source: server-scripts/ChestLoot.cs:323-340 and Npc.cs:UserCode_CmdLootMonster — eligible shared chest/NPC drops route through group roll when more than one player can loot. -->
          <!-- Source: server-scripts/Monster.cs:UserCode_CmdLootMonster — monster loot also rolls MergeItem and ScrollItem drops. -->When
          more than one player can loot the same enemy, NPC, or world loot
          chest, uncommon-or-better items, keys, chest keys, items worth more
          than 200 gold, and XP potions go to a
          <a
            href="/mechanics/party#loot-rolls"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            group roll
          </a> instead of direct pickup. Enemy loot also rolls monster merge drops
          and scrolls. Quest-only items do not roll.
        </li>
      </ul>
    </Card.Content>
  </Card.Root>

  <Card.Root id="equipment-templates" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Equipment Templates</Card.Title>
      <Card.Description>
        <!-- Source: server-scripts/PlayerEquipment.cs:31,41-47,490-497,1684-1690 — each character can use up to five equipment templates and switch between stored loadouts. -->
        Store up to five gear loadouts per character and swap between them.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/PlayerEquipment.cs:571-580 — template 2 through 5 unlock prices. -->
      <div class="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {#each EQUIPMENT_TEMPLATE_ROWS as row (row.template)}
          <div
            class="min-w-0 rounded border border-border bg-muted/50 px-2 py-2 text-center"
          >
            <span class="block text-sm">Template {row.template}</span>
            <span class="block font-mono text-foreground">
              {row.cost === 0 ? "Free" : `${formatNumber(row.cost)} gold`}
            </span>
          </div>
        {/each}
      </div>

      <ul class="list-disc space-y-1 pl-5">
        <li>
          <!-- Source: server-scripts/EquipmentTemplateSlot.cs:4-9; server-scripts/PlayerEquipment.cs:615-664 — template entries store the gear itself, and switching applies all sixteen stored equipment slots. -->
          Switching applies saved choices to all 16 equipment slots.
        </li>
        <li>
          <!-- Source: server-scripts/PlayerEquipment.cs:41-44,534-556 and server-scripts/Database.cs:3492-3494 — characters start with template 1 unlocked, and the gear worn when templates load is captured into the active template. -->
          Template 1 starts out holding the gear your character was created with.
        </li>
        <!-- Source: server-scripts/PlayerEquipment.cs:282-289,559-569,615-622,1655-1669 — active template tracks equipment changes and unlocking copies current gear then activates the new template. -->
        <li>
          <span class="block">
            Changing gear updates your active template automatically.
          </span>
          <span class="block">
            Unlocking another template copies your current gear and activates
            the new template.
          </span>
        </li>
        <!-- Source: server-scripts/PlayerEquipmentWardrobe.cs:73-111; server-scripts/PlayerEquipment.cs:1042-1078 — gear stays in template records rather than bag slots. Replacing a piece that other templates also hold keeps it there, and taking it off returns it to the bag and clears it from every template. -->
        <li>
          <span class="block">
            Templates store their gear without taking up bag space.
          </span>
          <span class="block">
            Replacing a piece that other templates also use keeps it in those
            templates.
          </span>
          <span class="block">
            Taking a piece off moves it to your bag and removes it from every
            template.
          </span>
        </li>
        <li>
          <!-- Source: server-scripts/PlayerEquipmentWardrobe.cs:56-71; server-scripts/Equipment.cs:151-164; server-scripts/PlayerEquipment.cs:646 — switching fills the new template's empty slots with wearable gear from the template being left. -->
          Switching fills the new template's empty slots with compatible gear from
          your current template.
        </li>
        <!-- Source: server-scripts/PlayerEquipment.cs:624-644 — gear above your level, gear your class cannot use, and two-handed weapons paired with an off-hand item refuse the entire switch. -->
        <li>
          You cannot switch to a template that holds gear your level or class
          cannot use, or that pairs a two-handed weapon with an off-hand item.
        </li>
        <li>
          <!-- Source: server-scripts/Database.cs:455-460,743,2755-2763 — character_equipment_templates stores per-character template slots with a unique character, template, and slot index. -->
          Templates belong to one character and do not carry across your other characters.
        </li>
      </ul>
    </Card.Content>
  </Card.Root>

  <Card.Root id="durability-and-repair" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Equipment Durability and Repair</Card.Title>
      <Card.Description>
        Broken equipment loses its bonuses until repaired.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/PlayerEquipment.cs:OnStartServer; website/data/compendium.db:items.stats.max_durability — 16 equipment slots, most gear 10 points; Rusty Pickaxe 10, other pickaxes 20–250. -->
      <p>
        You have 16 equipment slots. Most gear has 10 durability points. The
        Rusty Pickaxe also has 10, and other pickaxes have 20 to 250.
      </p>
      <!-- Source: server-scripts/Player.cs:OnDeath — each equipped item loses one durability point. -->
      <p>
        <span class="block">
          Each equipped item loses 1 durability point when you die: 10% on most
          gear.
        </span>
        <span class="block">
          <a
            href="/mechanics/death#death"
            class="text-blue-600 hover:underline dark:text-blue-400"
          >
            Death and Remains
          </a> explains what happens to carried items.
        </span>
      </p>
      <!-- Source: server-scripts/Combat.cs:DealDamageAt; server-scripts/PlayerEquipment.cs:64-65 — after the miss or resistance check, a successful armor-breaking chance selects any of the 16 player equipment slots and removes 1–4 points from unbroken gear. -->
      <p>
        On a successful hit, an armor-breaking skill can select one of your 16
        equipment slots at random. If it holds unbroken gear, that item loses 1
        to 4 durability points.
      </p>
      <!-- Source: server-scripts/Combat.cs:DealDamageAt — each skill's armor-breaking chance determines whether an equipment slot is selected after a successful hit. -->
      <p>
        Skills with this effect (chance per successful hit to select a slot):
        {#each data.armorBreakingSkills as skill, i (skill.id)}
          {i > 0 ? ", " : ""}<a
            href="/skills/{skill.id}"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            {skill.name}
          </a>
          ({Math.round(skill.break_armor_prob * 100)}%)
        {/each}.
      </p>
      <!-- Source: server-scripts/Equipment.cs:166-218 and server-scripts/PlayerEquipment.cs:290-415,1629-1640 — gear at zero durability gives no equipment or attached augment attribute bonuses and no longer counts toward its armor set. -->
      <p>
        <span class="block">
          At zero durability, gear stays equipped but provides no equipment or
          attached augment bonuses.
        </span>
        <span class="block">It stops counting toward armor set bonuses.</span>
      </p>
      <!-- Source: server-scripts/ScrollItem.cs:77-131 — a repair kit restores damaged equipped items up to its quality; targeting an owned mercenary redirects it, and no qualifying item leaves the kit unused. -->
      <p>
        <span class="block">
          A <a
            href="/items/magic_repair_kit"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Magic
          </a>,
          <a
            href="/items/epic_repair_kit"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Epic
          </a>,
          <a
            href="/items/legendary_repair_kit"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Legendary Repair Kit
          </a>, or a
          <a
            href="/items/mythic_repair_hammer"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Mythic Repair Hammer
          </a>
          restores equipped items of its quality or lower to full durability.
        </span>
        <span class="block">
          Target your own mercenary to repair that mercenary instead.
        </span>
        <span class="block">
          A kit remains unused if none of the equipped gear it can repair is
          damaged.
        </span>
        <span class="block">
          Repair kits require the same 1-second cast as other scrolls. See
          <a
            href="#scroll-casting"
            class="text-blue-600 hover:underline dark:text-blue-400"
          >
            scroll casting
          </a>.
        </span>
      </p>
      <!-- Source: server-scripts/ScrollItem.cs:88-122, server-scripts/PlayerNpcTrading.cs:29-43,UserCode_CmdRepairItem__Int32__Int64__Boolean and server-scripts/Player.cs:5110-5113 — kits act on equipped slots; repair merchants accept carried equipment, including broken pickaxes. -->
      <p>
        <span class="block">Kits do not repair inventory tools.</span>
        <span class="block">
          A broken <a
            href="/items"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            pickaxe
          </a>
          cannot
          <a
            href="/professions/mining"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            mine
          </a>
          until you repair it at a repair merchant.
        </span>
      </p>
      <p>
        <a
          href="#merchants"
          class="text-blue-600 hover:underline dark:text-blue-400"
        >
          Merchant repairs
        </a>
        cover carried gear and show the repair price.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="armor-sets" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Armor Sets</Card.Title>
      <Card.Description>
        Only working pieces of the same set count.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/PlayerEquipment.cs:383-413,1629-1640; Equipment.cs:GetArmorSetResistanceBonus and server-scripts/MercenaryEquipment.cs:AdjustSetThreshold,ApplyActiveArmorSetAttributeBonuses,CountActiveSetPieces — three matching equipped working pieces give attributes and resistances; five give player skill levels; mercenaries apply only the three-piece bonuses. -->
      <ScrollRegion label="Item set bonuses">
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-border">
              <th class="py-2 pr-4 text-left font-medium">
                Working Set Pieces
              </th>
              <th class="py-2 text-left font-medium">Bonus</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-border/50">
              <td class="py-2 pr-4">3 equipped</td>
              <td class="py-2">The set's attribute and resistance bonuses</td>
            </tr>
            <tr>
              <td class="py-2 pr-4">5 equipped</td>
              <td class="py-2">
                The set's skill-rank bonuses, for players only
              </td>
            </tr>
          </tbody>
        </table>
      </ScrollRegion>
      <!-- Source: server-scripts/PlayerEquipment.cs:1595-1610,1629-1640 and server-scripts/EquipmentItem.cs:533-554,565-580 — set membership is by set name and durability must remain above zero. -->
      <p>
        <span class="block">The pieces must belong to the same named set.</span>
        <span class="block">
          Broken and unequipped pieces do not count toward the 3- and 5-piece
          bonuses.
        </span>
      </p>
      <!-- Source: server-scripts/MercenaryEquipment.cs:AdjustSetThreshold,ApplyActiveArmorSetAttributeBonuses,CountActiveSetPieces,578-593; Equipment.cs:GetArmorSetResistanceBonus and server-scripts/EquipmentItem.cs:566-580 — mercenary set processing has the three-piece threshold but no five-piece skill threshold. -->
      <p>
        <span class="block">
          Mercenary armor sets grant only the three-piece attribute and
          resistance bonuses.
        </span>
        <span class="block">
          See <a
            href="/mercenaries#equipment"
            class="text-blue-600 hover:underline dark:text-blue-400"
          >
            mercenary equipment
          </a>.
        </span>
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="consumables" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Consumables and Item Types</Card.Title>
      <Card.Description>
        Use potions and food for buffs, or scrolls to activate skills without
        learning them.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/PotionItem.cs:99-108,142-167, server-scripts/FoodItem.cs:14-36 and server-scripts/ScrollItem.cs:133-168 — potions restore resources or apply buffs, food and drink apply buffs, and spell scrolls invoke skills. -->
      <p>
        <span class="block">Potions restore resources or apply buffs.</span>
        <span class="block">Food and drink apply buffs.</span>
        <span class="block">
          Spell scrolls activate a skill without teaching it.
        </span>
      </p>
      <!-- Source: server-scripts/ScrollItem.cs:UseAfterCast — successful skill scrolls can increase mastery, then cast at round(mastery × 20), clamped to 1 and the skill's maximum. -->
      <p>
        Skill scrolls can raise <a
          href="/professions/scroll_mastery"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          Scroll Mastery
        </a>. To find the casting rank, divide your Scroll Mastery percentage by
        5 and round to the nearest whole number. The minimum is rank 1 and the
        maximum is the skill's highest rank.
      </p>
      <!-- Source: server-scripts/ScrollItem.cs:7,13,15-75,131-176; PlayerInventory.cs:StartScrollCast,UpdateScrollCast; UsableItem.cs:Use — instant-use scrolls apply after the usual checks without a cast or cast sound and preserve the current skill cast. Other scrolls cast for 1 second. Successful use applies the effect, item cooldown and charge consumption. -->
      <p id="scroll-casting">
        Most scrolls take 1 second to cast, and starting one cancels the skill
        you are casting and any queued skills. A few, such as the
        <a
          href="/items/skyflare"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          Skyflare
        </a>
        firework, work instantly and leave your current cast alone. A scroll uses
        a charge, starts its cooldown, and ends invisibility only when it works, so
        an interrupted scroll costs nothing. Scrolls with unlimited charges never
        run out.
        <!-- Source: server-scripts/PlayerInventory.cs:615-620 — starting a timed scroll cast cancels the current cast and clears pending and follow-up skill state. -->
      </p>
      <!-- Source: server-scripts/PlayerInventory.cs:UpdateScrollCast; Player.cs:3603-3661 — scroll casts cancel on an active skill, movement, a destroyed start target, changed or empty slot, death, stun, fear, cancel action or trade, and complete on the target saved when the cast began. -->
      <p>
        Moving, losing your target, starting a skill, changing or removing the
        casting item, stun, fear, death, trading, or cancelling the action
        interrupts the cast. Selecting another target does not: the scroll still
        lands on the target you had when the cast began. A skill scroll needs a
        valid target at both the start and completion.
        <!-- Source: server-scripts/ScrollItem.cs:CheckCastTarget; PlayerSkills.cs:TryUse — bind scrolls and bind spells are refused in dungeon zones. -->
        The
        <a
          href="/items/scroll_of_binding"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          Scroll of Binding
        </a>
        and bind spells such as
        <a
          href="/skills/bind_affinity"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          Bind Affinity
        </a>
        cannot be used in dungeons.
        <!-- Source: server-scripts/TravelItem.cs:Use — Gate Scroll uses travel, not scroll casting, and blocks only zone 23. -->
        The
        <a
          href="/items/gate_scroll"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          Gate Scroll
        </a>
        works in dungeons except the
        <a
          href="/zones/temple_of_valaark"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          Temple of Valaark
        </a>.
      </p>
      <!-- Source: server-scripts/uMMORPG.Scripts.ScriptableItems/RecipeItem.cs:10-27 and server-scripts/CraftingStation.cs:8-10,52-60 — recipe items teach a potion recipe once; station crafting uses its configured material combinations. -->
      <p>
        <span class="block">
          Using a recipe item consumes it and teaches its potion recipe. You
          cannot use a recipe you already know.
        </span>
        <span class="block">
          Crafting materials need a matching recipe at a station.
        </span>
        <span class="block">
          See <a
            href="/mechanics/crafting#crafting"
            class="text-blue-600 hover:underline dark:text-blue-400"
          >
            crafting
          </a>.
        </span>
      </p>
      <!-- Source: server-scripts/UsableItem.cs:14-26,72-98 — items with the same cooldown category share a cooldown; an unset category defaults to the item name, and use removes invisibility. -->
      <p>
        <span class="block">
          Items that share a cooldown cannot be used until that cooldown ends.
        </span>
        <span class="block">Otherwise, each item has its own cooldown.</span>
        <span class="block">Using an item removes invisibility.</span>
      </p>
      <!-- Source: server-scripts/PotionItem.cs:Use; FoodItem.cs:Use; website/data/compendium.db:skills.buff_category — ordinary Food and Drink replace their respective categories, and attribute/resistance potions replace matching potion buffs. -->
      <p>
        Ordinary food replaces your current ordinary food buff, and a drink buff
        replaces your current drink buff. An attribute or resistance potion
        replaces the potion buff for that same attribute or resistance.
      </p>
      {#if data.dungeonRefusedPotions.length > 0}
        <!-- Source: server-scripts/PotionItem.cs:Use; UsableItem.cs:Use — the refusal comes after invisibility ends. -->
        <!-- Runtime verification: docs/game-bugs/refused-dungeon-potion-ends-invisibility.md -->
        <p>
          {#each data.dungeonRefusedPotions as potion, index (potion.id)}{index >
            0
              ? ", "
              : ""}<a
              href="/items/{potion.id}"
              class="text-blue-600 dark:text-blue-400 hover:underline"
            >
              {potion.name}
            </a>{/each}
          {data.dungeonRefusedPotions.length === 1 ? "does" : "do"} not work inside
          dungeons, and trying to drink {data.dungeonRefusedPotions.length === 1
            ? "it"
            : "one"} there ends invisibility.
        </p>
      {/if}
      <!-- Source: server-scripts/ScriptableItem.cs:ToolTip; PlayerNpcTrading.cs:UserCode_CmdSellItem__String__Int32__Int32__Int64; PlayerTrading.cs:UserCode_CmdOfferItem__Int32__Int32; PlayerInventory.cs:OnDragAndClear_InventorySlot — No-Trade, Cannot sell and No-Destroy expose separate permissions. -->
      <p>
        <span class="block">
          No-Trade, Cannot sell, and No-Destroy are separate restrictions on
          trading with players, selling to merchants, and destroying an item.
        </span>
        <span class="block">
          A merchant might buy an item that you cannot trade to another player.
        </span>
      </p>
    </Card.Content>
  </Card.Root>
</div>
