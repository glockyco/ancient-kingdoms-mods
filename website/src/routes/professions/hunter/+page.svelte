<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import RowMap from "#lib/components/RowMap.svelte";
  import { formatNumber, formatRange } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import Skull from "@lucide/svelte/icons/skull";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import ProfessionCalculator from "#lib/components/professions/ProfessionCalculator.svelte";
  import CalculatorResults from "#lib/components/professions/CalculatorResults.svelte";
  import SkillControl from "#lib/components/professions/SkillControl.svelte";
  import MasteryCurve from "#lib/components/professions/MasteryCurve.svelte";
  import { untrack } from "svelte";
  import Crosshair from "@lucide/svelte/icons/crosshair";

  let { data } = $props();

  // Skill level state (0-100%)
  let skillLevel = $state(0);

  const low = $derived(Math.min(...data.monsters.map((m) => m.level_min)));
  const high = $derived(Math.max(...data.monsters.map((m) => m.level_max)));
  let monsterLevel = $state(untrack(() => low));
  // Source: server-scripts/Monster.cs:3385-3386
  const bonus = (level: number) => level / 200;
  const series = [
    { id: "quality", label: "Quality drop bonus", chanceAt: bonus },
  ];
  // Source: server-scripts/Monster.cs:3286-3294 — Hunting gains stop at 100%.
  function getSkillGainChance(): number {
    if (skillLevel >= 100) return 0;
    const skill = skillLevel / 100;
    return Math.max(0, (0.7 - skill / 2) * 100);
  }

  // Source: server-scripts/Monster.cs:3286-3290 — Random(1-2) / 10000 + level / 100000, below the cap only.
  function getSkillGainAmount(level: number): [number, number] {
    if (skillLevel >= 100) return [0, 0];
    const baseMin = 1 / 10000;
    const baseMax = 2 / 10000;
    const levelBonus = level / 100000;
    return [(baseMin + levelBonus) * 100, (baseMax + levelBonus) * 100];
  }

  // Get skill gain range for a monster with level range
  function getSkillGainRange(
    levelMin: number,
    levelMax: number,
  ): [number, number] {
    const [minAtMinLevel] = getSkillGainAmount(levelMin);
    const [, maxAtMaxLevel] = getSkillGainAmount(levelMax);
    return [minAtMinLevel, maxAtMaxLevel];
  }
</script>

<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description="Find Hunting journal targets by level and zone, compare skill gains, and see how Hunter improves above-Normal item drop chances."
  path="/professions/hunter"
/>

