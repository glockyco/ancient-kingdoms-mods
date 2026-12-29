<script lang="ts">
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import { MECHANICS_SECTIONS } from "#lib/data/mechanics-sections.ts";
  import { seasonDates } from "#lib/data/seasonal-events.ts";
  import Seo from "#lib/components/Seo.svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
</script>

<Seo
  title="World and Travel - Ancient Kingdoms"
  description="Game modes, exploration rewards, seasonal events, personal map notes, binding, travel, and portal requirements in Ancient Kingdoms."
  path="/mechanics/world"
/>

<div class="container mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Mechanics", href: "/mechanics" },
      { label: "World and Travel" },
    ]}
  />

  <h1 class="text-3xl font-bold">World and Travel</h1>
  <PageSections sections={MECHANICS_SECTIONS["/mechanics/world"]} />

  <Card.Root id="game-modes" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="details">Game Modes and Hardcore</Card.Title>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/UICharacterSelection.cs:Start,Update — modes 0, 1, and 2 select a local world, an online server list, or LAN hosting and IP joining. -->
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-border">
              <th scope="col" class="py-2 pr-6 text-left font-medium">Mode</th>
              <th scope="col" class="py-2 text-left font-medium">Connection</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-border/60">
              <th scope="row" class="py-2 pr-6 text-left font-medium">
                Single Player
              </th>
              <td class="py-2">
                Starts a local world that other players cannot join.
              </td>
            </tr>
            <tr class="border-b border-border/60">
              <th scope="row" class="py-2 pr-6 text-left font-medium">
                Multiplayer Online
              </th>
              <td class="py-2">
                Opens the online server list after character selection.
              </td>
            </tr>
            <tr>
              <th scope="row" class="py-2 pr-6 text-left font-medium">
                Multiplayer LAN
              </th>
              <td class="py-2">
                Hosts a local-network game or joins one by host IP address.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- Source: server-scripts/RealmStrength.cs:TierFor,ScaleHealth,ScaleDamage,DropChance; Health.cs:max,OnStartServer,UpdateRealmTier; Combat.cs:DealDamageAt; Skills.cs:GetFinalDamageDoT; Monster.cs:OnDeath — each player after the first, up to four, adds 5% monster maximum Health, 2.5% monster damage and 2 percentage points to boss and elite equipment drop chances. Experience and reputation use the unscaled Health. -->
      <p>
        <span class="block">
          Each player in the world after the first, up to four more, makes
          monsters stronger: +5% maximum Hit Points and +2.5% damage.
        </span>
        <span class="block">
          Each one also adds 2 percentage points to the drop chance of equipment
          from bosses and elites, except augments and ammunition.
        </span>
        <span class="block">
          Experience and reputation from kills stay the same.
        </span>
      </p>
      <!-- Source: server-scripts/Player.cs:OnDeath,UserCode_TargetRpcPlayerHardcoreDeath — Hardcore death deletes the character instead of saving it for ordinary respawn. -->
      <p>
        <span class="block">
          Hardcore death deletes that character instead of allowing a normal
          respawn.
        </span>
        <span class="block">
          See <MechanicsLink section="death#death">
            Death and Remains
          </MechanicsLink> for the normal death rules.
        </span>
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="exploration" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="explore">Exploration and Maps</Card.Title>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/ZoneTrigger.cs:OnTriggerEnter2D,NewZoneDiscovered — a named area is recorded on first entry; discovery awards 10 city, 25 other, or 150 dungeon XP and increases Exploring. -->
      <p>
        <span class="block">
          Discovering a named area for the first time gives XP and advances
          <a href="/professions/exploring" class="reference-link">
            Exploring
          </a>.
        </span>
        <span class="block">
          Each character earns 10 XP for a city, 150 XP for a dungeon, or 25 XP
          for any other area.
        </span>
      </p>
      <!-- Source: server-scripts/UIMap.cs:changeMap — the game switches between its local and world maps. -->
      <p>
        <span class="block">The in-game map has local and world views.</span>
        <span class="block">
          The <a href="/map" class="reference-link"> compendium map </a> shows mapped
          places and entrances.
        </span>
      </p>
      <!-- Source: server-scripts/UIQuestTracking.cs:LateUpdate,AddMapObjective; UIMap.cs:UpdateQuestMarkers,HoveredQuestTitle; UIQuests.cs:Update — the open local map shows one cross per tracked quest with a location in the player's zone, at the turn-in place once the quest is ready, except for ready Adventurer quests; at most three quests are tracked. -->
      <p>
        <span class="block">
          On the open local map, a cross marks where to go for each quest you
          track in your current zone. When a quest is ready to turn in, its
          cross moves to the turn-in place. Adventurer quests lose their cross
          instead.
        </span>
        <span class="block">
          Hover over a cross to see the quest's name. You can track up to three
          quests.
        </span>
      </p>
      <!-- Source: server-scripts/UIMinimapZoom.cs:BindButton,OnScroll,ChangeZoom,Size — buttons and the mouse wheel change the minimap size, which starts at its default and is never written to disk. -->
      <p>
        <span class="block">
          Zoom the minimap with its two buttons, or with the mouse wheel while
          you point at it.
        </span>
        <span class="block">The game doesn't save the zoom.</span>
      </p>
      <!-- Source: server-scripts/Monster.cs:EventTimeSpawn,UpdateServer_DEAD — some monsters only spawn within their configured in-game hour window. -->
      <p>
        <span class="block">
          Some monsters appear only during specific in-game hours.
        </span>
        <span class="block">
          See <MechanicsLink section="monster-spawns#spawn-windows">
            spawn windows
          </MechanicsLink> for their timing rules.
        </span>
      </p>
      <!-- Source: server-scripts/UIMap.cs:Update,mapButton — Temple of Valaark replaces the standard map with a special image and hides the player marker and the minimap zoom buttons. -->
      <p>
        <span class="block">
          <a href="/zones/temple_of_valaark" class="reference-link">
            Temple of Valaark
          </a> shows a special map instead of the normal map panel.
        </span>
        <span class="block">
          The Temple of Valaark map also hides your marker, and you cannot zoom
          it.
        </span>
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="map-notes" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="map">Personal Map Notes</Card.Title>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/UIMapNotesController.cs:PlayerPrefsKey,MaxNoteLength,MaxNotesPerZone,CreateInputField,OpenEditor,SaveEditor — note text is limited to 80 characters, empty notes cannot be saved, and a zone accepts at most 50 notes. -->
      <p>
        <span class="block">Each map note holds up to 80 characters.</span>
        <span class="block">Each zone holds up to 50 notes.</span>
      </p>
      <!-- Source: server-scripts/UIMapNotesController.cs:LoadNotes,SaveNotes,CreateNotesContainer,RebuildViews — notes persist in a single local PlayerPrefs key and render on the local map for their zone. -->
      <p>
        <span class="block">
          Map notes are saved on your computer, and every character you play on
          it shares them.
        </span>
        <span class="block">
          Your notes appear on that zone's local map, not the world map.
        </span>
      </p>
      <!-- Source: server-scripts/UIMapNotesController.cs:Tick and server-scripts/UIMap.cs:Update — notes are disabled in Temple of Valaark, which replaces the normal map panel. -->
      <p>Temple of Valaark has no map notes.</p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="binding-and-travel" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="world">Binding and Travel</Card.Title>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Npc.cs:InteractNpc; Player.cs:UserCode_CmdBindPlayer; TargetBuffSkill.cs:Apply; ScrollItem.cs:UseAfterCast; website/data/compendium.db:skills.bind_affinity — confirming a binder or bind spell saves the player's current zone and position; Bind Affinity belongs to Ranger, Cleric, Wizard, Druid, Necromancer and Paladin. -->
      <p>
        To set your bind point, speak to a <a
          href="/npcs?npcs.role_keys=is_soul_binder"
          class="reference-link"
        >
          soul binder
        </a>, cast
        <a href="/skills/bind_affinity" class="reference-link">
          Bind Affinity
        </a>
        or use a
        <a href="/items/scroll_of_binding" class="reference-link">
          Scroll of Binding
        </a>
        where you want to return, then confirm the binding. Rangers, Clerics, Wizards,
        Druids, Necromancers, and Paladins can cast Bind Affinity.
      </p>
      <!-- Source: server-scripts/TravelItem.cs:Use — a Bind Point travel item reads the saved bind point and teleports without changing it. The exported gate_scroll item is a TravelItem. -->
      <p>
        <a href="/items/gate_scroll" class="reference-link"> Gate Scroll </a> returns
        you to your bind point.
      </p>
      <!-- Source: server-scripts/UsableItem.cs:CanUse — CanUse refuses an item below its minLevel. -->
      <!-- Source: the export's items.json — scroll_of_binding has level_required 30. -->
      <!-- Source: server-scripts/ScrollItem.cs:CheckCastTarget — a bind scroll is refused in a dungeon. -->
      <!-- Source: server-scripts/PlayerSkills.cs:TryUse — a bind spell is refused in a dungeon. -->
      <p>
        <span class="block">
          <a href="/items/scroll_of_binding" class="reference-link">
            Scroll of Binding
          </a> requires level 30.
        </span>
        <span class="block">
          The Scroll of Binding and bind spells such as Bind Affinity cannot be
          used in dungeons.
        </span>
      </p>
      <!-- Source: server-scripts/TravelItem.cs:Use — blocked use in zone 23 returns before consuming a charge; successful use decrements one charge unless the item has infinite charges. -->
      <p>
        <span class="block">
          Scrolls named after a place teleport you there. Each successful use
          consumes one scroll.
        </span>
        <span class="block">
          <a href="/zones/temple_of_valaark" class="reference-link">
            Temple of Valaark
          </a> blocks all travel scrolls, including Gate Scroll, without consuming
          them. Travel scrolls work in every other dungeon.
        </span>
      </p>
      <!-- Source: server-scripts/NpcTeleport.cs:OnSelect and server-scripts/Player.cs:UserCode_CmdBuyTravel__Int64__Int32__Vector2__Vector2 — a travel NPC confirms an offer with any gold price; paid travel checks available gold before charging. -->
      <p>
        <span class="block">
          A <a href="/npcs?npcs.role_keys=is_teleporter" class="reference-link">
            travel NPC
          </a> shows its offer and any gold cost before travel.
        </span>
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="portals" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="portal">
        Portals and Entry Requirements
      </Card.Title>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Portal.cs:OnTriggerEnter2D and server-scripts/InteractablePortal.cs:OnClick — ordinary portals respond to entering their trigger; interactable portals respond to interaction. -->
      <p>
        <span class="block">
          Some portals activate when you walk into them.
        </span>
        <span class="block">
          Other portals require you to interact with them.
        </span>
        <span class="block">
          Explore their destinations on the <a
            href="/map"
            class="reference-link"
          >
            map
          </a>.
        </span>
      </p>
      <!-- Source: server-scripts/Portal.cs:OnTriggerEnter2D and server-scripts/InteractablePortal.cs:OnClick — closed, living-monster, key, personal level, and personal total item level checks can block passage. -->
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-border">
              <th scope="col" class="py-2 pr-6 text-left font-medium">
                Barrier
              </th>
              <th scope="col" class="py-2 text-left font-medium">
                Passage Rule
              </th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-border/60">
              <th scope="row" class="py-2 pr-6 text-left font-medium">
                Closed
              </th>
              <td class="py-2">The entrance cannot be passed.</td>
            </tr>
            <tr class="border-b border-border/60">
              <th scope="row" class="py-2 pr-6 text-left font-medium">
                Living Monster
              </th>
              <td class="py-2">Blocked while a specific monster is alive.</td>
            </tr>
            <tr class="border-b border-border/60">
              <th scope="row" class="py-2 pr-6 text-left font-medium">Key</th>
              <td class="py-2">
                Any online party member's key lets you through. Some walk-in
                portals require every player to carry the key.
              </td>
            </tr>
            <!-- Source: server-scripts/Portal.cs:OnTriggerEnter2D; InteractablePortal.cs:OnClick; UIEquipment.cs:Update — entry checks each player's own level and total item level, reports missing thresholds, and the equipment window displays the total. -->
            <tr>
              <th scope="row" class="py-2 pr-6 text-left font-medium">
                Level and Total Item Level
              </th>
              <td class="py-2">
                Each player needs the required character level and total item
                level. A refusal message states the requirement. The equipment
                window shows your total item level.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- Source: server-scripts/Player.cs:PortalDestination,UpdateServer_DEAD, server-scripts/Skills.cs:RemoveInvisibility, and server-scripts/MountItem.cs:UseMount — portal travel strips invisibility buffs (including the exported invisible Resurrection Effects), dismounts players entering dungeons, and dungeons reject mounting. -->
      <p>
        <span class="block">
          Passing through a portal ends invisibility, including Resurrection
          Effects.
        </span>
        <span class="block">
          Entering a dungeon dismounts you, and you cannot mount inside.
        </span>
      </p>
    </Card.Content>
  </Card.Root>
  <Card.Root id="seasonal-events" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="event">Seasonal Events</Card.Title>
    </Card.Header>
    <Card.Content class="text-sm text-muted-foreground">
      <p>
        Halloween runs from {seasonDates("halloween")} and the Winter Festival from
        {seasonDates("christmas")}, by UTC date. See
        <MechanicsLink section="seasonal-events">Seasonal Events</MechanicsLink>
        for Double XP, seasonal monsters and visitors, and seasonal shops.
      </p>
    </Card.Content>
  </Card.Root>
</div>
