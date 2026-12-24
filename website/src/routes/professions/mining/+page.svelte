<script lang="ts">
  import ProfessionTable from "#lib/components/professions/ProfessionTable.svelte";
  import CharacterLink from "#lib/components/CharacterLink.svelte";
  import GatheringSetup from "#lib/components/professions/GatheringSetup.svelte";
  import GatheringStep from "#lib/components/professions/GatheringStep.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import { formatRecommendedLevel } from "#lib/utils/quests.ts";
  import Seo from "#lib/components/Seo.svelte";
  import GuideColumns from "#lib/components/professions/GuideColumns.svelte";
  import ProfessionGuide from "#lib/components/professions/ProfessionGuide.svelte";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import ProfessionCalculator from "#lib/components/professions/ProfessionCalculator.svelte";
  import SkillControl from "#lib/components/professions/SkillControl.svelte";
  import CalculatorResults from "#lib/components/professions/CalculatorResults.svelte";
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
    formatPercent,
  } from "#lib/utils/format.ts";
  import {
    DWARF_STARTING_MINING_PERCENT,
    MINING_SUCCESS_FLOOR,
    minimumMiningSkill,
    isMineable,
    isMiningEffortless,
    miningSkillGainChancePercent,
    miningSkillGainRange,
    miningSuccessPercent,
    rawMiningSuccessChance,
  } from "#lib/utils/mining.ts";

  let { data } = $props();

  let skillLevel = $state(0);
  let pickaxeIndex = $state(0);

  const ROMAN = ["I", "II", "III", "IV", "V"];

  const sections = [
    { id: "how-it-works", label: "How to mine" },
    { id: "pickaxes", label: "Pickaxes" },
    { id: "calculator", label: "Calculator" },
    { id: "ores", label: "Ores" },
    { id: "where", label: "Where to mine" },
    { id: "gems", label: "Bonus gems" },
    { id: "uses", label: "Ore uses" },
  ];

  const selectedPickaxe = $derived(data.pickaxes[pickaxeIndex]);
  const pickaxeQuality = $derived(selectedPickaxe?.quality ?? 0);
  const pickaxeBonus = $derived(selectedPickaxe?.mining_success_bonus ?? 0);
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
        skillPercent >= 100 ||
        skillPercent >= 100 ||
        isMiningEffortless(ore.tier, skillPercent),
    })),
  );

  const maxZoneNodes = $derived(
    Math.max(...data.ores.flatMap((o) => o.zones.map((z) => z.node_count))),
  );
</script>

