<script lang="ts">
  import { rageCostLabel } from "#lib/skills/skill-scaling.ts";
  import { skillTitle } from "#lib/seo/title.ts";
  import GameBugNote from "#lib/components/GameBugNote.svelte";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import { resolve } from "$app/paths";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import PageFrame from "#lib/components/page/PageFrame.svelte";
  import PageHeader from "#lib/components/page/PageHeader.svelte";
  import PageSection from "#lib/components/page/PageSection.svelte";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import { seasonHref, seasonInSentence } from "#lib/data/seasonal-events.ts";
  import { virtueHref } from "#lib/virtues/display.ts";
  import PageSections from "#lib/components/PageSections.svelte";
  import type { PageData } from "./$types";
  import {
    formatMasteryNeeded,
    formatLinear,
    hasLinearValue,
    convertTooltip,
  } from "#lib/skills/skill-format.ts";
  import {
    formatNumber,
    formatPercent,
    formatRange,
  } from "#lib/utils/format.ts";
  import { spellInterval } from "#lib/calculation/combat.ts";
  import { skillEffectRows, type EffectRow } from "#lib/skills/effect-rows.ts";
  import { skillFacts } from "#lib/skills/skill-facts.ts";
  import { mechanicsSections } from "#lib/skills/mechanics-sections.ts";
  import MechanicsCard from "#lib/components/skill-mechanics/MechanicsCard.svelte";
  import {
    scalingColumns as getScalingColumns,
    computeScalingValue,
    showLevelScaling as getShowLevelScaling,
  } from "#lib/skills/skill-scaling.ts";
  import * as Tabs from "#lib/components/ui/tabs/index.ts";
  import ImageIcon from "@lucide/svelte/icons/image";
  import Package from "@lucide/svelte/icons/package";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import DungeonRestrictionBadge from "#lib/components/DungeonRestrictionBadge.svelte";
  import SkillEffect from "#lib/components/SkillEffect.svelte";
  import * as fmt from "#lib/calculation/format.ts";
  import MonsterTypeIcon from "#lib/components/MonsterTypeIcon.svelte";
  import Skull from "@lucide/svelte/icons/skull";
  import User from "@lucide/svelte/icons/user";
  import { petHref } from "#lib/utils/pets.ts";
  import {
    formatEquipmentCategory,
    formatSkillType,
  } from "#lib/utils/format.ts";
  import { formatClassName } from "#lib/utils/classes.ts";
  import Seo from "#lib/components/Seo.svelte";
  import { TRAP_TYPE_LABELS } from "#lib/constants/traps.ts";

  let { data }: { data: PageData } = $props();

  /** How each kind of item grants this skill, in player terms. */
  const GRANT_LABELS: Record<string, string> = {
    food_buff: "Food",
    potion_buff: "Potion",
    relic_buff: "Relic",
    scroll: "Scroll",
    weapon_proc: "Weapon Effect",
  };
  /** When a weapon effect rolls its chance. */
  const WEAPON_PROC_TRIGGERS = {
    hit: "on hit",
    spell: "after damaging spells",
    heal: "after direct heals",
  } as const;
  /** What a granting item is and when it applies the skill, such as "Weapon effect, 15% chance after direct heals". */
  function grantDetail(item: PageData["grantedByItems"][number]): string {
    const kind = GRANT_LABELS[item.type];
    if (!kind) throw new Error(`Unknown way to grant a skill: ${item.type}`);
    if (item.probability === undefined || item.probability >= 1) return kind;
    const chance = `${formatPercent(item.probability, { decimals: 1 })} chance`;
    return `${kind}, ${chance}${item.trigger ? ` ${WEAPON_PROC_TRIGGERS[item.trigger]}` : ""}`;
  }

  const skill = $derived(data.skill);

  const skillIconSrc = $derived(
    data.visualAsset ? generatedImageAsset(data.visualAsset.public_path) : null,
  );

  const facts = $derived(
    skillFacts(
      skill,
      data.usedByPets,
      data.mechanicsSpec,
      data.grantedByItems,
      data.usedByMonsters.length > 0,
      data.usedByNpcs.length > 0,
    ),
  );

  const {
    losesVeteranPoints,
    hasScrollMasteryScaling,
    hasScrollDispelScaling,
    scrollOnly,
    hasBuffEffects,
    hasAnyBonuses,
    hasDamage,
    meaningfulWeapon,
    hasRequirements,
    shortensCast,
    timingModels,
    hasteCooldownCasters,
  } = $derived(facts);
  const scalingColumns = $derived(getScalingColumns(skill, scrollOnly));
  // A season or a virtue grants the buff: there are no ranks to learn or costs to pay.
  const granted = $derived(Boolean(data.season || data.virtue));
  const showLevelScaling = $derived(
    !granted &&
      getShowLevelScaling(skill, scalingColumns, hasScrollMasteryScaling),
  );
  // Source: server-scripts/Skills.cs:TryAddOrRefreshBuff — grouped Wards compare the damage they can still absorb.
  const isGroupedWard = $derived((skill.ward_bonus?.base_value ?? 0) > 0);
  // Source: server-scripts/BardSongSkill.cs:TryApplyAuraBuff — other grouped Bard songs compare their strength.
  const isGroupedSong = $derived(skill.is_bard_song && !isGroupedWard);
  // Source: server-scripts/AreaBuffSkill.cs:Apply — a pet-cast area buff skips a target that already has a different buff of its category. Bard songs are not AreaBuffSkill.
  const groupHasMercenaryAreaBuff = $derived(
    !isGroupedSong &&
      ((skill.skill_type === "area_buff" &&
        data.usedByPets.some((pet) => pet.is_mercenary)) ||
        data.categorySkills.some((other) => other.mercenaryAreaBuff)),
  );

  const mechanicsSectionIds = $derived(
    mechanicsSections({
      skill,
      spec: data.mechanicsSpec,
      facts,
      attackPowerExample: data.attackPowerExample,
    }),
  );

  const showCostTiming = $derived(
    !granted &&
      Boolean(
        scrollOnly ||
        skill.is_bard_song ||
        skill.mana_cost ||
        skill.energy_cost ||
        skill.cooldown ||
        skill.cast_time ||
        skill.cast_range,
      ),
  );

  const showRequirements = $derived(!granted && hasRequirements);

  const effects = $derived(skillEffectRows(skill, facts));
  const buffRows = $derived(hasAnyBonuses ? effects.buff : []);
  const showsDamage = $derived(
    hasDamage &&
      (effects.damage.length > 0 ||
        skill.is_assassination_skill ||
        skill.is_manaburn_skill),
  );
  const showsHealing = $derived(
    !skill.is_resurrect_skill &&
      (skill.is_balance_health ||
        ((hasLinearValue(skill.heals_health) ||
          hasLinearValue(skill.heals_mana)) &&
          effects.healing.length > 0)),
  );
  const isSummon = $derived(
    skill.skill_type === "summon" || skill.skill_type === "summon_monsters",
  );
  const hasBuffNotes = $derived(
    skill.is_invisibility ||
      skill.is_mana_shield ||
      skill.is_blindness ||
      skill.is_enrage ||
      (skill.is_permanent &&
        !skill.is_necromancer_reaper_form &&
        !skill.paladin_aura_kind),
  );
  // A skill that only replaces the others of its group, such as a race
  // illusion, still shows the buff part that says so.
  const showsBuff = $derived(
    !data.season &&
      (data.categorySkills.length > 0 ||
        buffRows.length > 0 ||
        (hasBuffEffects && hasBuffNotes)),
  );
  const showEffects = $derived(
    showsDamage ||
      showsHealing ||
      effects.crowdControl.length > 0 ||
      isSummon ||
      showsBuff,
  );

  // Jump list entries, in document order. Each predicate mirrors the {#if}
  // guarding the matching PageSection, so the list never points at a section
  // this skill does not render.
  const sections = $derived(
    [
      { id: "granted-to", label: "Granted To", show: Boolean(data.season) },
      { id: "granted-by", label: "Granted By", show: Boolean(data.virtue) },
      { id: "details", label: "Details", show: true },
      { id: "effects", label: "Effects", show: showEffects },
      { id: "level-scaling", label: "Rank Scaling", show: showLevelScaling },
      {
        id: "mechanics",
        label: "Mechanics",
        show: mechanicsSectionIds.length > 0,
      },
      {
        id: "granted-by-items",
        label: "Granted by Items",
        show: data.grantedByItems.length > 0,
      },
      {
        id: "applied-by-traps",
        label: "Applied by Traps",
        show: data.appliedByTraps.length > 0,
      },
      {
        id: "used-by-pets",
        label: "Used by Pets",
        show: data.usedByPets.length > 0,
      },
      {
        id: "used-by-monsters",
        label: "Used by Monsters",
        show: data.usedByMonsters.length > 0,
      },
      {
        id: "used-by-npcs",
        label: "Used by NPCs",
        show: data.usedByNpcs.length > 0,
      },
    ].filter((section) => section.show),
  );
