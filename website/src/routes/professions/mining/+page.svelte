<script lang="ts">
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import { formatRecommendedLevel } from "#lib/utils/quests.ts";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import MasteryCurve from "#lib/components/professions/MasteryCurve.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import ItemSourceLinks from "#lib/components/ItemSourceLinks.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import Pickaxe from "@lucide/svelte/icons/pickaxe";
  import {
    formatGatheringRespawn,
    formatNumber,
    formatRange,
  } from "#lib/utils/format.ts";
  import {
    DWARF_STARTING_MINING_PERCENT,
    MINING_SUCCESS_FLOOR,
    isMineable,
    isMiningEffortless,
    miningSkillGainChancePercent,
    miningSkillGainRange,
    miningSuccessPercent,
    rawMiningSuccessChance,
  } from "#lib/utils/mining.ts";

  let { data } = $props();

  let skillLevel = $state(0);
  let pickaxeQuality = $state(0);

  const ROMAN = ["I", "II", "III", "IV", "V"];

  const sections = [
    { id: "how-it-works", label: "How Mining and Pickaxes Work" },
    { id: "pickaxes", label: "Pickaxes" },
    { id: "calculator", label: "Success by Skill" },
    { id: "ores", label: "Ores" },
    { id: "where", label: "Where to Mine" },
    { id: "gems", label: "Bonus Gems" },
    { id: "uses", label: "What Ore Is For" },
  ];

  const bestPickaxe = $derived(
    data.pickaxes.find((p) => p.quality === pickaxeQuality) ?? null,
  );
  const pickaxeBonus = $derived(bestPickaxe?.mining_success_bonus ?? 0);
  const topPickaxe = $derived(data.pickaxes.at(-1) ?? null);
  const bonusPickaxes = $derived(
    data.pickaxes.filter((p) => p.mining_success_bonus > 0),
  );
  const gainChance = $derived(miningSkillGainChancePercent(skillLevel));
  const payingTiers = $derived(
    data.ores.filter(
      (ore) =>
        skillLevel < 100 &&
        isMineable(ore.tier, pickaxeQuality, skillLevel, pickaxeBonus) &&
        !isMiningEffortless(ore.tier, skillLevel),
    ),
  );
  const mineableTiers = $derived(
    data.ores.filter((ore) =>
      isMineable(ore.tier, pickaxeQuality, skillLevel, pickaxeBonus),
    ),
  );

  // Source: server-scripts/GatherItem.cs:OnInteractServer — the skill above which
  // each tier stops granting mastery, paired with the tiers it silences.
  const NO_GAIN_BANDS = [
    { from: 0.25, label: "I" },
    { from: 0.5, label: formatRange("I", "II") },
    { from: 0.75, label: formatRange("I", "III") },
  ];

  const curveSeries = $derived(
    data.ores.map((ore) => ({
      id: ore.id,
      label: `${ROMAN[ore.tier]} ${ore.name}`,
      chanceAt: (skillPercent: number) =>
        rawMiningSuccessChance(
          ore.tier,
          pickaxeQuality,
          skillPercent,
          pickaxeBonus,
        ),
      // Source: server-scripts/GatherItem.cs:607-615 — no tier grants skill at the cap.
      isEffortlessAt: (skillPercent: number) =>
        skillPercent >= 100 || isMiningEffortless(ore.tier, skillPercent),
    })),
  );

  const maxZoneNodes = $derived(
    Math.max(...data.ores.flatMap((o) => o.zones.map((z) => z.node_count))),
  );
</script>

<Seo
  title={`${data.profession.name} - Ancient Kingdoms`}
  description={`Mining raises your success chance on higher-tier ore. ${formatNumber(data.ores.length)} ores across ${formatNumber(data.totalNodes)} nodes, with success odds, respawn timers, bonus gems, and what each ore is used for.`}
  path="/professions/mining"
/>