{#snippet oreItem(id: string, name: string)}
  {@const item = data.items[id]}
  <ItemLink
    variant="reference"
    fallback={Package}
    itemId={id}
    itemName={name}
    tooltipHtml={item.tooltipHtml}
    quality={item.quality}
    imageAvailable={item.imagePath}
  />
{/snippet}

<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description={`Mining raises your success chance on higher-tier ore. ${formatNumber(data.ores.length)} ores across ${formatNumber(data.totalNodes)} nodes, with success odds, respawn timers, bonus gems, and what each ore is used for.`}
  path="/professions/mining"
/>

<ProfessionGuide name={data.profession.name}>
  <ProfessionHeader
    profession={data.profession}
    icon={Pickaxe}
    iconClass="text-amber-500"
    iconBackgroundClass="bg-amber-500/10"
    {sections}
  >
    Mine ore for crafting. Each successful attempt also gives you a chance to
    find a <a class="reference-link" href="#gems">gem</a>.
  </ProfessionHeader>

  <section id="how-it-works" class="space-y-4">
    <h2 class="text-xl font-semibold">How to mine</h2>
    <GuideColumns ordered>
      <!-- Source: server-scripts/Player.cs:TryGetSelectedPickaxe — the gather needs a
           Pickaxe-category weapon that is not broken. -->
      <GatheringStep title="Carry a pickaxe">
        <p>
          Use a working <a href="#pickaxes" class="reference-link">pickaxe</a>.
          Higher quality improves your odds until you reach 100%.
        </p>
        <!-- Source: server-scripts/Player.cs:12495-12500; server-scripts/PlayerInventory.cs:804-818 — invalid selection falls back to the highest-quality working inventory pickaxe. -->
        <p>
          If no usable pickaxe is selected, the game selects the best one in
          your inventory.
        </p>
      </GatheringStep>
      <!-- Source: server-scripts/GatherItem.cs:OnInteractServer — below 0.2 the node
           refuses the attempt outright.
           Source: server-scripts/PlayerInventory.cs:DecreaseDurabilityPickaxe — one
           durability is spent before the success roll, so a failure still costs it. -->
      <GatheringStep title="Click a node">
        <p>
          If your chance is less than {MINING_SUCCESS_FLOOR * 100}%, you cannot
          mine the node. Each attempt costs 1 durability, even if it fails.
        </p>
      </GatheringStep>
      <GatheringStep title="Collect the ore">
        <!-- Source: server-scripts/GatherItem.cs:408-430,469-480,572-579 — success depletes the node and can give ore and a separate random drop. -->
        <p>
          You can try again if you fail. Only a successful attempt depletes the
          node.
        </p>
      </GatheringStep>
    </GuideColumns>
    <!-- Source: server-scripts/RegionalEvents.cs:RecordGather — ore mined in the region during Fires of the Forge advances its goal. -->
    <p class="text-sm text-muted-foreground">
      Each ore you mine also counts toward
      <a href="/mechanics/regional-events#regions" class="reference-link">
        Fires of the Forge
      </a> while that regional event runs in your region.
    </p>
  </section>

  <details id="pickaxes" class="space-y-4 border-t pt-3">
    <summary class="cursor-pointer py-2 text-xl font-semibold">
      Pickaxes ({formatNumber(data.pickaxes.length)})
    </summary>
    <p class="max-w-2xl text-balance text-sm text-muted-foreground">
      You need 40% Mining to use a Rusty Pickaxe on a Tier V node.
      <!-- Source: server-scripts/Utils.cs:GetSuccessProbMining — tier V is 0.05 per
         pickaxe quality plus 0.5 per skill plus the pickaxe's success bonus, so a
         Draconium pickaxe alone gives 30% and full Mining adds the other 50 points. -->
      {#if topPickaxe}
        With a Draconium Pickaxe, your chance on the same node rises from {miningSuccessPercent(
          4,
          topPickaxe.quality,
          0,
          topPickaxe.mining_success_bonus,
        ).toFixed(0)}% at 0% skill to {miningSuccessPercent(
          4,
          topPickaxe.quality,
          100,
          topPickaxe.mining_success_bonus,
        ).toFixed(0)}% at full skill.
      {/if}
    </p>
    <ProfessionTable label="Pickaxe sources" class="rounded-lg border">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b bg-muted/50 text-left text-sm">
            <th class="whitespace-nowrap p-3 font-medium">Pickaxe</th>
            <th class="whitespace-nowrap p-3 text-right font-medium">
              Tier V at 100 Mining
            </th>
            <th class="min-w-52 p-3 font-medium">Sources</th>
          </tr>
        </thead>
        <tbody>
          {#each data.pickaxes as pickaxe (pickaxe.id)}
            <tr class="border-b align-top [&>td]:leading-7 last:border-0">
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
              <td
                data-label="Tier V at 100%"
                class="p-3 text-right tabular-nums"
              >
                {miningSuccessPercent(
                  4,
                  pickaxe.quality,
                  100,
                  pickaxe.mining_success_bonus,
                ).toFixed(0)}%
              </td>
              <td data-label="Sources" class="p-3">
                <ItemSourceLinks
                  groups={pickaxe.source_groups}
                  portraits={data.toolPortraits}
                  itemId={pickaxe.id}
                  limit={2}
                />
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </ProfessionTable>
  </details>

  <section id="calculator" class="space-y-4">
    <h2 class="text-xl font-semibold">Calculator</h2>
    <p class="max-w-2xl text-balance text-sm text-muted-foreground">
      On Tier V ore, moving up one pickaxe quality or gaining 10% Mining raises
      your chance of success by 5 percentage points.
      {#each bonusPickaxes as pickaxe (pickaxe.id)}
        On any ore, the {pickaxe.name} adds {(
          pickaxe.mining_success_bonus * 100
        ).toFixed(0)} percentage points.
      {/each}
      Tiers I, II and III stop granting skill above 25%, 50% and 75% Mining respectively.
      You still get ore and <MechanicsLink section="experience#gathering-xp">
        experience
      </MechanicsLink>.
    </p>

    <ProfessionCalculator
      title="Mining setup"
      reset={() => {
        skillLevel = 0;
        pickaxeIndex = 0;
      }}
    >
      {#snippet controls()}
        <SkillControl id="skill" label="Mining skill" bind:value={skillLevel} />
        <label class="js-only block space-y-2 text-sm">
          Pickaxe
          <select
            id="pickaxe"
            class="block h-11 w-full rounded-md border bg-background px-3 text-base"
            bind:value={pickaxeIndex}
          >
            {#each data.pickaxes as tool, i (tool.id)}<option value={i}>
                {tool.name}
              </option>{/each}
          </select>
        </label>
        <noscript><p>{selectedPickaxe?.name}</p></noscript>
        <p class="text-sm leading-relaxed text-muted-foreground">
          You need at least {formatPercent(MINING_SUCCESS_FLOOR, {
            decimals: 0,
          })} success to mine an ore. {#if pickaxeBonus > 0}This pickaxe adds {formatPercent(
              pickaxeBonus,
              { decimals: 1 },
            )} success on every tier in addition to its quality bonus.{/if}
        </p>
        <!-- Source: server-scripts/GatherItem.cs:607-616 — successful mines can increase skill below the cap; gain chance is 0.95 − 0.6 × miningLevel², and the amount is Random.Range(1, 4) divided by success chance × 1000. -->
        <p class="text-pretty text-sm text-muted-foreground">
          Dwarves start at
          {DWARF_STARTING_MINING_PERCENT}%. Every other race starts at 0%.
        </p>
        <GatheringSetup
          profession="mining"
          bind:skill={skillLevel}
          tool={selectedPickaxe?.id}
          apply={({ tool }) => {
            const index = data.pickaxes.findIndex((p) => p.id === tool);
            if (index < 0) return false;
            pickaxeIndex = index;
            return true;
          }}
        />
      {/snippet}
      <CalculatorResults
        label="Mineable ores"
        value={mineableTiers.length + " / " + data.ores.length}
        secondaryLabel="Still grant skill"
        secondaryValue={formatNumber(payingTiers.length)}
      />
      <MasteryCurve
        series={curveSeries}
        {skillLevel}
        ariaLabel="Mining success chance against skill, one line per ore tier"
        skillLabel="Mining Skill"
        floor={MINING_SUCCESS_FLOOR}
        unavailableLabel="Cannot Mine"
      />

      <p class="mt-3 text-sm leading-relaxed">
        {#if payingTiers.length}Each successful attempt on eligible ore has a {Number(
            gainChance.toFixed(2),
          )}% chance to increase Mining.{:else}None of these ores can increase
          your skill.{/if} Dashed lines show ores below the mining minimum.
      </p>
    </ProfessionCalculator>
  </section>

  <section id="ores" class="space-y-4">
    <h2 class="text-xl font-semibold">Ores</h2>
    <ProfessionTable label="Ore properties" class="rounded-lg border">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b bg-muted/50 text-left text-sm">
            <th class="p-3 font-medium">Tier</th>
            <th class="p-3 font-medium">Ore</th>
            <th class="p-3 text-right font-medium">Success</th>
            <th class="p-3 text-right font-medium">Skill gain</th>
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
              <td data-label="Tier" class="p-3 text-muted-foreground">
                {ROMAN[ore.tier]}
              </td>
              <td class="p-3">
                <a href="/gather-items/{ore.id}" class="reference-link">
                  {ore.name}
                </a>
              </td>
              <td data-label="Success" class="p-3 text-right tabular-nums">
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
              <td
                data-label="Skill gain"
                class="p-3 text-right tabular-nums text-muted-foreground"
              >
                {#if gain}
                  {formatRange(
                    `${gain.min.toFixed(2)}%`,
                    `${gain.max.toFixed(2)}%`,
                  )}
                {:else}
                  —
                {/if}
              </td>
              <td data-label="XP" class="p-3 text-right tabular-nums">
                {formatNumber(ore.gathering_exp)}
              </td>
              <!-- Source: server-scripts/GatherItem.cs:OnInteractServer — depleted minerals respawn between half and the full wait. -->
              <td
                data-label="Respawn"
                class="p-3 text-right tabular-nums text-muted-foreground"
              >
                {formatGatheringRespawn("Mineral", ore.respawn_time)}
              </td>
              <td data-label="Nodes" class="p-3 text-right tabular-nums">
                {formatNumber(ore.node_count)}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </ProfessionTable>
  </section>

  <details id="where" class="space-y-4 border-t pt-3">
    <summary class="cursor-pointer py-2 text-xl font-semibold">
      Where to mine
    </summary>
    <p class="max-w-2xl text-balance text-sm text-muted-foreground">
      Compare {formatNumber(data.totalNodes)} mining nodes by zone. Select a map link
      to find the ore.
    </p>
    <div class="space-y-5">
      {#each data.ores as ore (ore.id)}
        <div class="space-y-1.5">
          <div class="flex items-baseline justify-between gap-3">
            <h3 class="text-sm font-medium">
              <span class="text-muted-foreground">{ROMAN[ore.tier]}</span>
              {ore.name}
            </h3>
            <MapLink
              entityId={ore.id}
              entityType="resource"
              name={ore.name}
              compact
            />
          </div>
          {#each ore.zones as zone (zone.zone_id)}
            <div
              class="grid grid-cols-[minmax(7rem,10rem)_1fr_2.5rem] items-center gap-3 text-sm"
            >
              <a href="/zones/{zone.zone_id}" class="truncate reference-link">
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
  </details>

  <section id="gems" class="space-y-4">
    <h2 class="text-xl font-semibold">Bonus gems</h2>
    <p class="text-sm text-muted-foreground">
      Only successful attempts can yield a gem. A better pickaxe helps you get
      ore more often. Once you get the ore, the gem chance stays the same.
    </p>
    <p class="text-sm font-medium">
      {selectedPickaxe?.name} · {skillLevel}% Mining
      <a class="reference-link ml-2" href="#calculator">Change setup</a>
    </p>
    <div class="grid gap-4 md:grid-cols-2">
      {#each data.ores.filter((ore) => ore.gems.length > 0) as ore (ore.id)}
        {@const success = miningSuccessPercent(
          ore.tier,
          pickaxeQuality,
          skillLevel,
          pickaxeBonus,
        )}
        {@const minimum = minimumMiningSkill(
          ore.tier,
          pickaxeQuality,
          pickaxeBonus,
        )}
        <div class="rounded-xl border bg-card p-4 text-sm">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="font-semibold text-base">{ore.name}</h3>
              <p class="text-muted-foreground">
                {success
                  ? formatPercent(success / 100, { decimals: 2 }) + " success"
                  : minimum === null
                    ? "Requires another pickaxe"
                    : "Needs " + minimum + "% Mining"}
              </p>
            </div>
            <MapLink
              entityId={ore.id}
              entityType="resource"
              name={ore.name}
              compact
            />
          </div>
          <div
            class="mt-4 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-3 border-t pt-3 text-right tabular-nums"
          >
            <span class="text-left text-muted-foreground">Gem</span>
            <span class="text-muted-foreground">Per try</span>
            <span class="text-muted-foreground">On success</span>
            {#each ore.gems as gem (gem.item_id)}
              <div class="text-left">
                <ItemLink
                  variant="reference"
                  fallback={Package}
                  itemId={gem.item_id}
                  itemName={gem.item_name}
                  quality={gem.quality}
                  tooltipHtml={gem.tooltip_html}
                  imageAvailable={data.itemIconPaths[gem.item_id]}
                />
              </div>
              <strong>
                {!success
                  ? "—"
                  : gem.chance === null
                    ? "Unknown"
                    : formatPercent((gem.chance * success) / 100, {
                        decimals: 2,
                        preserveNonzero: true,
                      })}
              </strong>
              <span class="text-muted-foreground">
                {gem.chance === null
                  ? "Unknown"
                  : formatPercent(gem.chance, {
                      decimals: 2,
                      preserveNonzero: true,
                    })}
              </span>
            {/each}
          </div>
        </div>
      {/each}
    </div>
    <details>
      <summary class="cursor-pointer reference-link text-sm">
        Minimum Mining by pickaxe
      </summary>
      <ScrollRegion label="Minimum Mining by pickaxe">
        <table class="mt-3 w-full text-sm tabular-nums text-right">
          <thead>
            <tr>
              <th class="text-left">
                Pickaxe
              </th>{#each data.ores as ore (ore.id)}<th class="p-2">
                  {ore.name}
                </th>{/each}
            </tr>
          </thead>
          <tbody class="divide-y">
            {#each data.pickaxes as tool (tool.id)}
              <tr>
                <th class="text-left font-medium py-3">
                  {tool.name}
                </th>{#each data.ores as ore (ore.id)}
                  {@const threshold = minimumMiningSkill(
                    ore.tier,
                    tool.quality,
                    tool.mining_success_bonus,
                  )}
                  <td class="p-2">
                    {threshold === null ? "—" : threshold + "%"}
                  </td>{/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </ScrollRegion>
    </details>
  </section>
  <details id="uses" class="space-y-4 border-t pt-3">
    <summary class="cursor-pointer py-2 text-xl font-semibold">
      Ore uses
    </summary>
    <ul class="flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
      {#each data.ores as ore (ore.id)}
        <li class="flex items-center gap-2">
          {#if ore.reward_item_id && ore.reward_item_name}
            {@render oreItem(ore.reward_item_id, ore.reward_item_name)}
            <span class="text-muted-foreground">
              {formatNumber(ore.recipe_count)}
              {ore.recipe_count === 1 ? "recipe" : "recipes"}
            </span>
          {/if}
        </li>
      {/each}
    </ul>

    {#if data.quests.length > 0}
      <h3 class="pt-2 text-sm font-medium">Quest requirements</h3>
      <ProfessionTable label="Ore quest requirements" class="rounded-lg border">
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
                  <a href="/quests/{quest.quest_id}" class="reference-link">
                    {quest.quest_name}
                  </a>{#if quest.classes}<div class="text-muted-foreground">
                      {quest.classes}
                    </div>{/if}
                </td>
                <td data-label="Ore" class="p-3 text-muted-foreground">
                  {@render oreItem(quest.ore_id, quest.ore_name)}
                </td>
                <td data-label="Amount" class="p-3 text-right tabular-nums">
                  {quest.purpose}
                  {formatNumber(quest.amount)}
                </td>
                <td
                  data-label="Level"
                  class="p-3 text-right tabular-nums text-muted-foreground"
                >
                  {formatRecommendedLevel(
                    quest.level_recommended,
                    quest.veteran_level_recommended,
                  )}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ProfessionTable>
    {/if}

    {#if data.vendors.length}
      <h3 class="text-sm font-medium">Ore vendors</h3>
      <ul class="divide-y text-sm">
        {#each data.vendors as vendor (vendor.npc_id + vendor.ore_id)}
          <li class="flex flex-wrap items-center justify-between gap-2 py-2">
            <CharacterLink
              domain="npc"
              id={vendor.npc_id}
              name={vendor.npc_name}
              portraits={data.portraits}
            />{@render oreItem(vendor.ore_id, vendor.ore_name)}
          </li>
        {/each}
      </ul>{/if}
  </details>
</ProfessionGuide>
