<script lang="ts">
  import MechanicsPage from "#lib/components/mechanics/MechanicsPage.svelte";
  import MechanicsSection from "#lib/components/mechanics/MechanicsSection.svelte";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import StageLane, {
    type EventStage,
  } from "#lib/components/reference/StageLane.svelte";
  import Check from "@lucide/svelte/icons/check";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import {
    hostsHerbRequests,
    hostsOreRequests,
    huntPlayers,
    needsLevel35Player,
  } from "#lib/data/regional-events.ts";
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  const standardRegions = $derived(
    data.regions.filter((region) => !needsLevel35Player(region.zone_number)),
  );

  // Every invasion grants the same standing, so the rewards card names one amount. A
  // patch that varies it fails the build here instead of publishing a wrong number.
  const invasionStanding = $derived.by(() => {
    const amounts = new Set(
      data.invasions
        .map((invasion) => invasion.faction_reward)
        .filter((amount) => amount > 0),
    );
    if (amounts.size !== 1)
      throw new Error("City invasions grant different faction standing");
    return [...amounts][0];
  });

  // Source: server-scripts/RegionalEventText.cs:Title — the six activity titles.
  const EVENTS = [
    { name: "The Apothecaries' Call", counts: "Each plant you gather." },
    { name: "Fires of the Forge", counts: "Each ore you mine." },
    { name: "The Fishers' Request", counts: "Each fish you catch." },
    {
      name: "A Regional Hunt",
      counts:
        "Each requested animal you help kill, if you are nearby when it dies.",
    },
    {
      name: "Cook for [city]",
      counts:
        "Each of the city's dishes you cook at an oven in the city, at any quality.",
    },
    {
      name: "Defend [city]",
      counts: "Each invader you help kill, if you are nearby when it dies.",
    },
  ];

  // Source: server-scripts/RegionalEventProgress.cs:RegionalEventProgress,StartInvasion; RegionalEvents.cs:TryStart — an invasion waits 1200 seconds for a player, then its attack runs 600 seconds. Neither is a server setting.
  const INVASION_WARNING_MINUTES = 20;
  const INVASION_ATTACK_MINUTES = 10;

  const minutes = (count: number) => `${formatNumber(count)} min`;

  const prosperityStage = $derived<EventStage>({
    name: "Prosperity",
    topic: "gain",
    tone: "success",
    time: minutes(data.settings.prosperity_duration_minutes),
    text: "Helpers get their reward. The whole region gets bonus XP.",
  });

  const eventLanes = $derived<{ title: string; stages: EventStage[] }[]>([
    {
      title: "Supply, Hunting, and Cooking Requests",
      stages: [
        {
          name: "Request",
          topic: "quest",
          tone: "neutral",
          time: `up to ${minutes(data.settings.activity_duration_minutes)}`,
          text: "Gather, fish, hunt, or cook until the goal is reached.",
        },
        prosperityStage,
      ],
    },
    {
      title: "City Invasions",
      stages: [
        {
          name: "Warning",
          topic: "regionalEvent",
          tone: "warning",
          time: `up to ${minutes(INVASION_WARNING_MINUTES)}`,
          text: "No invaders yet. A level 35 or higher player entering the region starts the attack.",
        },
        {
          name: "Attack",
          topic: "combat",
          tone: "danger",
          time: `up to ${minutes(INVASION_ATTACK_MINUTES)}`,
          text: "Invaders attack the city in waves until the goal is reached.",
        },
        prosperityStage,
      ],
    },
  ]);
</script>