</script>

<Seo
  title={skillTitle(skill.name, data.nameContext)}
  description={data.description}
  path={`/skills/${skill.id}`}
/>

{#snippet rowItems(list: EffectRow[])}
  {#each list as { label, value } (label)}
    <div>
      <dt class="text-muted-foreground">{label}</dt>
      <dd class="font-medium">{value}</dd>
    </div>
  {/each}
{/snippet}

{#snippet rows(list: EffectRow[])}
  {#if list.length > 0}
    <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
      {@render rowItems(list)}
    </dl>
  {/if}
{/snippet}

{#snippet monsters()}
  <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
    {#each data.usedByMonsters as monster (monster.id)}
      <div class="flex items-center gap-2">
        <MonsterTypeIcon
          isBoss={Boolean(monster.is_boss)}
          isFabled={Boolean(monster.is_fabled)}
          isElite={Boolean(monster.is_elite)}
        />
        <EntityLink
          href="/monsters/{monster.id}"
          name={monster.name}
          domain="monster"
          entityId={monster.id}
          imageKind="primary"
          imageAvailable={data.monsterImagePaths[monster.id]}
          variant="reference"
          fallback={Skull}
          size={28}
        />
        <span class="text-muted-foreground text-sm">
          Lv {monster.level_min === monster.level_max
            ? monster.level_min
            : formatRange(monster.level_min, monster.level_max)}
        </span>
      </div>
    {/each}
  </div>
{/snippet}

{#snippet npcs()}
  <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
    {#each data.usedByNpcs as npc (npc.id)}
      <div class="flex items-center gap-2">
        <EntityLink
          href="/npcs/{npc.id}"
          name={npc.name}
          domain="npc"
          entityId={npc.id}
          imageKind="primary"
          imageAvailable={data.npcImagePaths[npc.id]}
          variant="reference"
          fallback={User}
          size={28}
        />
      </div>
    {/each}
  </div>
{/snippet}

<PageFrame
  breadcrumb={[
    { label: "Home", href: "/" },
    { label: "Skills", href: "/skills" },
    { label: skill.name },
  ]}
>
  <PageHeader title={skill.name} context={data.nameContext}>
    {#snippet picture()}
      {#if data.visualAsset}
        <span id="appearance" class="rounded-lg border bg-muted/30 p-1">
          <EntityIcon
            src={skillIconSrc}
            alt=""
            width={48}
            height={48}
            size={48}
            fallback={ImageIcon}
            class="object-contain [image-rendering:pixelated]"
          />
        </span>
      {/if}
    {/snippet}
    {#snippet badges()}
      {#if skill.is_spell}
        <span
          class="inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200"
        >
          Spell
        </span>
      {/if}
      {#if skill.is_veteran}
        <span
          class="inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
        >
          Veteran
        </span>
      {/if}
      {#if skill.is_pet_skill}
        <span
          class="inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200"
        >
          Targets Pets
        </span>
      {/if}
      <!-- Source: server-scripts/AreaBuffSkill.cs:Apply, server-scripts/AreaHealSkill.cs:Apply, server-scripts/TargetHealSkill.cs:Apply — mercenary targeting branches require a player caster. -->
      {#if skill.is_mercenary_skill && !data.usedByPets.some((pet) => pet.is_mercenary)}
        <span
          class="inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
        >
          Targets Mercenaries
        </span>
      {/if}
      {#if skill.followup_default_attack}
        <span
          class="inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200"
        >
          Weapon Strike
        </span>
      {/if}
      {#if skill.is_decrease_resists_skill}
        <span
          class="inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
        >
          Bypasses Debuff Immunity
        </span>
      {/if}
      {#if skill.is_teleport}
        <span
          class="inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
        >
          Teleport
        </span>
      {/if}

      <DungeonRestrictionBadge allowDungeon={skill.allow_dungeon} />
    {/snippet}
    {#snippet facts()}
      {#if skill.player_classes.length > 0}
        <span>
          Learned by {#each skill.player_classes as cls, index (cls)}{index ===
            0
              ? ""
              : index === skill.player_classes.length - 1
                ? " and "
                : ", "}<a href="/classes/{cls}" class="reference-link">
              {formatClassName(cls)}
            </a>{/each}
        </span>
      {/if}
      {#if skill.player_classes.length > 0 && !skill.is_veteran}
        <span>
          {data.skillCategories.join(" / ")}
        </span>
      {/if}
      {#if !granted}
        <span>Max. Rank {skill.max_level}</span>
        <a
          class="underline underline-offset-4 hover:text-foreground"
          href={resolve("mechanics/character#skills-and-specializations")}
        >
          How Ranks Are Learned
        </a>
      {/if}
    {/snippet}
  </PageHeader>

  <!-- Page Anchor Navigation -->
  <PageSections {sections} />
  {#if data.season}
    {@const season = data.season}
    <PageSection topic="people" id="granted-to" title="Granted To" boxed>
      {#snippet aside()}
        <a href={seasonHref(season)} class="reference-link text-sm">
          How Seasonal Events Work
        </a>
      {/snippet}
      <div class="space-y-3 text-sm">
        <!-- Source: server-scripts/Player.cs:Start; server-scripts/EnviromentSystem.cs:CheckSpecialEvents — every online player receives the season's refreshed buff. -->
        <p>
          Every online player has this buff during {seasonInSentence(
            data.season,
          )}.
        </p>
        <!-- Source: server-scripts/Skills.cs:hasDoubleExp — multiple Double XP buffs still give only one doubling. -->
        <!-- Source: server-scripts/PotionItem.cs:CanUse — a Double XP potion cannot be used while the season's Double XP buff is active. -->
        <p>
          Double XP buffs do not stack, and an Elixir of Enlightened Learning
          cannot be used during {seasonInSentence(data.season)}.
        </p>
      </div>
    </PageSection>
  {/if}
  {#if data.virtue}
    {@const virtue = data.virtue}
    <PageSection topic="source" id="granted-by" title="Granted By" boxed>
      {#snippet aside()}
        <a href={virtueHref(virtue.id)} class="reference-link text-sm">
          How {virtue.name} Works
        </a>
      {/snippet}
      <div class="space-y-3 text-sm">
        <!-- Source: server-scripts/Player.cs:BeginVirtueBlessing,TickVirtuesServer; VirtueRules.cs:BlessingDuration — a shrine grants the blessing for 3 hours online below rank 5 and 10 hours at rank 5. -->
        <p class="text-pretty">
          A Shrine of {virtue.name} grants this blessing, in
          {#each virtue.shrineZones as zone, index (zone.id)}{index === 0
              ? ""
              : index === virtue.shrineZones.length - 1
                ? " and "
                : ", "}<a href="/zones/{zone.id}" class="reference-link">
              {zone.name}
            </a>{/each}. It lasts 3 hours online, or 10 hours at rank 5, and its
          strength follows your rank in {virtue.name}.
        </p>
        <ScrollRegion label="Virtue Ranks">
          <table class="w-full text-left">
            <thead class="text-muted-foreground">
              <tr>
                <th class="py-1 pr-4 font-medium">Rank</th>
                <th class="py-1 pr-4 font-medium">Title</th>
                <th class="py-1 pr-4 font-medium">Points</th>
                <th class="py-1 font-medium">Effect</th>
              </tr>
            </thead>
            <tbody>
              {#each virtue.ranks as rank (rank.rank)}
                <tr class="border-t border-border/60">
                  <td class="py-1.5 pr-4 tabular-nums">{rank.rank}</td>
                  <td class="py-1.5 pr-4 font-medium">
                    {rank.title ?? virtue.rankZeroLabel}
                  </td>
                  <td class="py-1.5 pr-4 tabular-nums">
                    {formatNumber(rank.points)}
                  </td>
                  <td class="py-1.5 text-pretty">{rank.effect}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </ScrollRegion>
      </div>
    </PageSection>
  {/if}

  <!-- Details -->
  <PageSection topic="details" id="details" title="Details" boxed>
    <div class="space-y-4">
      {#if data.effectSummary || skill.tooltip_template}
        <div>
          {#if data.effectSummary && skill.tooltip_template}
            <Tabs.Root value="effect">
              <Tabs.List class="mb-4">
                <Tabs.Trigger value="effect">Effect</Tabs.Trigger>
                <Tabs.Trigger value="tooltip">Game Tooltip</Tabs.Trigger>
              </Tabs.List>
              <Tabs.Content value="effect">
                <dl
                  class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4"
                >
                  <div>
                    <dt class="text-muted-foreground">Skill Type</dt>
                    <dd class="font-medium">
                      {formatSkillType(skill.skill_type)}
                    </dd>
                  </div>
                  <div class="col-span-2 sm:col-span-3">
                    <dt class="text-muted-foreground">Effect</dt>
                    <dd class="font-medium">
                      <SkillEffect
                        effect={data.effectSummary}
                        entityName={skill.summoned_monster_name ??
                          skill.pet_name}
                        entityHref={skill.summoned_monster_id
                          ? `/monsters/${skill.summoned_monster_id}`
                          : skill.pet_id
                            ? petHref(skill.pet_id, skill.pet_is_mercenary)
                            : null}
                      />
                    </dd>
                  </div>
                </dl>
              </Tabs.Content>
              <Tabs.Content value="tooltip">
                {#if !granted}
                  <p class="mb-3 text-sm text-muted-foreground">
                    Rank 1 values exclude bonuses from gear and attributes.
                  </p>
                {/if}
                <div class="text-sm whitespace-pre-wrap">
                  <!-- eslint-disable-next-line svelte/no-at-html-tags -- Safe: Unity color tags from controlled data -->
                  {@html convertTooltip(data.gameTooltip)}
                </div>
              </Tabs.Content>
            </Tabs.Root>
          {:else if data.effectSummary}
            <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
              <div>
                <dt class="text-muted-foreground">Skill Type</dt>
                <dd class="font-medium">
                  {formatSkillType(skill.skill_type)}
                </dd>
              </div>
              <div class="col-span-2 sm:col-span-3">
                <dt class="text-muted-foreground">Effect</dt>
                <dd class="font-medium">
                  <SkillEffect
                    effect={data.effectSummary}
                    entityName={skill.summoned_monster_name ?? skill.pet_name}
                    entityHref={skill.summoned_monster_id
                      ? `/monsters/${skill.summoned_monster_id}`
                      : skill.pet_id
                        ? petHref(skill.pet_id, skill.pet_is_mercenary)
                        : null}
                  />
                </dd>
              </div>
            </dl>
          {:else}
            {#if !granted}
              <p class="mb-3 text-sm text-muted-foreground">
                Rank 1 values exclude bonuses from gear and attributes.
              </p>
            {/if}
            <div class="text-sm whitespace-pre-wrap">
              <!-- eslint-disable-next-line svelte/no-at-html-tags -- Safe: Unity color tags from controlled data -->
              {@html convertTooltip(data.gameTooltip)}
            </div>
          {/if}
        </div>
      {/if}
      {#if showCostTiming || showRequirements || effects.basics.length > 0}
        <dl
          class="grid grid-cols-2 gap-x-4 gap-y-2 border-t pt-4 text-sm first:border-t-0 first:pt-0 sm:grid-cols-4"
        >
          {#if showCostTiming}
            {#if scrollOnly}
              <!-- Source: server-scripts/PlayerInventory.cs:StartScrollCast; server-scripts/ScrollItem.cs:UseAfterCast; server-scripts/UsableItem.cs:Use — instant-use scrolls bypass the 1-second cast, with no Mana payment and cooldown from the scroll item. -->
              <div>
                <dt class="text-muted-foreground">Mana Cost</dt>
                <dd class="font-medium">None</dd>
              </div>
              <div>
                <dt class="text-muted-foreground">Cast Time</dt>
                <dd class="font-medium">
                  {data.scrollCastTime === 0
                    ? "Instant"
                    : fmt.formatSeconds(data.scrollCastTime)}
                </dd>
              </div>
              {#each data.scrollItems as item (item.id)}
                <div>
                  <dt class="text-muted-foreground">Scroll Cooldown</dt>
                  <dd class="font-medium">
                    {fmt.formatSeconds(item.cooldown)}
                    <a href="/items/{item.id}" class="reference-link">
                      {item.name}
                    </a>
                  </dd>
                </div>
              {/each}
            {/if}
            {#if !scrollOnly && skill.mana_cost && !skill.is_bard_song}
              <div>
                <dt class="text-muted-foreground">Mana Cost</dt>
                <dd class="font-medium">{formatLinear(skill.mana_cost)}</dd>
              </div>
            {/if}
            {#if skill.conviction_cost > 0}
              <!-- Source: server-scripts/PlayerSkills.cs:ConvictionCost,SpendConviction — without enough Conviction the skill works in its ordinary form. -->
              <div>
                <dt class="text-muted-foreground">Optional Conviction Cost</dt>
                <dd class="font-medium">{skill.conviction_cost}</dd>
              </div>
            {/if}
            {#if !scrollOnly && skill.energy_cost}
              <div>
                <dt class="text-muted-foreground">Rage Cost</dt>
                <dd class="font-medium">
                  {skill.energy_cost_reduction
                    ? rageCostLabel(
                        skill.energy_cost,
                        skill.energy_cost_reduction,
                        skill.max_level,
                      )
                    : formatLinear(skill.energy_cost)}
                </dd>
              </div>
            {/if}
            {#if !scrollOnly && skill.cast_time}
              <div>
                <dt class="text-muted-foreground">Cast Time</dt>
                <dd class="font-medium">
                  {formatLinear(skill.cast_time, "s")}
                </dd>
              </div>
            {/if}
            {#if !scrollOnly && skill.cooldown}
              <div>
                <dt class="text-muted-foreground">Cooldown</dt>
                <dd class="font-medium">{formatLinear(skill.cooldown, "s")}</dd>
              </div>
            {/if}
            {#if skill.cast_range}
              <div>
                <dt class="text-muted-foreground">Range</dt>
                <dd class="font-medium">
                  {formatLinear(skill.cast_range, " yd")}
                </dd>
              </div>
            {/if}
          {/if}
          {@render rowItems(effects.basics)}
          {#if showRequirements}
            {#if skill.player_classes.length > 0 && skill.tier >= 1 && skill.tier <= 4}
              <!-- Source: server-scripts/PlayerSkills.cs:CanLearnTierSkill — tiers 1 and 3 allow two distinct skills; tiers 2 and 4 allow one. -->
              <div>
                <dt class="text-muted-foreground">Tier Limit</dt>
                <dd class="font-medium">
                  <a
                    href="/mechanics/character#skills-and-specializations"
                    class="reference-link"
                  >
                    {skill.tier === 1 || skill.tier === 3 ? 2 : 1} Tier {skill.tier}
                    {skill.tier === 1 || skill.tier === 3 ? "skills" : "skill"}
                  </a>
                </dd>
              </div>
            {/if}
            {#if skill.level_required > 1}
              <div>
                <dt class="text-muted-foreground">Req. Level</dt>
                <dd class="font-medium">{skill.level_required}</dd>
              </div>
            {/if}
            {#if skill.player_classes.length > 0 && skill.required_skill_points !== 1}
              <div>
                <!-- Source: server-scripts/PlayerSkills.cs:CmdUpgrade,CmdUpgradeVeteran — each rank pays the skill's required points from the corresponding pool. -->
                <dt class="text-muted-foreground">Cost per Rank</dt>
                <dd class="font-medium">
                  {formatNumber(skill.required_skill_points)}
                  {skill.is_veteran ? "veteran points" : "skill points"}
                </dd>
              </div>
            {/if}
            {#if skill.required_spent_points > 0}
              <div>
                <dt class="text-muted-foreground">
                  {skill.is_veteran
                    ? "Veteran Points Already Spent"
                    : "Class Skill Points Already Spent"}
                </dt>
                <dd class="font-medium">
                  {formatNumber(skill.required_spent_points)}
                </dd>
              </div>
            {/if}
            {#if skill.prerequisite_skill_id}
              <div>
                <dt class="text-muted-foreground">Prerequisite</dt>
                <dd class="font-medium">
                  <a
                    href="/skills/{skill.prerequisite_skill_id}"
                    class="reference-link"
                  >
                    {skill.prerequisite_skill_name ??
                      skill.prerequisite_skill_id}
                  </a>
                  {#if skill.prerequisite_level > 0}
                    <span class="text-muted-foreground">
                      Rank {skill.prerequisite_level}
                    </span>
                  {/if}
                </dd>
              </div>
            {/if}
            {#if skill.prerequisite2_skill_id}
              <div>
                <dt class="text-muted-foreground">Prerequisite 2</dt>
                <dd class="font-medium">
                  <a
                    href="/skills/{skill.prerequisite2_skill_id}"
                    class="reference-link"
                  >
                    {skill.prerequisite2_skill_name ??
                      skill.prerequisite2_skill_id}
                  </a>
                  {#if skill.prerequisite2_level > 0}
                    <span class="text-muted-foreground">
                      Rank {skill.prerequisite2_level}
                    </span>
                  {/if}
                </dd>
              </div>
            {/if}
            {#if meaningfulWeapon && skill.required_weapon_category}
              <div>
                <dt class="text-muted-foreground">Required Weapon</dt>
                <dd class="font-medium">
                  {formatEquipmentCategory(skill.required_weapon_category)}
                </dd>
              </div>
            {/if}
          {/if}
        </dl>
      {/if}

      {#if showCostTiming && (shortensCast || timingModels.has("player_auto") || hasteCooldownCasters)}
        <!-- Source: server-scripts/Skills.cs:956-965,1177-1209; Player.cs:3957-3994 — spell haste shortens casts, Haste shortens auto-attack waits and some cooldowns. -->
        <div class="space-y-1 text-sm text-muted-foreground">
          {#if shortensCast && skill.cast_time}
            <!-- Source: server-scripts/Pet.cs:TryStartAttackIfInRange; server-scripts/BardMercenarySkills.cs:StartSongCast; Combat.cs:spellHaste — mercenary casts use the mercenary's own spell haste, bounded to −50%–50%. -->
            <p>
              {#if skill.player_classes.length === 0 && facts.usedByMercenary}The
                mercenary's{/if}
              <a class="reference-link" href="/mechanics/combat#cast-speed">
                Spell Casting Haste
              </a>
              shortens the cast by its percentage, so 20% Spell Casting Haste turns
              the
              {fmt.formatSeconds(fmt.atRank(skill.cast_time, skill.max_level))} cast{fmt.scalesWithRank(
                skill.cast_time,
                skill.max_level,
              )
                ? ` at rank ${skill.max_level}`
                : ""} into {fmt.formatSeconds(
                spellInterval(fmt.atRank(skill.cast_time, skill.max_level), 0.2)
                  .casting,
              )}.
            </p>
          {/if}
          {#if timingModels.has("player_auto")}
            <p>
              <a class="reference-link" href="/mechanics/combat#attack-speed">
                Haste
              </a> shortens the wait between your auto attacks.
            </p>
          {/if}
          {#if hasteCooldownCasters}
            <p>
              <a class="reference-link" href="/mechanics/combat#haste">
                Haste
              </a>
              shortens this skill's cooldown for {hasteCooldownCasters}.
            </p>
          {/if}
        </div>
      {/if}

      {#if showRequirements && losesVeteranPoints}
        <!-- Source: server-scripts/PlayerSkills.cs:2533-2543,2601-2645,3276-3279,ApplyPurchasedRank — upgrade pays the authored cost, progression and reset sum one point per learned rank. -->
        <div>
          <GameBugNote id="veteran-points">
            Each rank you learn lowers your Veteran Level by {formatNumber(
              skill.required_skill_points - 1,
            )}. If you reset your veteran skills, you get back only 1 of the {formatNumber(
              skill.required_skill_points,
            )} points you spent on that rank.
          </GameBugNote>
        </div>
      {/if}
      {#if skill.id === "light_of_the_heavens"}
        <GameBugNote id="cleric-healing" />
      {:else if skill.id === "resurrection"}
        <GameBugNote id="resurrection" />
      {:else if skill.id === "slam"}
        <GameBugNote id="guide-timing" />
      {/if}
    </div>
  </PageSection>

  <!-- Effects -->
  {#if showEffects}
    <PageSection topic="skill" id="effects" title="Effects" boxed>
      <div class="space-y-5">
        {#if showsDamage}
          <section class="space-y-2">
            <h3 id="damage" class="scroll-mt-4 font-semibold">Damage</h3>
            {@render rows(effects.damage)}
            {#if skill.is_assassination_skill || skill.is_manaburn_skill}
              <div class="mt-3 space-y-1 text-sm">
                {#if skill.is_assassination_skill}
                  <!-- Source: server-scripts/PlayerSkills.cs:TryUse — cast is permitted at or below RoundToInt(target maximum Health / 4). -->
                  <p class="text-amber-600 dark:text-amber-400">
                    Assassination requires the target's Health to be at most 25%
                    of its maximum Health, rounded to the nearest whole point.
                  </p>
                {/if}
                {#if skill.is_manaburn_skill}
                  <!-- Source: server-scripts/TargetDamageSkill.cs:137-165, TargetProjectileSkill.cs:303-312 — Rageblow spends all rage for double damage; Mana Burn spends all mana for triple damage. -->
                  <p class="text-purple-600 dark:text-purple-400">
                    {skill.skill_type === "target_projectile"
                      ? "Mana Burn spends all your mana to deal three times that amount as damage."
                      : "Rageblow spends all your rage to deal twice that amount as damage."}
                  </p>
                {/if}
              </div>
            {/if}
          </section>
        {/if}
        {#if showsHealing}
          <section class="space-y-2">
            <h3 id="healing" class="scroll-mt-4 font-semibold">Healing</h3>
            {@render rows(effects.healing)}
            {#if skill.is_balance_health}
              <div class="mt-3 space-y-1 text-sm">
                <p class="text-green-700 dark:text-green-400">
                  <!-- Source: server-scripts/AreaHealSkill.cs:Apply — isBalanceHealth averages the health percentages of the caster and living, visible players and pets in range without a party restriction. -->
                  Sets you and every living, visible player, companion and mercenary
                  within range to their average health percentage, whether in your
                  party or not.
                </p>
              </div>
            {/if}
          </section>
        {/if}
        {#if effects.crowdControl.length > 0}
          <section class="space-y-2">
            <h3 id="crowd-control" class="scroll-mt-4 font-semibold">
              Crowd Control
            </h3>
            {@render rows(effects.crowdControl)}
          </section>
        {/if}
        {#if isSummon}
          <section class="space-y-2">
            <h3 id="summon-info" class="scroll-mt-4 font-semibold">Summon</h3>

            {#if skill.skill_type === "summon_monsters" && skill.summon_count_per_cast === 0}
              <!-- Source: server-scripts/SummonSkillMonsters.cs:Apply — only players or pets, strictly farther than 3 yd and closer than cast range, are pulled and stunned. -->
              <p class="text-sm font-medium">
                Pulls the monster's target to the monster and stuns it for 2
                seconds. The target must be a player or pet more than 3 yd away
                and closer than {formatLinear(skill.cast_range, " yd")}.
              </p>
            {:else if skill.skill_type === "summon_monsters" && skill.summoned_monster_id}
              <dl
                class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4"
              >
                <div>
                  <dt class="text-muted-foreground">Summons</dt>
                  <dd class="font-medium">
                    {#if skill.summoned_monster_name}
                      <EntityLink
                        href="/monsters/{skill.summoned_monster_id}"
                        name={skill.summoned_monster_name}
                        domain="monster"
                        entityId={skill.summoned_monster_id}
                        imageKind="primary"
                        imageAvailable={data.monsterImagePaths[
                          skill.summoned_monster_id
                        ]}
                        variant="reference"
                        fallback={Skull}
                        size={28}
                      />
                    {:else}
                      {skill.summoned_monster_id}
                    {/if}
                  </dd>
                </div>
                {#if skill.summoned_monster_level}
                  <div>
                    <dt class="text-muted-foreground">Level</dt>
                    <dd class="font-medium">{skill.summoned_monster_level}</dd>
                  </div>
                {/if}
                <div>
                  <dt class="text-muted-foreground">Count per Cast</dt>
                  <dd class="font-medium">
                    {#if skill.summon_count_per_cast === -1}
                      <!-- Source: server-scripts/SummonSkillMonsters.cs:Apply — count players and mercenaries on the summoner's aggro list, limited by remaining active slots. -->
                      1 per player or mercenary the monster considers an enemy, limited
                      by Max. Active
                    {:else}
                      {skill.summon_count_per_cast}
                    {/if}
                  </dd>
                </div>
                {#if skill.max_active_summons}
                  <div>
                    <dt class="text-muted-foreground">Max. Active</dt>
                    <dd class="font-medium">{skill.max_active_summons}</dd>
                  </div>
                {/if}
              </dl>
            {:else if skill.skill_type === "summon"}
              <dl
                class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4"
              >
                <div>
                  <dt class="text-muted-foreground">Summons</dt>
                  <dd class="font-medium">
                    {#if skill.pet_id && skill.pet_name}
                      <a
                        href={petHref(skill.pet_id, skill.pet_is_mercenary)}
                        class="reference-link"
                      >
                        {skill.pet_name}
                      </a>
                    {/if}
                  </dd>
                </div>
                {#if skill.is_familiar}
                  <div>
                    <dt class="text-muted-foreground">Type</dt>
                    <dd class="font-medium">Familiar</dd>
                  </div>
                {/if}
              </dl>
              {#if skill.is_familiar}
                <!-- Source: server-scripts/SummonSkill.cs:Apply; server-scripts/PetSkills.cs:RefreshSkillLevels — familiar level and skill ranks follow the summoning skill, capped per skill. -->
                <p class="mt-3 text-muted-foreground">
                  This skill's rank sets the familiar's level. Its skills use
                  the same rank, up to their own maximums:
                  {#each data.familiarSkills as familiarSkill, index (familiarSkill.id)}
                    {index > 0 ? ", " : ""}
                    <a href="/skills/{familiarSkill.id}" class="reference-link">
                      {familiarSkill.name}
                    </a>
                    (maximum rank {familiarSkill.max_level}){index ===
                    data.familiarSkills.length - 1
                      ? "."
                      : ""}
                  {/each}
                </p>
              {:else}
                <!-- Source: server-scripts/SummonSkill.cs:UsesPetAttackCommand,Apply; server-scripts/GameManager.cs:ExtraSkillbarKeyPressed — non-familiar summons command an active companion; Necromancers replace a different companion, and commands require a target within 15 yd of it. -->
                <p class="mt-3 text-muted-foreground">
                  {#if skill.player_classes.includes("necromancer")}
                    Summoning a different companion replaces your current
                    companion. Using this skill while its companion is active
                    commands that companion to attack your target instead.
                  {:else}
                    Using this skill while your companion is active commands it
                    to attack your target instead of summoning.
                  {/if}
                  The target must be within 15 yd of the companion.
                </p>
              {/if}
            {/if}
          </section>
        {/if}
        {#if showsBuff}
          <section class="space-y-2">
            <h3 id="buff-debuff" class="scroll-mt-4 font-semibold">
              {facts.isDebuffType ? "Debuff" : "Buff"}
            </h3>

            <div class="space-y-4">
              {#if data.categorySkills.length > 0}
                <!-- Source: server-scripts/Skills.cs:TryAddOrRefreshBuff; server-scripts/BardSongSkill.cs:TryApplyAuraBuff — a new buff expires existing buffs with the same category, but a Ward or song that is not stronger is refused. -->
                <p class="text-sm">
                  {#if data.categorySkills.length <= 6}
                    You can't stack this effect with {#each data.categorySkills as other, index (other.id)}{#if index > 0}{index ===
                        data.categorySkills.length - 1
                          ? " or "
                          : ", "}{/if}<a
                        class="reference-link"
                        href={resolve("/skills/[id]", { id: other.id })}
                      >
                        {other.name}
                      </a>
                    {/each}.
                  {:else}
                    You can have only one {skill.buff_category} effect at a time.
                  {/if}
                  {#if isGroupedWard}
                    A new Ward replaces the previous one only if it absorbs more
                    damage than the previous one has left.
                  {:else if isGroupedSong}
                    A new song replaces the previous one only if it is stronger.
                  {:else}
                    The newest effect replaces the previous one.
                  {/if}
                  {#if groupHasMercenaryAreaBuff}
                    A mercenary's area buff skips anyone who already has an
                    effect in this group.
                  {/if}
                  <a
                    class="reference-link"
                    href={resolve("mechanics/combat#duration-and-stacking")}
                  >
                    How Effects Stack
                  </a>
                </p>
              {/if}
              {@render rows(buffRows)}

              <!-- Special Flags -->
              {#if skill.is_invisibility || skill.is_mana_shield || skill.is_blindness || skill.is_enrage || (skill.is_permanent && !skill.paladin_aura_kind)}
                <div class="space-y-1 text-sm">
                  {#if skill.is_enrage}
                    <p class="text-red-600 dark:text-red-400">
                      Enraged monsters with less than 10% health deal 50% - 75%
                      more damage with non-spell skills.
                    </p>
                  {/if}
                  {#if skill.is_invisibility}
                    <!-- Source: server-scripts/Entity.cs:388-404 — invisibility that ignores detection hides the target from every observer; ordinary invisibility yields to a monster that sees invisibility. -->
                    <!-- Source: server-scripts/Skills.cs:1044, server-scripts/UsableItem.cs:95 — casting a skill or using an item ends invisibility. -->
                    <p class="text-purple-600 dark:text-purple-400">
                      <span class="block">
                        Grants invisibility{#if skill.ignores_see_invisibility},
                          even against monsters that can see invisible targets{/if}.
                      </span>
                      <span class="block">
                        Casting a skill or using an item ends invisibility.
                      </span>
                    </p>
                  {/if}
                  {#if skill.is_mana_shield}
                    <p class="text-blue-600 dark:text-blue-400">
                      Mana Shield uses mana to absorb incoming damage.
                    </p>
                  {/if}

                  {#if skill.is_blindness}
                    <p class="text-amber-600 dark:text-amber-400">
                      Blinds the target.
                    </p>
                  {/if}
                  {#if skill.is_permanent && !skill.is_necromancer_reaper_form && !skill.paladin_aura_kind}
                    <p class="text-muted-foreground">
                      This effect can expire even though you see no timer.
                    </p>
                  {/if}
                </div>
              {/if}
            </div>
          </section>
        {/if}
      </div>
    </PageSection>
  {/if}

  <!-- Level Scaling Table -->
  {#if showLevelScaling}
    <PageSection topic="gain" id="level-scaling" title="Rank Scaling" boxed>
      <ScrollRegion label="Skill Scaling by Rank">
        <table
          class="w-full text-sm whitespace-nowrap [&_th]:whitespace-normal max-md:[&_th]:min-w-28"
        >
          <thead>
            <tr class="border-b">
              <th
                class="rank-cell sticky left-0 z-10 min-w-16 py-2 px-2.5 text-left font-medium text-muted-foreground"
              >
                Rank
              </th>
              {#if hasScrollMasteryScaling}
                <th
                  class="py-2 px-2.5 font-medium text-muted-foreground text-right"
                >
                  Scroll Mastery Needed
                </th>
              {/if}
              {#each scalingColumns as col (col.label)}
                <th
                  class="py-2 px-2.5 font-medium text-muted-foreground text-right"
                >
                  {col.label}
                </th>
              {/each}
              {#if hasScrollDispelScaling}
                <th
                  class="py-2 px-2.5 font-medium text-muted-foreground text-right"
                >
                  Cleanse Resist Change
                </th>
              {/if}
            </tr>
          </thead>
          <tbody>
            {#each Array.from({ length: skill.max_level }, (_, i) => i + 1) as level (level)}
              <tr class="border-b border-border/50 even:bg-muted/40">
                <td
                  class="rank-cell sticky left-0 z-10 py-1.5 px-2.5 font-medium"
                >
                  {level}
                </td>
                {#if hasScrollMasteryScaling}
                  <td class="py-1.5 px-2.5 text-right text-muted-foreground">
                    {formatMasteryNeeded(level)}
                  </td>
                {/if}
                {#each scalingColumns as col (col.label)}
                  <td class="py-1.5 px-2.5 text-right">
                    {computeScalingValue(col, level)}
                  </td>
                {/each}
                {#if hasScrollDispelScaling}
                  <td class="py-1.5 px-2.5 text-right">−{level}%</td>
                {/if}
              </tr>
            {/each}
          </tbody>
        </table>
      </ScrollRegion>
    </PageSection>
  {/if}

  <!-- Mechanics (Theorycrafter Reference) -->
  {#if mechanicsSectionIds.length > 0}
    <MechanicsCard
      id="mechanics"
      sections={mechanicsSectionIds}
      {skill}
      spec={data.mechanicsSpec}
      {facts}
      attackPowerExample={data.attackPowerExample}
    />
  {/if}

  <!-- Granted By Items -->
  {#if data.grantedByItems.length > 0}
    <PageSection
      topic="loot"
      id="granted-by-items"
      title="Granted by Items"
      boxed
    >
      <div class="space-y-3">
        {#each data.grantedByItems as item (item.item_id)}
          <div>
            <ItemLink
              variant="reference"
              fallback={Package}
              itemId={item.item_id}
              itemName={item.item_name}
              quality={item.quality}
              tooltipHtml={item.tooltip_html}
              imageAvailable={item.icon_path}
            />
            <!-- Indented past the 28 px icon and its 8 px gap, so the line starts under the name. -->
            <p class="pl-9 text-sm text-balance text-muted-foreground">
              {grantDetail(item)}
            </p>
          </div>
        {/each}
      </div>
    </PageSection>
  {/if}

  <!-- Applied by Traps -->
  {#if data.appliedByTraps.length > 0}
    <PageSection
      topic="trap"
      id="applied-by-traps"
      title={`Applied by Traps (${formatNumber(
        data.appliedByTraps.reduce(
          (total, usage) => total + usage.trap_count,
          0,
        ),
      )})`}
      boxed
    >
      <div class="space-y-2">
        {#each data.appliedByTraps as usage (`${usage.zone_id}-${usage.type}`)}
          <p>
            {TRAP_TYPE_LABELS[usage.type]}
            <span class="text-muted-foreground">
              ×{formatNumber(usage.trap_count)} in
            </span>
            <a href="/zones/{usage.zone_id}" class="reference-link">
              {usage.zone_name}
            </a>
          </p>
        {/each}
      </div>
      <a
        href="/traps?traps.effect={skill.id}"
        class="mt-4 inline-block text-sm reference-link"
      >
        View Matching Traps
      </a>
    </PageSection>
  {/if}

  <!-- Used By Pets -->
  {#if data.usedByPets.length > 0}
    <PageSection topic="pet" id="used-by-pets" title="Used by Pets" boxed>
      <div class="space-y-2">
        {#each data.usedByPets as pet (pet.id)}
          <div class="flex items-center gap-2">
            <a href={petHref(pet.id, pet.is_mercenary)} class="reference-link">
              {pet.name}
            </a>
          </div>
        {/each}
      </div>
    </PageSection>
  {/if}

  <!-- Used by Monsters -->
  {#if data.usedByMonsters.length > 0}
    <PageSection
      topic="monster"
      id="used-by-monsters"
      title={`Used by Monsters (${formatNumber(data.usedByMonsters.length)})`}
      boxed
    >
      {#if data.usedByMonsters.length > 30}
        <details>
          <summary class="cursor-pointer">Show All Monsters</summary>
          <div class="mt-3">{@render monsters()}</div>
        </details>
      {:else}
        {@render monsters()}
      {/if}
    </PageSection>
  {/if}

  <!-- Used by NPCs -->
  {#if data.usedByNpcs.length > 0}
    <PageSection
      topic="people"
      id="used-by-npcs"
      title={`Used by NPCs (${formatNumber(data.usedByNpcs.length)})`}
      boxed
    >
      <!-- Almost every NPC has the basic attack. -->
      {#if data.usedByNpcs.length > 30}
        <details>
          <summary class="cursor-pointer">Show All NPCs</summary>
          <div class="mt-3">{@render npcs()}</div>
        </details>
      {:else}
        {@render npcs()}
      {/if}
    </PageSection>
  {/if}
</PageFrame>

<style>
  /* The sticky rank column covers scrolled cells, so it repaints the page,
     the section box's muted tint and the even-row stripe as opaque layers. */
  .rank-cell {
    --card-tint: color-mix(in oklab, var(--muted) 30%, transparent);
    background-color: var(--background);
    background-image: linear-gradient(var(--card-tint), var(--card-tint));
  }

  tr:nth-child(even) > .rank-cell {
    --row-tint: color-mix(in oklab, var(--muted) 40%, transparent);
    background-image:
      linear-gradient(var(--row-tint), var(--row-tint)),
      linear-gradient(var(--card-tint), var(--card-tint));
  }
</style>
