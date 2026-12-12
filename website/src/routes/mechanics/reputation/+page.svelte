<script lang="ts">
  import { honestyGainBonus } from "#lib/calculation/virtues.ts";
  import { bonusRange, virtueHref } from "#lib/virtues/display.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import { MECHANICS_SECTIONS } from "#lib/data/mechanics-sections.ts";
  import Seo from "#lib/components/Seo.svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
  import Calculation from "#lib/components/Calculation.svelte";
  import {
    reputationExample,
    npcReputation,
  } from "#lib/calculation/reputation.ts";
  import {
    FACTION_ACCENTS,
    FACTION_ACCENT_FALLBACK,
  } from "#lib/constants/factions.ts";
  import type { ReputationMechanicsPageData } from "./+page.server";

  let { data }: { data: ReputationMechanicsPageData } = $props();

  // Which races begin at 500 with each faction, grouped by faction so the two
  // shared ones read once and The Forsaken's absence is visible.
  const FACTIONS = [
    { id: "army_of_order", name: "Army of Order", races: ["Human"] },
    { id: "elven_kingdom", name: "Elven Kingdom", races: ["Elf"] },
    {
      id: "children_of_illithor",
      name: "Children of Illithor",
      races: ["Dwarf"],
    },
    {
      id: "dark_alliance",
      name: "Dark Alliance",
      races: ["Fire Goblin", "Dark Elf"],
    },
    {
      id: "ancient_gods",
      name: "Ancient Gods",
      races: ["Felarii", "Drassar"],
    },
    { id: "the_forsaken", name: "The Forsaken", races: [] },
  ];

  // Tint deepens toward each end of the ladder. The nine segments are equal
  // width because the ranges span three orders of magnitude, so the strip
  // shows order and the sign change at zero; the table carries the numbers.
  const TIER_BANDS = [
    "bg-red-500/40",
    "bg-red-500/28",
    "bg-red-500/16",
    "bg-emerald-500/10",
    "bg-emerald-500/18",
    "bg-emerald-500/26",
    "bg-emerald-500/34",
    "bg-emerald-500/42",
    "bg-emerald-500/50",
  ];

  // What actually changes inside each tier. The thresholds are raw numbers, so
  // most of these sit inside a tier rather than on its boundary.
  // Source: server-scripts/UIFactions.cs:adaptTextFaction; server-scripts/Npc.cs:InteractNpc; server-scripts/UINpcTrading.cs:Update — faction-panel progress, NPC service thresholds and each item's reputation requirement.
  // Source: website/data/compendium.db:items.faction_required_to_buy — recipes, costumes and pets require 221,000, while mounts require 721,000.
  const TIER_UNLOCKS: Record<number, string> = {
    0: "NPCs of this faction refuse services",
    1: "NPCs of this faction refuse services",
    4: "Faction vendors, at 15 000 (Friendly 14 000 / 20 000 in the faction panel)",
    6: "Recipes, costumes, and pets, at 221 000 (Ally 0 / 500 000 in the faction panel)",
    7: "Mounts, at 721 000 (Revered 0 / 1 279 000 in the faction panel)",
  };

  /**
   * The tiers are contiguous, so each one is defined by the single number it
   * starts at and runs until the next tier's. Printing both ends would repeat
   * every boundary and leave the column nothing to align on.
   */
  function tierStart(min: number | null): string {
    return min === null ? "—" : formatNumber(min).replace("-", "−");
  }

  /** How much reputation a tier covers, which is what it costs to cross it. */
  function tierSpan(min: number | null, max: number | null): string {
    if (min === null || max === null) return "no limit";
    return formatNumber(max - min);
  }
</script>

