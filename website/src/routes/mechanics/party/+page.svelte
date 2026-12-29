<script lang="ts">
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import { MECHANICS_SECTIONS } from "#lib/data/mechanics-sections.ts";
  import Seo from "#lib/components/Seo.svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
  import Calculation from "#lib/components/Calculation.svelte";
  import { partyGold } from "#lib/calculation/party.ts";
</script>

<Seo
  title="Party and Loot - Ancient Kingdoms"
  description="Party places, shared rewards, Need and Greed loot rolls, chat channels, and following players."
  path="/mechanics/party"
/>

<div class="container mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Mechanics", href: "/mechanics" },
      { label: "Party and Loot" },
    ]}
  />

  <h1 class="text-3xl font-bold">Party and Loot</h1>
  <PageSections sections={MECHANICS_SECTIONS["/mechanics/party"]} />

  <Card.Root id="party" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="party">Party</Card.Title>
      <!-- Source: server-scripts/Party.cs:Capacity,IsFull and server-scripts/PlayerParty.cs:GetNumberMembers — five shared player and active-mercenary places. -->
      <Card.Description>
        Each player or active mercenary occupies one of five party places.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Party.cs:Capacity,IsFull and server-scripts/PlayerParty.cs:GetNumberMembers — each player and each active mercenary occupies one of five places; other pets are not counted. -->
      <p>
        <span class="block">
          A player with two active mercenaries uses three of the five places.
        </span>
        <span class="block">
          <a href="/summons" class="reference-link">
            Companions, familiars, and pets
          </a> use none.
        </span>
      </p>
      <!-- Source: server-scripts/PlayerParty.cs:GetNumberMembers — capacity counts active mercenary references without checking health. -->
      <p>An active mercenary still uses a place while dead.</p>
      <!-- Source: server-scripts/PlayerParty.cs:UserCode_CmdInvite__String,UserCode_CmdAcceptInvite — invitee must be online, partyless and out of combat; capacity is checked at invitation and acceptance, including mercenaries. -->
      <p>
        Invite an online player who is not in a party or in combat. There must
        still be room when they accept.
      </p>
      <!-- Source: server-scripts/PlayerParty.cs:UserCode_CmdInvite__String,UserCode_CmdAcceptInvite — invitations and acceptances are ignored while either player is inside the Chambers of Chaos. -->
      <p>
        While you or the other player is inside the
        <a href="/mechanics/chambers-of-chaos" class="reference-link">
          Chambers of Chaos
        </a>, invitations do nothing, and accepting an earlier invitation clears
        it instead.
      </p>
      <!-- Source: server-scripts/Party.cs:master; PartySystem.cs:FormParty,AddToParty,LeaveParty,KickFromParty,DismissParty; PlayerParty.cs:UserCode_CmdInvite__String — any member can invite; the first remaining member leads a party that continues after its leader leaves. -->
      <p>
        <span class="block">
          The player who starts the party leads it. Any member can invite.
        </span>
        <span class="block">
          If at least two players remain when the leader leaves, the player who
          joined earliest becomes leader.
        </span>
        <span class="block">
          Only the leader can remove a member or dismiss the party.
        </span>
      </p>
      <!-- Source: server-scripts/PartySystem.cs:LeaveParty and server-scripts/PlayerParty.cs:OnDestroy — members can leave; one remaining player dissolves the party; leader destruction dismisses it. -->
      <p>
        <span class="block">Any member can leave the party.</span>
        <span class="block">
          The party dissolves when fewer than two players remain, even if
          mercenaries remain.
        </span>
        <span class="block">
          The party also dissolves if its leader disconnects.
        </span>
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="shared-rewards" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="item">Shared Rewards</Card.Title>
      <!-- Source: server-scripts/Monster.cs:OnDeath — nearby party members receive loot access and experience on a credited kill. -->
      <Card.Description>
        Nearby party players can share loot and XP from a monster kill.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Monster.cs:OnDeath — maximum threat determines credited player; pet and charmed-monster threat resolves to owner; party proximity grants loot access at death. -->
      <!-- Source: server-scripts/PlayerParty.cs:GetMembersInProximity — party proximity checks network observers and strictly less than 40 world units from the relevant player. -->
      <!-- Mirror.dll and Mirror.Components.dll in the server build of Steam build 25863605: NetworkServer.RebuildObserversCustom adds a player's own connection to its observers, so the credited player always shares. SpatialHashingInterestManagement (visRange 96 at runtime, 48-unit cells, 3×3 neighbourhood) makes every player closer than 40 yd an observer, rebuilt once per second, and ignores invisibility. -->
      <p>
        <span class="block">
          The player with the most threat on the monster gets the kill credit.
          Threat from a mercenary, companion, or charmed monster counts for its
          owner. If an NPC has the most threat, nobody gets loot or credit.
        </span>
        <span class="block">
          That player and every other player in the party closer than 40 yd to
          them get loot access. Living players receive a share of the kill XP.
        </span>
      </p>
      <!-- Source: server-scripts/Monster.cs:OnDeath — kill XP uses nearby players around the credited player, their highest level and living recipients; mercenaries are not separate recipients. -->
      <p>
        See <MechanicsLink section="experience#kill-xp">
          Experience
        </MechanicsLink>
        for the kill XP sharing calculation.
      </p>
      <!-- Source: server-scripts/PlayerLooting.cs:UserCode_CmdTakeItem__Entity__Int32__Boolean and server-scripts/PlayerParty.cs:GetMembersInProximity — gold is shared around its picker, each recipient receives the ceiling of gold divided by nearby member count. -->
      <p>
        <span class="block">Nearby party players share collected gold.</span>
        <span class="block">Distance is measured from the gold collector.</span>
      </p>
      <Calculation calculation={partyGold()} />
      <!-- Source: server-scripts/PlayerLooting.cs:UserCode_CmdTakeItem__Entity__Int32__Boolean — matching unfinished GatherQuest objectives advance for nearby party members on monster or chest pickup; the loot is consumed rather than copied. -->
      <p>
        Picking up a gather-quest drop from a monster or chest advances the
        matching unfinished quest for each nearby party member. Nobody receives
        the drop in their inventory.
      </p>
      <!-- Source: server-scripts/PlayerLooting.cs:UserCode_CmdTakeItem__Entity__Int32__Boolean and server-scripts/Monster.cs:UserCode_CmdLootMonster__NetworkConnectionToClient — ordinary loot goes into the collector's inventory; qualifying shared drops enter group rolls. -->
      <p>
        <span class="block">
          The collector receives items that do not require a roll.
        </span>
        <span class="block">
          The roll winner receives shared drops that require a roll.
        </span>
        <span class="block">
          See <a href="/mechanics/inventory#loot" class="reference-link">
            Loot Pickup
          </a> for which items roll.
        </span>
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="loot-rolls" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="chance">Need, Greed, and Pass</Card.Title>
      <Card.Description>
        Choose Need, Greed, or Pass when a shared item goes to a party roll.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/ItemsRollSystem.cs:StartRoll,TryResolve — 120-second deadline from the first roll of the same corpse or chest, early resolution once every connected player answers, unanswered choices treated as passes after expiry. -->
      <p>
        You have 2 minutes to answer. The roll resolves when everyone answers or
        time runs out. No answer counts as Pass.
      </p>
      <!-- Source: server-scripts/Player.cs:UserCode_CmdAddPlayerRollValue__String__Int32 and server-scripts/ItemsRollSystem.cs:TryResolve,Update — Need rolls exceed Greed rolls; highest result wins, and an item without a winner returns to its corpse or chest. -->
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-border">
              <th class="py-2 pr-6 text-left font-medium">Choice</th>
              <th class="py-2 text-left font-medium">Result</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-border/50">
              <td class="py-2 pr-6 font-medium">Need</td>
              <td class="py-2">
                <span class="block">Need beats every Greed roll.</span>
                <span class="block">The highest Need result wins.</span>
              </td>
            </tr>
            <tr class="border-b border-border/50">
              <td class="py-2 pr-6 font-medium">Greed</td>
              <td class="py-2">
                The highest Greed result wins if nobody chooses Need.
              </td>
            </tr>
            <tr>
              <td class="py-2 pr-6 font-medium">Pass</td>
              <td class="py-2">
                <span class="block">Pass cannot win the item.</span>
                <span class="block">
                  If everyone passes, the item stays for pickup.
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- Source: server-scripts/UIRollForItem.cs:Decide; server-scripts/ItemsRollSystem.cs:AddPlayerRollValue — a choice has no equipment-class restriction and no inventory check. -->
      <p>
        You can choose Need or Greed with a full inventory. Need does not check
        whether your class can equip the item.
      </p>
      <!-- Source: server-scripts/ItemsRollSystem.cs:TryAward,TryStore — eligible equipment goes into an empty equipment slot, keys to the key list; otherwise inventory, then the unlocked bank tabs, then a house chest take the item, with a matching stack or an empty slot. A Hardcore character's untradable item never goes to a house chest. -->
      <p>
        If your inventory is full when you win, the item goes to your <a
          href="/mechanics/inventory#bank"
          class="reference-link"
        >
          bank
        </a>. If the bank is full too, it goes to a
        <a href="/mechanics/inventory#house-chests" class="reference-link">
          house chest
        </a>.
      </p>
      <!-- Source: server-scripts/ItemsRollSystem.cs:ReturnForPickup,Detach,StoreInChest,HoldCorpse; server-scripts/ChestLoot.cs:InitializePassedLoot,AddPassedLoot,CanTakeLoot — an item without a winner or without room returns to the corpse or chest, which stays at least 60 seconds unless the monster respawns; what is left then moves to a wooden chest at that place for 61 seconds, open to everyone who could roll. -->
      <p>
        An item that nobody wins, or that the winner has no room for, returns to
        the corpse or chest. Everyone who could roll can pick it up for at least
        1 minute. If the monster respawns before that, the item moves to a
        wooden chest in the same place.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="chat-and-follow" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="dialogue">Chat and Follow</Card.Title>
      <Card.Description>
        Choose a message audience or follow another player.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/UIChat.cs:whisperChannel,partyChannel,guildChannel and server-scripts/PlayerChat.cs:OnSubmit,UserCode_CmdMsgLocal__String__String,UserCode_CmdMsgParty__String__String,UserCode_CmdMsgGuild__String,UserCode_CmdWhoPlayers,UserCode_CmdMsgWhisper__String__String__String — command prefixes and local, online whisper, party, guild and who recipients. -->
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-border">
              <th class="py-2 pr-6 text-left font-medium">Prefix</th>
              <th class="py-2 text-left font-medium">Audience or Result</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-border/50">
              <td class="py-2 pr-6 font-mono">None</td><td class="py-2">
                Players near you
              </td>
            </tr>
            <tr class="border-b border-border/50">
              <td class="py-2 pr-6 font-mono">/w Name</td><td class="py-2">
                Private message to an online character
              </td>
            </tr>
            <tr class="border-b border-border/50">
              <td class="py-2 pr-6 font-mono">/p</td><td class="py-2">
                Online party members, regardless of proximity
              </td>
            </tr>
            <tr class="border-b border-border/50">
              <td class="py-2 pr-6 font-mono">/g</td><td class="py-2">
                Online members of your <a
                  href="/mechanics/guilds"
                  class="reference-link"
                >
                  guild
                </a>
              </td>
            </tr>
            <tr>
              <td class="py-2 pr-6 font-mono">/</td><td class="py-2">
                List online characters and their zones
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- Source: server-scripts/PlayerChat.cs:UserCode_CmdMsgLocal__String__String,UserCode_CmdMsgParty__String__String,UserCode_CmdMsgGuild__String,UserCode_CmdMsgWhisper__String__String__String — all four chat channels discard messages exceeding 120 characters. -->
      <p>
        Local, party, guild, and whisper messages longer than 120 characters are
        not sent.
      </p>
      <!-- Source: server-scripts/PlayerChat.cs:OnSubmit and server-scripts/Player.cs:TryFollowSelectedPlayer,TryFollowAlly,UpdateFollowPlayer — /follow selects another living player in the same zone and only moves the follower within 1 unit; no party check or attack action. -->
      <p>
        Select a living player in your zone and enter <code>/follow</code>. You
        follow within 1 yd, without attacking. You do not need to be in their
        party.
      </p>
      <!-- Source: server-scripts/Player.cs:CancelFollowFromMovementInput,CancelFollowFromSkillUse,UpdateFollowPlayer,IsAvailableAlly — movement and skill input, either death, missing or hidden target, zone change, and a target move over 8 units cancel follow. -->
      <p>
        Moving or using a skill cancels follow. It also ends if either player
        dies, the target disappears or changes zone, or they move more than 8 yd
        at once, such as by teleporting.
      </p>
    </Card.Content>
  </Card.Root>
</div>