<div class="container mx-auto max-w-6xl space-y-10 p-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Professions", href: "/professions" },
      { label: data.profession.name },
    ]}
  />

  <ProfessionHeader
    profession={data.profession}
    icon={Pickaxe}
    iconClass="text-amber-500"
    iconBackgroundClass="bg-amber-500/10"
    {sections}
  >
    <!-- Source: server-scripts/Utils.cs:GetSuccessProbMining — tier V is 0.05 per
         pickaxe quality plus 0.5 per skill plus the pickaxe's success bonus, so a
         Draconium pickaxe alone gives 30% and full Mining adds the other 50 points. -->
    <p>
      Mine ore from nodes across the world. Your skill and your pickaxe together
      control your chance to get ore from a node.
      {#if topPickaxe}
        <strong class="font-semibold text-foreground">
          A Draconium node with a Draconium pickaxe gives {miningSuccessPercent(
            4,
            topPickaxe.quality,
            0,
            topPickaxe.mining_success_bonus,
          ).toFixed(0)}% at 0 Mining and {miningSuccessPercent(
            4,
            topPickaxe.quality,
            100,
            topPickaxe.mining_success_bonus,
          ).toFixed(0)}% at 100.
        </strong>
      {/if}
    </p>
  </ProfessionHeader>

  <section id="how-it-works" class="space-y-4">
    <h2 class="text-xl font-semibold">How Mining and Pickaxes Work</h2>
    <ol class="divide-y divide-border">
      <!-- Source: server-scripts/Player.cs:TryGetSelectedPickaxe — the gather needs a
           Pickaxe-category weapon that is not broken. -->
      <li class="grid grid-cols-[1.5rem_1fr] gap-3 py-3 first:pt-0">
        <span class="text-sm tabular-nums text-muted-foreground">1</span>
        <div>
          <p class="font-medium">Carry a pickaxe.</p>
          <p class="mt-0.5 text-pretty text-sm text-muted-foreground">
            On nodes where your success chance is below 100%, a higher-quality
            <a
              href="#pickaxes"
              class="text-blue-600 hover:underline dark:text-blue-400"
            >
              pickaxe
            </a> can improve it. A broken pickaxe does not work.
          </p>
          <!-- Source: server-scripts/Player.cs:12495-12500; server-scripts/PlayerInventory.cs:802-816 — invalid selection falls back to the highest-quality working inventory pickaxe. -->
          <p class="mt-0.5 text-pretty text-sm text-muted-foreground">
            If no usable pickaxe is selected, the game selects the best one in
            your inventory.
          </p>
        </div>
      </li>
      <!-- Source: server-scripts/GatherItem.cs:OnInteractServer — below 0.2 the node
           refuses the attempt outright.
           Source: server-scripts/PlayerInventory.cs:DecreaseDurabilityPickaxe — one
           durability is spent before the success roll, so a failure still costs it. -->
      <li class="grid grid-cols-[1.5rem_1fr] gap-3 py-3">
        <span class="text-sm tabular-nums text-muted-foreground">2</span>
        <div>
          <p class="font-medium">Click a node.</p>
          <p class="mt-0.5 text-pretty text-sm text-muted-foreground">
            If your chance is less than {MINING_SUCCESS_FLOOR * 100}%, you
            cannot mine the node. Each try costs 1 durability. This includes the
            tries that fail.
          </p>
        </div>
      </li>
      <li class="grid grid-cols-[1.5rem_1fr] gap-3 py-3">
        <span class="text-sm tabular-nums text-muted-foreground">3</span>
        <div>
          <p class="font-medium">Collect the ore.</p>
          <!-- Source: server-scripts/GatherItem.cs:408-430,469-480,572-579 — success depletes the node and can give ore and a separate random drop. -->
          <p class="mt-0.5 text-pretty text-sm text-muted-foreground">
            A successful mine gives ore and a separate chance at a <a
              href="#gems"
              class="text-blue-600 hover:underline dark:text-blue-400"
            >
              gem
            </a>. Only a successful attempt depletes the node. A failure leaves
            it ready.
          </p>
        </div>
      </li>
    </ol>
    <!-- Source: server-scripts/RegionalEvents.cs:RecordGather — ore mined in the region during Fires of the Forge advances its goal. -->
    <p class="text-sm text-muted-foreground">
      Each ore you mine also counts toward
      <a
        href="/mechanics/regional-events#regions"
        class="text-blue-600 hover:underline dark:text-blue-400"
      >
        Fires of the Forge
      </a> while that regional event runs in your region.
    </p>
  </section>

  <section id="pickaxes" class="space-y-4">
    <h2 class="text-xl font-semibold">Pickaxes</h2>
    <p class="max-w-2xl text-balance text-sm text-muted-foreground">
      You need 40% Mining to use a Rusty Pickaxe on a Tier V node. A Draconium
      Pickaxe works at any skill.
    </p>
    <ScrollRegion label="Pickaxe sources" class="rounded-lg border">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b bg-muted/50 text-left text-sm">
            <th class="whitespace-nowrap p-3 font-medium">Pickaxe</th>
            <th class="whitespace-nowrap p-3 text-right font-medium">
              Tier V at 100 Mining
            </th>
            <th class="min-w-52 p-3 font-medium">Where to Get It</th>
          </tr>
        </thead>
        <tbody>
          {#each data.pickaxes as pickaxe (pickaxe.id)}
            <tr class="border-b align-top last:border-0">
              <td class="whitespace-nowrap p-3">
                <ItemLink
                  variant="reference"
                  fallback={Package}
                  itemId={pickaxe.id}
                  itemName={pickaxe.name}
                  quality={pickaxe.quality}
                  tooltipHtml={pickaxe.tooltip_html}
                  imageAvailable={data.itemIconPaths[pickaxe.id]}
                />
              </td>
              <!-- Source: server-scripts/Utils.cs:GetSuccessProbMining — on tier 4 the
                   chance is quality × 0.05 plus skill × 0.5 plus the pickaxe's success bonus. -->
              <td class="p-3 text-right tabular-nums">
                {miningSuccessPercent(
                  4,
                  pickaxe.quality,
                  100,
                  pickaxe.mining_success_bonus,
                ).toFixed(0)}%
              </td>
              <td class="p-3">
                <ItemSourceLinks
                  groups={pickaxe.source_groups}
                  itemId={pickaxe.id}
                  limit={2}
                />
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </ScrollRegion>
  </section>

  <section id="calculator" class="space-y-4">
    <h2 class="text-xl font-semibold">Success by Skill</h2>
    <p class="max-w-2xl text-balance text-sm text-muted-foreground">
      On Tier V ore, each pickaxe quality adds 5% to your success chance. Each
      1% Mining adds another 0.5% to that chance.
      {#each bonusPickaxes as pickaxe (pickaxe.id)}
        On any ore, the {pickaxe.name} adds {(
          pickaxe.mining_success_bonus * 100
        ).toFixed(0)}% more.
      {/each}
      In the shaded bands, the node still gives ore and <MechanicsLink
        section="experience#gathering-xp"
      >
        experience
      </MechanicsLink>, but no more Mining skill.
    </p>

    <div class="space-y-5 rounded-lg border p-4 md:p-5">
      <div class="flex flex-wrap gap-x-8 gap-y-4">
        <div class="flex w-full min-w-0 flex-wrap items-center gap-3 sm:w-auto">
          <label
            for="skill"
            class="text-sm uppercase tracking-wider text-muted-foreground"
          >
            Mining Skill
          </label>
          <input
            id="skill"
            type="range"
            min="0"
            max="100"
            bind:value={skillLevel}
            class="w-44 max-w-full accent-amber-500"
          />
          <output class="w-14 text-lg font-semibold tabular-nums">
            {skillLevel}%
          </output>
        </div>
        <div class="flex w-full min-w-0 flex-wrap items-center gap-3 sm:w-auto">
          <label
            for="pickaxe"
            class="text-sm uppercase tracking-wider text-muted-foreground"
          >
            Pickaxe
          </label>
          <input
            id="pickaxe"
            type="range"
            min="0"
            max={data.pickaxes.length - 1}
            bind:value={pickaxeQuality}
            class="w-32 max-w-full accent-amber-500"
          />
          <output class="text-sm font-medium">
            {#if bestPickaxe}
              <ItemLink
                itemId={bestPickaxe.id}
                itemName={bestPickaxe.name}
                quality={bestPickaxe.quality}
                tooltipHtml={bestPickaxe.tooltip_html}
                imageAvailable={data.itemIconPaths[bestPickaxe.id]}
              />
            {:else}
              Quality {pickaxeQuality}
            {/if}
          </output>
        </div>
      </div>

      <MasteryCurve
        series={curveSeries}
        {skillLevel}
        ariaLabel="Mining success chance against skill, one line per ore tier"
        skillLabel="Mining Skill"
        floor={MINING_SUCCESS_FLOOR}
        floorLabel="You Cannot Mine Below Here"
        unavailableLabel="Cannot Mine"
        noGainBands={NO_GAIN_BANDS}
      />

      <p class="text-pretty text-sm text-muted-foreground">
        With {bestPickaxe?.name ?? `a quality-${pickaxeQuality} pickaxe`} at {skillLevel}%,
        you can try {formatNumber(mineableTiers.length)} of {formatNumber(
          data.ores.length,
        )} ores.
        {#if payingTiers.length === 0}
          None of them gives Mining skill.
        {:else}
          {formatNumber(payingTiers.length)}
          of them still {payingTiers.length === 1 ? "gives" : "give"} Mining skill,
          at {gainChance.toFixed(0)}% for each success.
        {/if}
        The dashed lines show what you cannot mine.
      </p>

      <!-- Source: server-scripts/GatherItem.cs:607-616 — successful mines can increase skill below the cap; gain chance is 0.95 − 0.6 × miningLevel², and the amount is Random.Range(1, 4) divided by success chance × 1000. -->
      <p class="text-pretty text-sm text-muted-foreground">
        Mining is a value from 0% to 100% and has no experience bar. When mining
        can increase skill, the chance is {miningSkillGainChancePercent(
          0,
        ).toFixed(0)}% at 0% Mining and {miningSkillGainChancePercent(
          50,
        ).toFixed(0)}% at 50%. At 100%, Mining cannot increase further. Dwarves
        start at
        {DWARF_STARTING_MINING_PERCENT}%. Every other race starts at 0%.
      </p>
    </div>
  </section>

  <section id="ores" class="space-y-4">
    <h2 class="text-xl font-semibold">Ores</h2>
    <ScrollRegion label="Ore properties" class="rounded-lg border">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b bg-muted/50 text-left text-sm">
            <th class="p-3 font-medium">Tier</th>
            <th class="p-3 font-medium">Ore</th>
            <th class="p-3 text-right font-medium">Success</th>
            <th class="p-3 text-right font-medium">Skill Gain</th>
            <th class="p-3 text-right font-medium">XP</th>
            <th class="p-3 text-right font-medium">Respawn</th>
            <th class="p-3 text-right font-medium">Nodes</th>
          </tr>
        </thead>
        <tbody>
          {#each data.ores as ore (ore.id)}
            {@const success = miningSuccessPercent(
              ore.tier,
              pickaxeQuality,
              skillLevel,
              pickaxeBonus,
            )}
            {@const gain = miningSkillGainRange(
              ore.tier,
              pickaxeQuality,
              skillLevel,
              pickaxeBonus,
            )}
            <tr class="border-b last:border-0">
              <td class="p-3 text-muted-foreground">{ROMAN[ore.tier]}</td>
              <td class="p-3">
                <a
                  href="/gather-items/{ore.id}"
                  class="text-blue-600 hover:underline dark:text-blue-400"
                >
                  {ore.name}
                </a>
              </td>
              <td class="p-3 text-right tabular-nums">
                {#if success === 0}
                  <span
                    class="text-muted-foreground"
                    title="Your chance is less than {MINING_SUCCESS_FLOOR *
                      100}%"
                  >
                    cannot mine
                  </span>
                {:else}
                  {success.toFixed(0)}%
                {/if}
              </td>
              <td class="p-3 text-right tabular-nums text-muted-foreground">
                {#if gain}
                  {formatRange(
                    `${gain.min.toFixed(2)}%`,
                    `${gain.max.toFixed(2)}%`,
                  )}
                {:else}
                  —
                {/if}
              </td>
              <td class="p-3 text-right tabular-nums">
                {formatNumber(ore.gathering_exp)}
              </td>
              <!-- Source: server-scripts/GatherItem.cs:OnInteractServer — depleted minerals respawn between half and the full wait. -->
              <td class="p-3 text-right tabular-nums text-muted-foreground">
                {formatGatheringRespawn("Mineral", ore.respawn_time)}
              </td>
              <td class="p-3 text-right tabular-nums">
                {formatNumber(ore.node_count)}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </ScrollRegion>
  </section>

  <section id="where" class="space-y-4">
    <h2 class="text-xl font-semibold">Where to Mine</h2>
    <p class="max-w-2xl text-balance text-sm text-muted-foreground">
      There are {formatNumber(data.totalNodes)} nodes. Each ore is in two to four
      zones.
    </p>
    <div class="space-y-5">
      {#each data.ores as ore (ore.id)}
        <div class="space-y-1.5">
          <div class="flex items-baseline justify-between gap-3">
            <h3 class="text-sm font-medium">
              <span class="text-muted-foreground">{ROMAN[ore.tier]}</span>
              {ore.name}
            </h3>
            <MapLink entityId={ore.id} entityType="resource" compact />
          </div>
          {#each ore.zones as zone (zone.zone_id)}
            <div
              class="grid grid-cols-[minmax(7rem,10rem)_1fr_2.5rem] items-center gap-3 text-sm"
            >
              <a
                href="/zones/{zone.zone_id}"
                class="truncate text-blue-600 hover:underline dark:text-blue-400"
              >
                {zone.zone_name}
              </a>
              <div class="h-1.5 rounded-full bg-muted">
                <div
                  class="h-full rounded-full bg-amber-500/70"
                  style="width:{(zone.node_count / maxZoneNodes) * 100}%"
                ></div>
              </div>
              <span class="text-right tabular-nums text-muted-foreground">
                {formatNumber(zone.node_count)}
              </span>
            </div>
          {/each}
        </div>
      {/each}
    </div>
  </section>

  <section id="gems" class="space-y-4">
    <h2 class="text-xl font-semibold">Bonus Gems</h2>
    <p class="max-w-2xl text-balance text-sm text-muted-foreground">
      Every success makes one more roll for a gem. The chance is between 0.8%
      and 2.5%. Mining skill does not change it.
    </p>
    <details class="group">
      <summary
        class="cursor-pointer text-sm text-blue-600 hover:underline dark:text-blue-400"
      >
        Every Gem Pool
      </summary>
      <div class="mt-4 grid gap-4 sm:grid-cols-2">
        {#each data.ores.filter((ore) => ore.gems.length > 0) as ore (ore.id)}
          <div class="space-y-1.5 rounded-lg border p-3.5">
            <h3 class="text-sm font-medium">
              <span class="text-muted-foreground">{ROMAN[ore.tier]}</span>
              {ore.name}
            </h3>
            {#each ore.gems.filter((gem) => gem.chance !== null) as gem (gem.item_id)}
              <div class="flex items-center justify-between gap-3 text-sm">
                <ItemLink
                  variant="reference"
                  fallback={Package}
                  itemId={gem.item_id}
                  itemName={gem.item_name}
                  quality={gem.quality}
                  tooltipHtml={gem.tooltip_html}
                  imageAvailable={data.itemIconPaths[gem.item_id]}
                />
                <span class="tabular-nums text-muted-foreground">
                  {((gem.chance ?? 0) * 100).toFixed(1)}%
                </span>
              </div>
            {/each}
          </div>
        {/each}
      </div>
    </details>
  </section>

  <section id="uses" class="space-y-4">
    <h2 class="text-xl font-semibold">What Ore Is For</h2>
    <ul class="flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
      {#each data.ores as ore (ore.id)}
        <li>
          <span class="text-muted-foreground">{ore.reward_item_name}</span>
          {#if ore.recipe_count > 0}
            <a
              href="/recipes"
              class="text-blue-600 hover:underline dark:text-blue-400"
            >
              {formatNumber(ore.recipe_count)}
              {ore.recipe_count === 1 ? "recipe" : "recipes"}
            </a>
          {:else}
            <span class="text-muted-foreground">no recipes</span>
          {/if}
        </li>
      {/each}
    </ul>

    {#if data.quests.length > 0}
      <h3 class="pt-2 text-sm font-medium">Quests That Need Ore</h3>
      <ScrollRegion label="Ore quest requirements" class="rounded-lg border">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b bg-muted/50 text-left text-sm">
              <th class="p-3 font-medium">Quest</th>
              <th class="p-3 font-medium">Ore</th>
              <th class="p-3 text-right font-medium">Amount</th>
              <th class="p-3 text-right font-medium">Level</th>
            </tr>
          </thead>
          <tbody>
            {#each data.quests as quest (quest.quest_id + quest.ore_id)}
              <tr class="border-b last:border-0">
                <td class="p-3">
                  <a
                    href="/quests/{quest.quest_id}"
                    class="text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {quest.quest_name}
                  </a>
                </td>
                <td class="p-3 text-muted-foreground">{quest.ore_name}</td>
                <td class="p-3 text-right tabular-nums">
                  {formatNumber(quest.amount)}
                  <span class="text-sm text-muted-foreground">
                    {quest.purpose.toLowerCase()}
                  </span>
                </td>
                <td class="p-3 text-right tabular-nums text-muted-foreground">
                  {formatRecommendedLevel(
                    quest.level_recommended,
                    quest.veteran_level_recommended,
                  )}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ScrollRegion>
    {/if}

    {#if data.vendors.length > 0}
      <p class="text-pretty text-sm text-muted-foreground">
        {#each data.vendors as vendor, index (vendor.npc_id + vendor.ore_name)}
          {index > 0 ? " " : ""}<a
            href="/npcs/{vendor.npc_id}"
            class="text-blue-600 hover:underline dark:text-blue-400"
          >
            {vendor.npc_name}
          </a>
          sells {vendor.ore_name}.
        {/each}
      </p>
    {/if}

    <p class="text-pretty text-sm text-muted-foreground">
      Ore also goes into <a
        href="/professions/alchemy"
        class="text-blue-600 hover:underline dark:text-blue-400"
      >
        Alchemy
      </a>
      recipes and other crafting stations. Ore follows the same experience rules as
      other gathering. See
      <MechanicsLink section="experience#gathering-xp">
        Experience
      </MechanicsLink>
      for the rule.
    </p>
  </section>
</div>
