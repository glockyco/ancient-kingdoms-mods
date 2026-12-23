<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Package from "@lucide/svelte/icons/package";
  import { huntingBonus, huntingDropChance } from "#lib/calculation/hunting.ts";
  import RowMap from "#lib/components/RowMap.svelte";
  import {
    formatRange,
    formatPercent,
    getQualityTextColorClass,
  } from "#lib/utils/format.ts";
  import Seo from "#lib/components/Seo.svelte";
  import GuideColumns from "#lib/components/professions/GuideColumns.svelte";
  import ProfessionGuide from "#lib/components/professions/ProfessionGuide.svelte";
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
  let animal = $state("");
  import { afterNavigate, snapshot } from "$app/navigation";
  snapshot({
    id: "hunt",
    capture: () => ({ animal, skillLevel, monsterLevel }),
    restore: (value) => {
      ({ animal, skillLevel, monsterLevel } = value);
    },
  });
  afterNavigate(({ to, type }) => {
    if (type === "popstate") return;
    const target = to?.url.searchParams.get("animal");
    animal = data.monsters.find((m) => m.id === target)?.id ?? "";
  });
  const targets = $derived(
    data.monsters.filter((m) => !animal || animal === m.id),
  );

  const low = $derived(Math.min(...data.monsters.map((m) => m.level_min)));
  const high = $derived(Math.max(...data.monsters.map((m) => m.level_max)));
  let monsterLevel = $state(untrack(() => low));
  // Source: server-scripts/Monster.cs:3385-3386
  const bonus = (level: number) => huntingBonus(level / 100);
  const series = [{ id: "quality", label: "Meat drop bonus", chanceAt: bonus }];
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
  description="Find hunt targets by level and zone and calculate how Hunting affects Uncommon and Magic meat drops."
  path="/professions/hunter"
/>