<div class="container mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Professions", href: "/professions" },
      { label: data.profession.name },
    ]}
  />

  <ProfessionHeader
    profession={data.profession}
    icon={Crosshair}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[
      { id: "how-it-works", label: "Discovery" },
      { id: "calculator", label: "Calculator" },
      { id: "targets", label: "Targets" },
    ]}
  >
    Hunt journal creatures to improve your chances of finding items above Normal
    quality. Bosses and elites train <a
      class="reference-link"
      href="/professions/slayer"
    >
      Slayer
    </a> instead.
  </ProfessionHeader>
  <section
    id="how-it-works"
    class="max-w-2xl space-y-3 text-sm leading-relaxed"
  >
    <h2 class="text-xl font-semibold">Discovering hunt targets</h2>
    <!-- Source: server-scripts/Monster.cs:3283-3297 — only isHunt kills record Hunting and can improve the skill. -->
    <p class="text-muted-foreground">
      <!-- Source: server-scripts/Player.cs:UserCode_TargetRpcUpdateHunting__String -->
      The first credited kill adds the creature to your Hunting journal. Further kills
      update its count. The player with the most aggro gets the Hunting skill roll.
    </p>
    <!-- Source: server-scripts/Monster.cs:3313,3381-3386 — non-boss isHunt monsters add half the player's Hunting fraction to above-Normal item drop chances. -->
    <p class="text-muted-foreground">
      <span class="block">
        Against non-boss Hunting-journal creatures, each 10% Hunting adds 5
        percentage points to the drop chance of items above Normal quality.
      </span>
      <span class="block">
        This bonus applies before Realm Strength. Normal-quality drops get no
        bonus.
      </span>
    </p>
    <!-- Source: server-scripts/RegionalEvents.cs:RecordHuntKill,AddHunter — a requested animal killed during A Regional Hunt advances its goal for each player who helped. -->
    <p class="text-muted-foreground">
      Each animal you help kill counts toward
      <a href="/mechanics/regional-events#regions" class="reference-link">
        A Regional Hunt
      </a> when that regional event asks for that animal.
    </p>
  </section>

  <section id="calculator" class="space-y-4">
    <h2 class="text-xl font-semibold">Hunter calculator</h2>
    <ProfessionCalculator
      title="Hunt setup"
      reset={() => {
        skillLevel = 0;
        monsterLevel = low;
      }}
    >
      {#snippet controls()}
        <SkillControl
          label="Hunting skill"
          id="skill-slider"
          bind:value={skillLevel}
        />
        <label class="block text-sm space-y-2">
          <span class="flex justify-between">
            Target level <strong class="tabular-nums text-base">
              {monsterLevel}
            </strong>
          </span>
          <input
            id="level-slider"
            type="range"
            min={low}
            max={high}
            bind:value={monsterLevel}
            class="js-only w-full h-11 accent-amber-600 dark:accent-amber-400"
          />
        </label>
        <!-- Source: server-scripts/Database.cs:CharacterCreate -->
        <p class="text-sm leading-relaxed text-muted-foreground">
          Dark Elves start at 5% Hunting. Other races start at 0%. Higher target
          levels increase the amount gained on a successful roll.
        </p>
      {/snippet}
      <CalculatorResults
        label="Drop bonus"
        value={"+" + Number((bonus(skillLevel) * 100).toFixed(1)) + "%"}
        secondaryLabel="Skill gain per kill"
        secondaryValue={Number(getSkillGainChance().toFixed(1)) + "%"}
      />
      <MasteryCurve
        {series}
        {skillLevel}
        ariaLabel="Added drop chance by Hunting skill"
        skillLabel="Hunting skill"
        yMax={0.5}
        yTicks={[0, 0.125, 0.25, 0.375, 0.5]}
      />
      <p class="mt-4 text-sm leading-relaxed" aria-live="polite">
        {#if skillLevel === 100}Hunting is at the cap.{:else}A successful skill
          roll at level {monsterLevel} adds {formatRange(
            getSkillGainAmount(monsterLevel)[0].toFixed(3) + "%",
            getSkillGainAmount(monsterLevel)[1].toFixed(3) + "%",
          )} Hunting.{/if}
      </p>
    </ProfessionCalculator>
  </section>
  <section id="targets" class="space-y-4">
    <h2 class="text-xl font-semibold">
      Hunt targets ({formatNumber(data.monsters.length)})
    </h2>
    <div class="rounded-lg border">
      <ScrollRegion label="Hunt targets">
        <table class="w-full whitespace-nowrap">
          <thead class="bg-muted/50">
            <tr>
              <th class="text-left p-3 font-medium">Name</th>
              <th class="text-left p-3 font-medium">Zone and level</th>
              <th class="text-right p-3 font-medium">Skill Gain</th>
              <th class="text-left p-3 font-medium">Map</th>
            </tr>
          </thead>
          <tbody>
            {#each data.monsters as monster (monster.id)}
              {@const [minGain, maxGain] = getSkillGainRange(
                monster.level_min,
                monster.level_max,
              )}
              <tr class="border-t hover:bg-muted/30">
                <td class="p-3">
                  <EntityLink
                    href="/monsters/{monster.id}"
                    name={monster.name}
                    domain="monster"
                    entityId={monster.id}
                    imageKind="primary"
                    imageAvailable={data.monsterImagePaths[monster.id]}
                    variant="reference"
                    size={28}
                    fallback={Skull}
                  />
                </td>
                <td class="p-3 text-sm">
                  {#each monster.zones as zone (zone.id)}<div>
                      <a class="reference-link" href="/zones/{zone.id}">
                        {zone.name}
                      </a>
                      · {zone.low ??
                        monster.level_min}{#if zone.high !== zone.low}–{zone.high ??
                          monster.level_max}{/if}
                    </div>{:else}{monster.level_min}–{monster.level_max}{/each}
                </td>
                <td class="p-3 text-right">
                  <span class="font-mono">
                    {#if maxGain > 0}
                      {formatRange(
                        `${minGain.toFixed(3)}%`,
                        `${maxGain.toFixed(3)}%`,
                      )}
                    {:else}
                      —
                    {/if}
                  </span>
                </td>
                <td class="p-3">
                  <RowMap entityType="monster" row={monster} />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </ScrollRegion>
    </div>
  </section>
</div>