{#snippet hosts(available: boolean)}
  <td class="p-3 text-center">
    {#if available}
      <Check class="inline size-4 text-positive" aria-label="Yes" />
    {:else}
      <span aria-label="No">—</span>
    {/if}
  </td>
{/snippet}

<MechanicsPage
  href="/mechanics/regional-events"
  searchTitle="Regional Event Mechanics"
  description="Regional events (Dynamic Events) in Ancient Kingdoms: objectives, contribution rewards, city invasions, and the Prosperity experience bonus."
>
  {#snippet intro()}
    <!-- Source: server-scripts/UIQuestTracking.cs:LateUpdate; server-scripts/RegionalEventText.cs:TrackingSummary — while a player is in the event's region, quest tracking shows the objective, progress, contribution and time left. -->
    <p class="text-muted-foreground">
      Regional events, also called Dynamic Events, ask everyone in a region for
      help: gather supplies, hunt, cook, or defend a city from invaders. While
      you are in the region, your quest tracker shows the goal, your progress,
      and the time left. Help at least 3 times to earn a reward, and the whole
      region prospers when the goal is reached.
    </p>
  {/snippet}

  <MechanicsSection id="availability" class="space-y-4 text-muted-foreground">
    <!-- Source: server-scripts/RegionalEvents.cs:StartServer,TickServer — checks start 300 seconds after server start and repeat every 1800 seconds, with a 30% roll if connected players exist and no event is active or waiting. -->
    <p>
      Every 30 minutes there is a 30% chance that an event starts, as long as
      someone is online and no other event is running. The first chance comes 5
      minutes after the world starts.
    </p>
    <!-- Source: server-scripts/RegionalEvents.cs:TryStart — zones 1 through 5 are candidates unless occupied by the current event or Prosperity. Northern Wastes requires an online level 35 player and an invasion definition. -->
    <p>
      Events take place in
      {#each standardRegions as region, i (region.zone_id)}{#if i > 0}{i ===
          standardRegions.length - 1
            ? ", and "
            : ", "}{/if}<a
          href="/zones/{region.zone_id}"
          class="reference-link"
        >
          {region.zone_name}
        </a>{/each}. Events in the
      <a href="/zones/northern_wastes" class="reference-link">
        Northern Wastes
      </a>
      and city invasions only happen while a level 35 or higher player is online.
      The same region never gets two events in a row, and a region gets no event while
      it prospers.
    </p>
    <!-- Source: server-scripts/RegionalEvents.cs:TickServer,TryStart; server-scripts/RegionalEventProgress.cs:RegionalEventProgress,StartInvasion — ordinary requests use the configured activity duration. Invasions wait 1200 seconds for a living level 35 participant in the region, then run for 600 seconds. -->
    <!-- Source: server-scripts/RegionalEventSettings.cs:enabled,activityDurationMinutes,prosperityDurationMinutes — enabled state and activity and Prosperity durations are configured settings. -->
    <!-- Source: server-scripts/RegionalInvasions.cs:Tick; RegionalEvents.cs:TickServer; RegionalEventProgress.cs:RegionalEventProgress,StartInvasion,Advance — no invaders spawn before the invasion starts. A living level 35 participant in the zone starts it, and an unstarted invasion expires after 1200 seconds. -->
    <!-- Source: server-scripts/RegionalEventProgress.cs:Contribute,Advance,TakeRewards; server-scripts/RegionalEventText.cs:Notice — reaching the goal starts Prosperity at once. An expired event pays nothing and has no penalty. -->
    <div class="space-y-6 pt-2">
      <h3 class="font-semibold text-foreground">How an Event Runs</h3>
      <div class="space-y-8">
        {#each eventLanes as lane (lane.title)}
          <section class="lg:grid lg:grid-cols-[12rem_repeat(3,minmax(0,1fr))]">
            <h4
              class="mb-4 text-sm font-semibold text-foreground lg:mb-0 lg:pt-2 lg:pr-6"
            >
              {lane.title}
            </h4>
            <div class="lg:col-span-3">
              <StageLane stages={lane.stages} />
            </div>
          </section>
        {/each}
      </div>
      <!-- Source: server-scripts/RegionalInvasions.cs:FailIfCityDefeated; server-scripts/RegionalEventProgress.cs:FailInvasion — an active invasion fails as soon as every townsperson in the city is dead. -->
      <p class="flex items-start gap-2 text-sm">
        <TopicIcon plain topic="time" class="mt-0.5 size-4" />
        If a stage runs out of time, the event ends with no reward and no penalty.
        An invasion also fails at once if every townsperson in the city dies.
      </p>
    </div>
    {#if !data.settings.enabled}
      <p>Regional events are switched off in the exported server settings.</p>
    {/if}
  </MechanicsSection>

  <MechanicsSection id="activities" class="space-y-4 text-muted-foreground">
    <!-- Source: server-scripts/RegionalEventText.cs:Title — the six activity titles. -->
    <div class="overflow-x-auto">
      <table class="w-full text-sm border-collapse">
        <thead>
          <tr class="border-b">
            <th class="p-3 text-left font-medium text-foreground">
              Event
            </th><th class="p-3 text-left font-medium text-foreground">
              What Counts
            </th>
          </tr>
        </thead>
        <tbody class="[&>tr:nth-child(odd)]:bg-muted/30">
          {#each EVENTS as event (event.name)}
            <tr class="border-b last:border-0">
              <td class="p-3 font-medium text-foreground sm:whitespace-nowrap">
                {event.name}
              </td>
              <td class="p-3">{event.counts}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <!-- Source: server-scripts/RegionalEventProgress.cs:Contribute; server-scripts/RegionalEvents.cs:RecordInvasionKill — each distinct action advances the goal once and can credit multiple hunters. Invader deaths advance the goal even without a credited player. -->
    <!-- Source: server-scripts/RegionalEvents.cs:RecordGather; RegionalEventActivities.cs:Discover,FindCityDishes,IsFishingCatch — quest items do not count for gathering, fishing or cooking. -->
    <!-- Source: server-scripts/RegionalEventText.cs:Objective — players keep gathered resources, fish and cooked dishes. -->
    <p>
      All players in the region work toward the same goal. A kill counts for
      everyone who helped. Invaders killed by townsfolk also count. Quest items
      do not count. You keep what you gather, catch, and cook.
    </p>
  </MechanicsSection>

  <MechanicsSection id="regions" class="space-y-4 text-muted-foreground">
    <!-- Source: server-scripts/RegionalEvents.cs:AddHunter,RecordGather,RecordHuntKill,RecordFish,RecordCooking,NearActivity,TryStart — gathering uses 5 yd, hunting uses 40 yd, fishing and cooking use 2.5 yd from the activity collider. Herbs exclude Northern Wastes. Ore uses zones 2, 3 and 5. -->
    <!-- Source: server-scripts/RegionalEventActivities.cs:Discover — fishing needs valid spots and fish, and cooking needs city ovens and dishes made from the city's animal meat. -->
    <!-- Source: server-scripts/RegionalEventActivities.cs:Discover — a hunt animal needs at least three always-respawning spawns, each supplying 1 + floor(half the event duration / (respawn + corpse time)) kills, summing to at least the goal. -->
    <p>
      A hunt asks for one of the region's animals. The game only picks an animal
      whose spawns can supply the whole goal in half the event's time. More
      players in the region raise the goal, so some animals are only picked when
      fewer players are there.
    </p>
    <ScrollRegion label="Events by Region">
      <table class="w-full text-sm border-collapse">
        <thead>
          <tr class="border-b">
            <th class="p-3 text-left font-medium text-foreground">
              Region
            </th><th class="p-3 text-center font-medium text-foreground">
              Plants
            </th><th class="p-3 text-center font-medium text-foreground">
              Ore
            </th><th class="p-3 text-center font-medium text-foreground">
              Fish
            </th><th class="p-3 text-left font-medium text-foreground">
              Hunt
            </th><th class="p-3 text-left font-medium text-foreground">
              Cook and Defend
            </th>
          </tr>
        </thead>
        <tbody class="[&>tr:nth-child(odd)]:bg-muted/30">
          {#each data.regions as region (region.zone_id)}
            <tr class="border-b last:border-0">
              <td class="p-3">
                <a
                  href="/zones/{region.zone_id}"
                  class="whitespace-nowrap reference-link"
                >
                  {region.zone_name}
                </a>{#if needsLevel35Player(region.zone_number)}<span
                    class="block text-sm"
                  >
                    Needs a level 35 or higher player online
                  </span>{/if}
              </td>
              {@render hosts(hostsHerbRequests(region.zone_number))}
              {@render hosts(hostsOreRequests(region.zone_number))}
              {@render hosts(Boolean(region.fishing))}
              <td class="p-3">
                {#each data.huntTargets.filter((target) => target.region_zone_id === region.zone_id) as target (target.monster_id)}
                  {@const players = huntPlayers(target.max_players)}
                  <span class="block whitespace-nowrap min-h-6">
                    <a
                      href="/monsters/{target.monster_id}"
                      class="reference-link"
                    >
                      {target.monster_name}
                    </a>{#if players}<span class="ml-1 text-sm">
                        ({players})
                      </span>{/if}
                  </span>
                {/each}
              </td>
              <td class="p-3 whitespace-nowrap">
                {#if region.cooking_city_name}<a
                    href="#invasion-{region.cooking_city}"
                    class="reference-link"
                  >
                    {region.cooking_city_name}
                  </a>{:else}—{/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </ScrollRegion>
  </MechanicsSection>

  <MechanicsSection id="rewards" class="space-y-4 text-muted-foreground">
    <!-- Source: server-scripts/RegionalEventProgress.cs:RegionalEventProgress; server-scripts/RegionalEvents.cs:IsParticipant,TryStart — goals count living, connected players in the chosen region at event creation, with at most four extra participants. -->
    <p>
      The goal depends on how many players are in the region when the event
      starts, up to 5. Players who arrive later do not change it.
    </p>
    <div class="grid gap-4 sm:grid-cols-2">
      <div class="rounded-md border bg-muted/30 p-4">
        <h3 class="font-semibold text-foreground">
          Supply, Hunting, and Cooking Requests
        </h3>
        <p>12 actions, plus 3 for each extra player (12 - 24)</p>
      </div>
      <div class="rounded-md border bg-muted/30 p-4">
        <h3 class="font-semibold text-foreground">City Invasions</h3>
        <p>60 invaders, plus 10 for each extra player (60 - 100)</p>
      </div>
    </div>
    <!-- Source: server-scripts/RegionalEventProgress.cs:Contribute,TakeRewards; server-scripts/RegionalEvents.cs:Record — three contributions qualify for rewards, computed from the first contribution's level and XP requirement, and only connected players in the region at completion receive them. -->
    <!-- Source: server-scripts/RegionalEvents.cs:TickServer; server-scripts/Experience.cs:current — the quarter-level reward is added to the experience pool, which becomes Veteran XP at level 50. -->
    <!-- Source: server-scripts/RegionalEvents.cs:Record,GrantInvasionReputation — each player who earns the reward of a city invasion gains the invasion's faction standing. -->
    <p>
      Help at least 3 times and be in the region when the goal is reached. You
      get 20 + 10 × your level in gold ({formatNumber(20 + 10 * data.maxLevel)} at
      level {data.maxLevel}) and 25% of a full level's XP. At level {data.maxLevel}
      this is Veteran XP. Defending a city also raises your standing with its faction
      by {formatNumber(invasionStanding)}.
    </p>
  </MechanicsSection>

  <MechanicsSection id="prosperity" class="space-y-4 text-muted-foreground">
    <!-- Source: server-scripts/RegionalEventProgress.cs:Contribute,ExperienceReward; server-scripts/RegionalEvents.cs:CombatRegion,ExperienceReward — completion grants a regional 15% XP multiplier, floored, with dungeon combat mapped to its parent region. -->
    <!-- Source: server-scripts/PlayerQuests.cs:TryCompleteQuest; server-scripts/Player.cs:UserCode_CmdGetExperienceNewZone__Int64,UserCode_CmdMakePotion__Int32,UserCode_CmdCraftItem__NetworkIdentity__Int32; server-scripts/Npc.cs:OnDeath — quest, discovery, crafting and NPC kill XP bypass the Prosperity multiplier. -->
    <p>
      When the goal is reached, the region prospers for
      {formatNumber(data.settings.prosperity_duration_minutes)} minutes. Everyone
      in the region gets 15% more XP from monsters, including in its dungeons, and
      from gathering and fishing outside dungeons. Players who did not help get the
      bonus too. Quests, crafting, exploring, and NPC kills get no bonus.
    </p>
    <SeeAlso links={[{ href: "/mechanics/experience", label: "Experience" }]} />
  </MechanicsSection>

  <MechanicsSection id="invasions" class="space-y-4 text-muted-foreground">
    <!-- Source: server-scripts/RegionalInvasions.cs:Tick — invaders cycle through the configured attacker list, use the configured level range and health multiplier, and keep only their first skill. -->
    <ScrollRegion label="City Invasions">
      <table class="w-full text-sm border-collapse">
        <thead>
          <tr class="border-b">
            <th class="p-3 text-left font-medium text-foreground">City</th><th
              class="p-3 text-left font-medium text-foreground"
            >
              Faction
            </th><th class="p-3 text-left font-medium text-foreground">
              Invader Level
            </th><th class="p-3 text-left font-medium text-foreground">
              Invader Health
            </th><th class="p-3 text-left font-medium text-foreground">
              Invaders
            </th><th class="p-3 text-left font-medium text-foreground">
              Cooking Request
            </th>
          </tr>
        </thead>
        <tbody class="[&>tr:nth-child(odd)]:bg-muted/30">
          {#each data.invasions as invasion (invasion.id)}
            <tr
              id="invasion-{invasion.city}"
              class="scroll-mt-20 border-b last:border-0"
            >
              <td class="p-3">
                <span class="block font-medium text-foreground">
                  {invasion.city_name}
                </span><a
                  href="/zones/{invasion.zone_id}"
                  class="reference-link"
                >
                  {invasion.zone_name}
                </a>
              </td>
              <!-- Source: server-scripts/RegionalEvents.cs:GrantInvasionReputation — a successful defense raises the invasion's reward faction. -->
              <td class="p-3">
                {#if invasion.reward_faction_id && invasion.reward_faction_name}<a
                    href="/factions/{invasion.reward_faction_id}"
                    class="reference-link"
                  >
                    {invasion.reward_faction_name}
                  </a>{:else}None{/if}
              </td>
              <td class="p-3 whitespace-nowrap">
                {formatRange(invasion.minimum_level, invasion.maximum_level)}
              </td>
              <td class="p-3 whitespace-nowrap">
                {invasion.health_multiplier === 1
                  ? "Normal"
                  : `${invasion.health_multiplier} × normal`}
              </td>
              <td class="p-3">
                <ul class="space-y-1">
                  {#each invasion.attackers as attacker (attacker.ordinal)}<li>
                      <EntityLink
                        href="/monsters/{attacker.monster_id}"
                        name={attacker.monster_name}
                        domain="monster"
                        entityId={attacker.monster_id}
                        imageKind="primary"
                        imageAvailable={data.attackerImagePaths[
                          attacker.monster_id
                        ]}
                        variant="reference"
                        size={28}
                        fallback="monster"
                      />
                    </li>{/each}
                </ul>
              </td>
              <td class="p-3">
                {#if invasion.cookingDishes.length > 0}
                  <ul class="space-y-1">
                    {#each invasion.cookingDishes as dish (dish.item_id)}
                      {@const link = data.dishLinks[dish.item_id]}
                      <li>
                        <ItemLink
                          itemId={dish.item_id}
                          itemName={dish.item_name}
                          quality={link.quality}
                          tooltipHtml={link.tooltipHtml}
                          imageAvailable={link.imagePath}
                          variant="reference"
                          fallback="item"
                        />
                      </li>
                    {/each}
                  </ul>
                {:else}
                  None
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </ScrollRegion>
    <!-- Source: server-scripts/RegionalInvasions.cs:Tick — waves contain up to eight attackers every 20 seconds, at most 24 live attackers, and no gold, item drops or faction changes. -->
    <!-- Source: server-scripts/RegionalInvasions.cs:AdjustCombatDamage,NotifyAttack,AllowsCombat — invaders deal ten times damage to city citizens, take a tenth from them with a minimum of one damage, and only attack participating players inside the city. -->
    <p>
      Invaders arrive in waves of up to 8 every 20 seconds, with at most 24 at
      once. They attack the townsfolk and leave you alone until you hit them.
      They only use their basic attack. They drop no loot or gold, and killing
      them does not change your reputation.
    </p>
    <!-- Source: server-scripts/Npc.cs:OnDeath — a citizen killed by a regional invader respawns 900 seconds after death. -->
    <p>
      Invaders deal 10 times their normal damage to townsfolk. Townsfolk deal
      only a tenth of their normal damage to invaders. A townsperson killed by
      an invader comes back after 15 minutes.
    </p>
  </MechanicsSection>
</MechanicsPage>