<ProfessionGuide name={data.profession.name}>
  <ProfessionHeader
    profession={data.profession}
    icon={Crosshair}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[
      { id: "how-it-works", label: "Hunting credit" },
      { id: "calculator", label: "Calculator" },
      { id: "targets", label: "Drops by location" },
    ]}
  >
    Hunting increases the chance of getting Uncommon and Magic cuts of meat.
    Common meat and hides get no bonus. For bosses and elites, see <a
      class="reference-link"
      href="/professions/slayer"
    >
      Slayer
    </a>.
  </ProfessionHeader>
  <section id="how-it-works" class="space-y-4">
    <h2 class="text-xl font-semibold">Hunting credit</h2>
    <GuideColumns>
      <!-- Source: server-scripts/Monster.cs:3283-3297 — only isHunt kills record Hunting and can improve the skill. -->
      <!-- Source: server-scripts/Player.cs:UserCode_TargetRpcUpdateHunting__String -->
      <p>
        Your first credited kill adds the animal to your journal. The player
        with the most aggro can gain Hunting skill. That player’s skill also
        determines the meat drop bonus.
      </p>
      <!-- Source: server-scripts/Monster.cs:3313,3381-3386 — non-boss isHunt monsters add half the player's Hunting fraction to drop chances for items above Common quality. -->
      <p>
        Every 10% Hunting adds 5 percentage points (pp) to each eligible cut’s
        chance. At 20% Hunting, Panther Loin rises from 10% to 20%. Panther Hide
        has two 4% chances per kill. Your chance of getting at least one stays
        at 7.84%.
      </p>
      <!-- Source: server-scripts/RegionalEvents.cs:RecordHuntKill,AddHunter — a requested animal killed during A Regional Hunt advances its goal for each player who helped. -->
      <p>
        During <a
          class="reference-link"
          href="/mechanics/regional-events#regions"
        >
          A Regional Hunt
        </a>, everyone who helps kill the requested animal gets event credit.
      </p>
    </GuideColumns>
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
          Dark Elves start at 5% Hunting. Other races start at 0%. When you gain
          Hunting skill, higher-level animals give a larger increase.
        </p>
      {/snippet}
      <CalculatorResults
        label="Meat drop bonus"
        value={"+" + Number((bonus(skillLevel) * 100).toFixed(1)) + " pp"}
        secondaryLabel="Chance to gain skill per kill"
        secondaryValue={Number(getSkillGainChance().toFixed(1)) + "%"}
      />
      <MasteryCurve
        {series}
        {skillLevel}
        ariaLabel="Bonus to Uncommon and Magic meat drops by Hunting skill"
        skillLabel="Hunting skill"
        yMax={0.5}
        yTicks={[0, 0.125, 0.25, 0.375, 0.5]}
      />
      <p class="mt-4 text-sm leading-relaxed" aria-live="polite">
        {#if skillLevel === 100}Hunting is at the cap.{:else}A level {monsterLevel}
          animal can raise your Hunting by {formatRange(
            getSkillGainAmount(monsterLevel)[0].toFixed(3) + "%",
            getSkillGainAmount(monsterLevel)[1].toFixed(3) + "%",
          )}.{/if}
      </p>
      <a class="reference-link mt-2 inline-block text-sm" href="#targets">
        Compare drops at {skillLevel}% Hunting
      </a>
    </ProfessionCalculator>
  </section>
  <section id="targets" class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-xl font-semibold">Drops by location</h2>
      <div class="js-only flex flex-wrap items-center gap-3 text-sm">
        <select
          aria-label="Hunt target"
          class="h-11 rounded-md border bg-background px-3 text-base"
          bind:value={animal}
        >
          <option value="">All animals</option>
          {#each data.monsters as m (m.id)}
            <option value={m.id}>{m.name}</option>
          {/each}
        </select>
        <a href="#calculator" class="reference-link">Change skill</a>
      </div>
    </div>
    <!-- Source: server-scripts/Monster.cs:3381-3386 -->
    <p class="text-sm leading-relaxed text-muted-foreground">
      Odds per kill at <strong class="text-foreground">
        {skillLevel}% Hunting
      </strong>.
      {#if skillLevel > 0}Arrows show the change from 0% Hunting.{/if}
      Animals of the same level can have different drops. Each map link marks one
      with the listed odds.
    </p>
    <div class="grid gap-4 md:grid-cols-2">
      {#each targets as monster (monster.id)}
        {#each monster.grounds as ground (ground.method + ground.id)}
          {@const [minGain, maxGain] = getSkillGainRange(
            ground.low,
            ground.high,
          )}
          <article
            class="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-muted/20"
          >
            <header
              class="flex items-center justify-between gap-2 border-b bg-muted/30 p-4"
            >
              <div class="min-w-0 space-y-1">
                <h3 class="flex flex-wrap items-center gap-x-2 font-semibold">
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
                  <span class="text-sm font-normal text-muted-foreground">
                    Lv. {ground.low}{#if ground.low !== ground.high}–{ground.high}{/if}
                  </span>
                </h3>
                <a class="reference-link text-sm" href="/zones/{ground.id}">
                  {ground.name}
                </a>
              </div>
              {#if ground.placement}
                <RowMap
                  entityType="monster"
                  row={{ id: ground.placement, hasMap: true }}
                  name="{monster.name} in {ground.name}, level {ground.low}{ground.high !==
                  ground.low
                    ? '–' + ground.high
                    : ''}"
                />
              {/if}
            </header>
            <dl class="grid grow divide-y px-4 text-sm">
              {#each ground.items as item (item.id)}
                {@const chance = item.boosted
                  ? huntingDropChance(item.base, item.quality, skillLevel / 100)
                  : item.base}
                <div class="flex items-center justify-between gap-2 py-2">
                  <dt class="min-w-0">
                    <ItemLink
                      variant="reference"
                      fallback={Package}
                      itemId={item.id}
                      itemName={item.name}
                      imageAvailable={item.icon}
                      tooltipHtml={item.tooltip}
                      quality={item.quality}
                      colorClass={getQualityTextColorClass(item.quality)}
                    />
                  </dt>
                  <dd
                    class="flex shrink-0 flex-wrap items-center justify-end gap-x-2 tabular-nums"
                  >
                    {#if chance > item.base}
                      <span class="text-muted-foreground">
                        <span class="sr-only">Base chance </span>{formatPercent(
                          item.base,
                          { decimals: 2 },
                        )} →
                      </span>
                    {/if}
                    <strong class="font-semibold">
                      {formatPercent(chance, { decimals: 2 })}
                    </strong>
                  </dd>
                </div>
              {/each}
            </dl>
            {#if maxGain > 0}
              <footer
                class="flex flex-wrap justify-between gap-x-2 border-t px-4 py-3 text-sm text-muted-foreground"
              >
                <span>Possible skill gain</span>
                <span class="tabular-nums">
                  {formatRange(
                    minGain.toFixed(3) + "%",
                    maxGain.toFixed(3) + "%",
                  )}
                </span>
              </footer>
            {/if}
          </article>
        {/each}
      {/each}
    </div>
  </section>
</ProfessionGuide>