{#snippet honesty()}
  <!-- Source: server-scripts/Player.cs:ApplyVirtueFactionGain — Honesty raises positive gains, rounded, and leaves losses alone. -->
  An active
  <a
    href={virtueHref("honesty")}
    class="text-blue-600 dark:text-blue-400 hover:underline"
  >
    Honesty
  </a>
  blessing adds {bonusRange(honestyGainBonus)} to the gain, rounded.
{/snippet}

<Seo
  title="Reputation Mechanics - Ancient Kingdoms"
  description="How faction reputation works in Ancient Kingdoms: the nine tiers from Hated to Exalted, every formula that moves it, and what each tier unlocks."
  path="/mechanics/reputation"
/>

<div class="container mx-auto max-w-5xl space-y-8 p-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Mechanics", href: "/mechanics" },
      { label: "Reputation" },
    ]}
  />

  <h1 class="text-4xl font-bold">Reputation Mechanics</h1>

  <PageSections sections={MECHANICS_SECTIONS["/mechanics/reputation"]} />

  <Card.Root id="factions" class="bg-muted/30">
    <Card.Header>
      <Card.Title>The Six Factions</Card.Title>
      <Card.Description>
        Your character has a separate reputation value for each of the six
        factions.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Database.cs:CharacterCreate — per-race starting faction values. -->
      <p>
        A new character starts at 0 with every faction except the one that
        matches its race, which starts at 500.
      </p>
      <div class="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {#each FACTIONS as faction (faction.id)}
          {@const accent =
            FACTION_ACCENTS[faction.id] ?? FACTION_ACCENT_FALLBACK}
          {@const FactionIcon = accent.icon}
          <div class="flex items-center gap-3">
            <div class="shrink-0 rounded-lg p-2 {accent.bg}">
              <FactionIcon class="h-5 w-5 {accent.color}" />
            </div>
            <div class="min-w-0">
              <a
                href="/factions/{faction.id}"
                class="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                {faction.name}
              </a>
              <p class="truncate">
                {#if faction.races.length > 0}
                  {faction.races.join(", ")}
                {:else}
                  No race starts here
                {/if}
              </p>
            </div>
          </div>
        {/each}
      </div>
      <!-- Source: server-scripts/GatherItem.cs:OnInteractServer; server-scripts/Npc.cs:OnDeath; server-scripts/Database.cs:CharacterCreate — faction chests raise The Forsaken, NPC kills use their listed factions, and no race starts with a Forsaken bonus. -->
      <p>
        Opening faction chests raises your standing with The Forsaken. Killing
        NPCs can also raise it.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="ladder" class="bg-muted/30">
    <Card.Header>
      <Card.Title>The Nine Tiers</Card.Title>
      <Card.Description>
        Each faction has nine standing tiers. Quests and vendors check your
        reputation points.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/UIFactions.cs:78,88,84,80,82,150-154,142-146,159-162,86,136-138,126-130,90,118-122,110-114,94-98,101-106 — adaptTextFaction maps standing to a tier label. -->
      <div class="overflow-x-auto">
        <div class="min-w-[640px]">
          <div
            class="flex h-9 overflow-hidden rounded border border-border text-center text-xs"
          >
            {#each data.tiers as tier, i (tier.id)}
              <div
                class="flex flex-1 items-center justify-center {TIER_BANDS[
                  i
                ]} {i === 3 ? 'border-l-2 border-border' : ''}"
              >
                <span class="truncate px-1 font-medium text-foreground">
                  {tier.name}
                </span>
              </div>
            {/each}
          </div>
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr class="border-b border-border">
              <th class="py-2 pr-6 text-left font-medium">Tier</th>
              <th class="py-2 pr-6 text-right font-medium">Starts At</th>
              <th class="py-2 pr-8 text-right font-medium">Points to Cross</th>
              <th class="py-2 text-left font-medium">What Changes Here</th>
            </tr>
          </thead>
          <tbody>
            {#each data.tiers as tier (tier.id)}
              <tr class="border-b border-border/50 hover:bg-muted/30">
                <td
                  class="py-2 pr-6 font-medium {tier.is_hostile
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-green-600 dark:text-green-400'}"
                >
                  {tier.name}
                </td>
                <td class="py-2 pr-6 text-right font-mono">
                  {tierStart(tier.min_value)}
                </td>
                <td class="py-2 pr-8 text-right font-mono">
                  {tierSpan(tier.min_value, tier.max_value)}
                </td>
                <td class="py-2">
                  <!-- Source: server-scripts/UIHousing.cs:Start; server-scripts/PlayerQuests.cs:144-156; server-scripts/UIFactions.cs:adaptTextFaction — house and quest requirements use total points, while the panel shows tier progress. Source: website/data/compendium.db:houses.faction_required, quests.faction_requirements — houses require 21,000 and Trial of the Ancients requires 21,000 with Elven Kingdom. -->
                  {#if tier.id === 5}
                    <a
                      href="/mechanics/housing"
                      class="text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Houses
                    </a>
                    at 21&#8239;000.
                    <a
                      href="/quests/29_trial_of_the_ancients"
                      class="text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Trial of the Ancients
                    </a>
                    requires 21&#8239;000 with Elven Kingdom (Honored 0 / 200&#8239;000
                    in the faction panel).
                  {:else if TIER_UNLOCKS[tier.id]}
                    {TIER_UNLOCKS[tier.id]}
                  {:else}
                    <span class="text-muted-foreground/50">—</span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p>Each table entry is the minimum for its tier.</p>
      <!-- Source: server-scripts/UIFactions.cs:adaptTextFaction — Neutral through Revered display whole points above the tier start, out of the tier's span. -->
      <p>
        From Neutral through Revered, the faction panel shows your progress
        toward the next tier, not your total reputation. It rounds down to whole
        points. A total of 15&#8239;000 reads Friendly 14&#8239;000 /
        20&#8239;000.
      </p>
      <!-- Source: server-scripts/Npc.cs:1750; PlayerQuests.cs:144-156; ScriptableQuest.cs:factionsRequirements — NPC services refuse standing strictly below −500, while quest requirements compare the named faction's raw value. -->
      <p>
        Quests may require reputation with a faction other than their quest
        giver's. See <a
          href="#unlocks"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          reputation requirements
        </a> for access to quests and services.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="monsters" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Killing Monsters</Card.Title>
      <Card.Description>
        A monster kill can raise standing with some factions and lower it with
        others.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Monster.cs:GetFactionGain,GetFactionLoss — GetFactionGain and GetFactionLoss calculate kill reputation. -->
      <p>
        Reputation gains depend on the monster's level, maximum Hit Points, and
        rank. Losses depend only on level and rank.
      </p>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-border">
              <th class="py-2 pr-4 text-left font-medium">Rank</th>
              <th class="py-2 pr-4 text-left font-medium">Gain per Kill</th>
              <th class="py-2 text-left font-medium">Loss per Kill</th>
            </tr>
          </thead>
          <tbody>
            <tr
              class="border-b border-border/50 odd:bg-muted/30 hover:bg-muted/50"
            >
              <td class="py-2 pr-4">Boss</td>
              <td class="py-2 pr-4">Base gain × 20</td>
              <td class="py-2">Monster level × 2</td>
            </tr>
            <tr
              class="border-b border-border/50 odd:bg-muted/30 hover:bg-muted/50"
            >
              <td class="py-2 pr-4">Elite</td>
              <td class="py-2 pr-4">Base gain × 10</td>
              <td class="py-2">Monster level</td>
            </tr>
            <tr
              class="border-b border-border/50 odd:bg-muted/30 hover:bg-muted/50"
            >
              <td class="py-2 pr-4">Normal</td>
              <td class="py-2 pr-4">Base gain</td>
              <td class="py-2">75% of monster level, not rounded</td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- Source: server-scripts/Monster.cs:OnDeath; website/data/compendium.db monsters.avatar_of_water — its kill applies both faction lists. -->
      <p>
        <span class="block">
          <a
            href="/monsters/avatar_of_water"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Avatar of Water
          </a> is a level 56 boss with 800&#8239;000 maximum Hit Points. Killing it
          raises your reputation with Elven Kingdom, Children of Illithor, and Army
          of Order, and lowers your reputation with Ancient Gods.
        </span>
      </p>
      <Calculation calculation={reputationExample(56, 800_000)} />
      <!-- Source: server-scripts/Monster.cs:OnDeath — each nearby party player receives the full faction change. -->
      <p>
        Each <a
          href="/mechanics/party#shared-rewards"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          nearby party player
        </a> receives the full reputation gain or loss from the kill.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="npcs" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Killing NPCs</Card.Title>
      <Card.Description>
        Killing an NPC changes your standing with the factions listed for that
        NPC.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Npc.cs:1599-1631 and 1646-1678 — party and solo faction changes on an NPC death. -->
      <!-- Source: server-scripts/Npc.cs:OnDeath; website/data/compendium.db npcs.is_notable — Notable NPC kill changes use each NPC's faction lists. -->
      <ul class="list-disc space-y-2 pl-5">
        {#each data.notableNpcs as npc (npc.id)}
          <li>
            Killing <a
              href="/npcs/{npc.id}"
              class="text-blue-600 dark:text-blue-400 hover:underline"
            >
              {npc.name}
            </a>, a Notable NPC, raises your reputation with {#each npc.improveFactions as faction, i (faction.id)}{i ===
              0
                ? ""
                : i === npc.improveFactions.length - 1
                  ? npc.improveFactions.length > 2
                    ? ", and "
                    : " and "
                  : ", "}<a
                href="/factions/{faction.id}"
                class="text-blue-600 dark:text-blue-400 hover:underline"
              >
                {faction.name}
              </a>{/each}{#each npc.decreaseFactions as faction, i (faction.id)}{i ===
              0
                ? " and lowers your reputation with "
                : i === npc.decreaseFactions.length - 1
                  ? npc.decreaseFactions.length > 2
                    ? ", and "
                    : " and "
                  : ", "}<a
                href="/factions/{faction.id}"
                class="text-blue-600 dark:text-blue-400 hover:underline"
              >
                {faction.name}
              </a>{/each}.
          </li>
        {/each}
      </ul>
      <Calculation calculation={npcReputation()} />
      <p>
        Each <a
          href="/mechanics/party#shared-rewards"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          nearby party player
        </a> receives the full reputation change from an NPC kill.
      </p>
      <!-- Source: server-scripts/Player.cs:IsProtectedFriendlyNpc; UISettings.cs:ProtectFriendlyNpcs,InitializeFriendlyNpcToggle — the setting defaults on but exempts NPCs targeting the player, a party member or their pets; its protect_friendly_npcs label reads "Protect NPCs" in the English localization table, read in the running game. -->
      <p>
        Turn off Protect NPCs in Settings to attack a <a
          href="/mechanics/combat#targets"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          friendly
        </a> NPC. You can fight back without changing the setting if the NPC targets
        you, a party member, or a mercenary, companion or familiar belonging to either.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="quests" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Completing Quests</Card.Title>
      <Card.Description>
        Quest reputation goes to the faction of the NPC who gave you the quest.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/PlayerQuests.cs:773-776 — quest completion raises the start NPC's faction. -->
      <p>
        <span class="block">
          Handing in an ordinary quest gives 20 reputation per recommended level
          with its starting quest giver's faction.
        </span>
        <span class="block">{@render honesty()}</span>
      </p>
      <p>
        <a
          href="/professions/adventuring"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          Adventurer quests
        </a> give no reputation.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="invasions" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Defending Cities</Card.Title>
      <Card.Description>
        Defending a city from an invasion gives {formatNumber(
          data.invasionStanding,
        )}
        reputation with the city's faction.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/RegionalEvents.cs:GrantInvasionReputation — every player who earns the defense reward gains the invasion's faction reward through ApplyVirtueFactionGain. -->
      <p>
        <a
          href="/mechanics/regional-events#invasions"
          class="text-blue-600 dark:text-blue-400 hover:underline"
        >
          Regional Events
        </a>
        lists each city's faction. {@render honesty()}
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="chests" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Looting Faction Chests</Card.Title>
      <!-- Source: server-scripts/GatherItem.cs:OnInteractServer — faction changes happen before the chest's reward roll. -->
      <Card.Description>
        Opening a faction chest costs 200 reputation with its faction and gives
        200 with The Forsaken.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/GatherItem.cs:OnInteractServer — both reputation changes precede the reward roll. Source: website/data/compendium.db:chests — all 54 faction chests have a 75% gold reward chance and require no key. -->
      <p>
        Both reputation changes apply even if the chest gives no gold. The
        chance of gold is 75%. {@render honesty()}
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="pets" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Petting Animals</Card.Title>
      <Card.Description>
        Petting a friendly animal grants 1 - 4 reputation with its faction.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/PetFriendly.cs:689-703 — clicking within 3 units pets the animal and grants faction at most every 30 seconds. -->
      <!-- Source: server-scripts/Player.cs:ApplyVirtueFactionGain — petting adds its value through the Honesty blessing like every other gain. -->
      <p>
        Click an animal within 3 yd to pet it. The same animal can grant
        reputation only once every 30 seconds. {@render honesty()}
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="unlocks" class="bg-muted/30">
    <Card.Header>
      <Card.Title>What Reputation Unlocks</Card.Title>
      <Card.Description>
        Vendors, houses, quests, and other services check your points with the
        relevant faction.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <ul class="list-disc space-y-2 pl-5">
        <li>
          <!-- Source: server-scripts/Npc.cs:InteractNpc; server-scripts/UIFactions.cs:adaptTextFaction — faction vendors require 15,000 total points, shown as Friendly 14,000 / 20,000. -->
          <a
            href="/npcs"
            class="font-bold text-blue-600 dark:text-blue-400 hover:underline"
          >
            Faction vendors
          </a>
          require 15&#8239;000 reputation (Friendly 14&#8239;000 / 20&#8239;000 in
          the faction panel).
        </li>
        <li>
          <!-- Source: server-scripts/UINpcTrading.cs:550-554 — per-item faction requirement against the vendor's faction. -->
          <strong class="text-foreground">Some items</strong> require additional reputation
          with the selling NPC's faction, even when the NPC opens their shop.
        </li>
        <li>
          <!-- Source: server-scripts/UIHousing.cs:Start; server-scripts/UIFactions.cs:adaptTextFaction — house purchase checks faction reputation, and Honored begins at 21,000. Source: website/data/compendium.db:houses.faction_required — all nine houses require 21,000. -->
          <a
            href="/mechanics/housing"
            class="font-bold text-blue-600 dark:text-blue-400 hover:underline"
          >
            Houses
          </a> each require 21&#8239;000 reputation with their own faction (Honored
          0 / 200&#8239;000 in the faction panel).
        </li>
        <li>
          <!-- Source: server-scripts/PlayerQuests.cs:144-156 — every quest faction requirement must be met. -->
          <strong class="text-foreground">Quests</strong> can require any amount with
          any faction. You have to meet every listed requirement before you can pick
          the quest up.
        </li>
        <li>
          <!-- Source: server-scripts/Npc.cs:1750-1752 — faction values below -500 select the lowFactionMessages branch instead of services. -->
          <strong class="text-foreground">Below −500</strong> reputation, NPCs of
          that faction refuse to talk to you, so you cannot shop, take quests, or
          use their services.
        </li>
      </ul>
      <p>
        <span class="block">Reputation does not change prices.</span>
        <span class="block">
          NPC prices include a <a
            href="/mechanics/character#attributes"
            class="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Charisma discount
          </a>.
        </span>
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="decay" class="bg-muted/30">
    <Card.Header>
      <Card.Title>Decay and Limits</Card.Title>
      <Card.Description>
        Reputation does not decay over time or stop at a maximum or minimum.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-4 text-sm text-muted-foreground">
      <!-- Source: server-scripts/Player.cs:15996-16000, Monster.cs:3486-3498, Npc.cs:1653-1663, PlayerQuests.cs:773-776, GatherItem.cs:412-420 — every write adds or subtracts without clamping. -->
      <!-- Source: server-scripts/Database.cs:setFactionValue — setFactionValue assigns value directly to character_factions.value. -->
      <p>
        Your reputation can keep rising above Exalted or falling below Hated.
      </p>
      <!-- Source: server-scripts/UIFactions.cs:80,158-162 — the Exalted readout clamps only the slider. -->
      <!-- Source: server-scripts/UIFactions.cs:101-107 — the Hated readout floors the displayed number at 0. -->
      <p>
        <span class="block">
          At Exalted, the faction panel shows "Max" and fills its slider even as
          your points keep increasing.
        </span>
        <span class="block">
          At Hated, it shows 0 out of 10&#8239;000 at −13&#8239;000 or lower,
          even as your points keep decreasing.
        </span>
      </p>
    </Card.Content>
  </Card.Root>
</div>
