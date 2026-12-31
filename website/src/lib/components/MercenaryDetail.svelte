<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import { Alert } from "#lib/components/ui/alert/index.ts";
  import PageFrame from "#lib/components/page/PageFrame.svelte";
  import PageHeader from "#lib/components/page/PageHeader.svelte";
  import PageSection from "#lib/components/page/PageSection.svelte";
  import MercenaryNav from "#lib/components/MercenaryNav.svelte";
  import NumberField from "#lib/components/NumberField.svelte";
  import PetSkillsTable from "#lib/components/PetSkillsTable.svelte";
  import RecruiterTable from "#lib/components/RecruiterTable.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import { formatSeconds } from "#lib/calculation/format.ts";
  import {
    formatPercent,
    formatNumber,
    formatRange,
  } from "#lib/utils/format.ts";
  import { statName, formatStat } from "#lib/stats.ts";
  import type { StatId } from "#lib/generated/stat-vocabulary.ts";
  import { iround, multiplyF32 } from "#lib/calculation/unity-math.ts";
  import { TOTAL_VETERAN_POINTS_NOTE } from "#lib/calculation/inputs.ts";
  import type {
    MercenaryDetailView,
    MercenaryLink,
    PetSkill,
  } from "#lib/types/pets.ts";
  import {
    CLASSES,
    DEATH_SAVE_MIN_LEVEL,
    MAX_HIRED,
    MAX_VETERAN,
    VET_MULT_PER_POINT,
    activeMercenaryLimit,
    charismaDiscount,
    classStatSpan,
    deathSaveRank,
    hirePrice,
    mercenaryResource,
    mercenarySkillRank,
    obtainableRaces,
    resurrectionPrice,
    MERCENARY_COMPANION_SPELL_POWER_SHARE,
    MERCENARY_REAPER_OWNER_LEVEL,
  } from "#lib/utils/merc-stats.ts";
  import {
    OWNER_LIMITS,
    mercenaryOwner,
    setMercenaryOwner,
  } from "#lib/utils/mercenary-owner.svelte.ts";
  import { loadRemembered } from "#lib/calculation/remembered.svelte.ts";
  import { linearAt, requireLinearValue } from "#lib/utils/linear-value.ts";
  import { formatEquipmentCategory } from "#lib/utils/format.ts";
  import { petHref } from "#lib/utils/pets.ts";
  import { onMount } from "svelte";

  let {
    pet,
    description,
    links,
  }: {
    pet: MercenaryDetailView;
    description: string;
    links: MercenaryLink[];
  } = $props();

  onMount(loadRemembered);

  const cls = $derived(pet.type_monster);
  // Source: server-scripts/TrapDetection.cs:Update — an active Rogue or Bard mercenary walks to a detected trap and disarms it, whatever the player's class or skills.
  const disarmsTraps = $derived(cls === "Rogue" || cls === "Bard");
  const classDef = $derived(CLASSES[cls]);
  const veteranRaisesMana = $derived(
    classDef.role === "mana" && cls !== "Bard",
  );
  const level = $derived(mercenaryOwner.level);
  const veteran = $derived(mercenaryOwner.veteran);
  const discount = $derived(charismaDiscount(mercenaryOwner.charisma));

  const range = (id: StatId, [lo, hi]: [number, number]) =>
    lo === hi
      ? formatStat(id, lo)
      : formatRange(formatStat(id, lo), formatStat(id, hi));

  const ATTRIBUTES: Record<string, StatId> = {
    STR: "strength",
    DEX: "dexterity",
    CON: "constitution",
    INT: "intelligence",
    WIS: "wisdom",
    CHA: "charisma",
  };

  // Source: server-scripts/Player.cs:UpdateMercStatsByLevel — each attribute gains 1 at every multiple of its class interval.
  const growth = $derived(
    Object.entries(classDef.div)
      .map(([key, every]) => ({
        id: ATTRIBUTES[key],
        name: statName(ATTRIBUTES[key]),
        every,
        atLevel: Math.floor(level / every),
        atMax: Math.floor(50 / every),
      }))
      .sort((a, b) => a.every - b.every || a.name.localeCompare(b.name)),
  );
  const growthMax = $derived(Math.max(...growth.map((g) => g.atMax)));

  /** Resistances with the same curve share one row. */
  const resistanceRows = $derived.by(() => {
    const groups: {
      ids: StatId[];
      base: number;
      per_level: number;
    }[] = [];
    for (const r of pet.profile.resistances) {
      const same = groups.find(
        (g) => g.base === r.base && g.per_level === r.per_level,
      );
      if (same) same.ids.push(r.id);
      else groups.push({ ids: [r.id], base: r.base, per_level: r.per_level });
    }
    return groups.map((g) => ({
      id: g.ids[0],
      label:
        g.ids.length === pet.profile.resistances.length
          ? "Each Base Resistance"
          : `${g.ids.map((id) => statName(id)).join(", ")} Base Resistance`,
      per_level: g.per_level,
      atLevel: g.base + g.per_level * (level - 1),
    }));
  });

  const preferredRaces = $derived(
    pet.recruiters.map((r) => r.preferred_race).filter((r) => r !== ""),
  );
  const races = $derived(obtainableRaces(cls, preferredRaces));

  /** Stat ranges at the player's values, over every race a recruiter can hire. */
  const stats = $derived(
    classStatSpan(cls, level, veteran, pet.profile.curves, races),
  );

  const topRank = $derived(Math.max(...pet.skills.map((s) => s.max_level)));
  const skillRank = $derived(mercenarySkillRank(cls, level, veteran, topRank));

  const resourceName = $derived.by(() => {
    const resource = mercenaryResource(cls);
    return resource === "Songs" ? resource : statName(resource);
  });
  const resourceClass = $derived(
    cls === "Bard"
      ? "text-foreground"
      : classDef.role === "energy"
        ? "text-stat-atk"
        : "text-stat-mana",
  );
  // Source: server-scripts/Player.cs:UpdateMercStatsByLevel,UserCode_CmdReloadMercenary__Int32__String__Boolean__String__String__String__String__String__Single__Single__Int32__MercenaryLoadouts__String__Int32__String__Int32__String__Int32__String__Int32__Boolean__Boolean__Boolean__Boolean__Boolean__Boolean — the veteran percentage multiplies the class's current base-resource curve before the pool is rounded.
  const veteranPools = $derived.by(() => {
    const curve = pet.profile.curves[classDef.type];
    const bonus = multiplyF32(veteran, VET_MULT_PER_POINT);
    return {
      health: iround(
        multiplyF32(curve.hp_base + curve.hp_per * (level - 1), bonus),
      ),
      mana: iround(
        multiplyF32(curve.mana_base + curve.mana_per * (level - 1), bonus),
      ),
    };
  });

  // Source: mods/DataExporter/Exporters/PetExporter.cs — the only innate mercenary skill is GameManager.invulWarriorSkill, which Combat applies on a lethal hit.
  const deathSave = $derived(pet.skills.find((s) => s.is_innate) ?? null);
  const deathSaveInfo = $derived.by(() => {
    if (!deathSave) return null;
    const at = (totalVeteranPoints: number) => {
      const rank = deathSaveRank(totalVeteranPoints);
      // Source: server-scripts/Combat.cs:DealDamageAt LinearInt.cs:Get, LinearFloat.cs:Get, BuffSkill.cs:buffTime — the Rage cost is energyCosts.Get(rank) and the buff lasts buffTime.Get(rank).
      return {
        rage: linearAt(
          requireLinearValue(
            deathSave.energy_cost,
            `${deathSave.id} energy_cost`,
          ),
          rank,
        ),
        seconds: linearAt(
          {
            base_value: deathSave.duration_base,
            bonus_per_level: deathSave.duration_per_level,
          },
          rank,
        ),
      };
    };
    return {
      now: at(veteran),
      low: at(0),
      high: at(MAX_VETERAN),
      // Source: server-scripts/Combat.cs:DealDamageAt — the cooldown is cooldown.baseValue at every rank.
      cooldown: requireLinearValue(
        deathSave.cooldown,
        `${deathSave.id} cooldown`,
      ).base_value,
    };
  });

  // Source: server-scripts/BardMercenarySkills.cs:OnStartServer,LateUpdate — the travel song plays out of combat; the other songs play in combat, the focus song from level 40.
  const SONG_ROLES = [
    { id: "mercenary_wayfarers_rhythm", when: "Out of combat", from: 1 },
    { id: "mercenary_grand_symphony", when: "In combat", from: 1 },
    { id: "mercenary_march_of_celerity", when: "In combat", from: 1 },
    { id: "mercenary_anthem_of_focus", when: "In combat", from: 40 },
  ] as const;
  // Source: server-scripts/Buff.cs:fearResistChanceBonus,criticalResistBonus,ResistanceBonus; Combat.cs:DealDamageAt; PaladinAuraSkill.cs:ReflectedDamage — what each mercenary aura does for an ally.
  const AURA_EFFECTS = [
    {
      id: "mercenary_aura_of_devotion",
      effect: `Raises ${statName("critical_resist")} and ${statName("fear_resist")}.`,
    },
    {
      id: "mercenary_aura_of_sanctuary",
      effect: "Raises Magic, Fire, Cold, Poison, and Disease Resist.",
    },
    {
      id: "mercenary_aura_of_retribution",
      effect: "Deals magic damage to monsters that hurt an ally in melee.",
    },
  ] as const;
  function skillById(id: string): PetSkill {
    const skill = pet.skills.find((s) => s.id === id);
    if (!skill) throw new Error(`${pet.id} lacks the skill ${id}`);
    return skill;
  }

  /**
   * A slot accepts every item category that starts with its own category, so
   * the "Weapon" slot takes every weapon type.
   * Source: server-scripts/EquipmentItem.cs:CanEquipMercenary
   */
  const slotName = (category: string) =>
    category === "Weapon" ? "Any weapon" : formatEquipmentCategory(category);

  const mainHand = $derived.by(() => {
    const slot = pet.profile.equipmentSlots.find((s) => s.slot_index === 12);
    if (!slot) throw new Error(`${pet.id} has no main-hand slot`);
    return slot;
  });
  const slot13 = $derived(
    pet.profile.equipmentSlots.find((s) => s.slot_index === 13),
  );
  /** Armor and jewelry slots, with repeated categories counted once. */
  const slotGroups = $derived.by(() => {
    const groups: { category: string; count: number }[] = [];
    for (const s of pet.profile.equipmentSlots) {
      if (s.slot_index === 12 || s.slot_index === 13) continue;
      const group = groups.find((g) => g.category === s.accepted_category);
      if (group) group.count++;
      else groups.push({ category: s.accepted_category, count: 1 });
    }
    return groups;
  });
</script>

{#snippet stat(label: string, value: string, note: string = "")}
  <div class="rounded-md border bg-background/40 p-3">
    <dt class="text-sm text-muted-foreground">{label}</dt>
    <dd class="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
    {#if note}<dd class="text-sm text-muted-foreground">{note}</dd>{/if}
  </div>
{/snippet}

<Seo
  title={detailTitle(pet.name, { family: "Mercenary" })}
  {description}
  path={petHref(pet.id, true)}
/>

<PageFrame
  breadcrumb={[
    { label: "Home", href: "/" },
    { label: "Mercenaries", href: "/mercenaries" },
    { label: pet.name },
  ]}
>
  <PageHeader title={pet.name}>
    {#snippet badges()}
      <span
        class="rounded-full bg-gray-100 px-2.5 py-0.5 text-sm font-medium text-gray-800 dark:bg-gray-800 dark:text-gray-200"
      >
        Mercenary
      </span>
    {/snippet}
    {#snippet facts()}
      <dl class="flex flex-wrap gap-x-4 gap-y-1 text-foreground">
        <div class="flex gap-1.5">
          <dt class="text-muted-foreground">Class</dt>
          <dd>
            <a href="/classes/{pet.classLink.class_id}" class="reference-link">
              {cls}
            </a>
          </dd>
        </div>
        <div class="flex gap-1.5">
          <dt class="text-muted-foreground">Resource</dt>
          <dd class="font-medium {resourceClass}">{resourceName}</dd>
        </div>
        <div class="flex gap-1.5">
          <dt class="text-muted-foreground">Races</dt>
          <dd>
            {races.join(" · ")}
            <a href="/mechanics/mercenary-stats" class="ml-1 reference-link">
              Race Odds and Stat Ranges
            </a>
          </dd>
        </div>
      </dl>
    {/snippet}
  </PageHeader>

  <MercenaryNav mercenaries={links} current={pet.id} />

  <PageSection topic="character" title="Your Character" id="owner-title" boxed>
    <div class="grid gap-6 sm:grid-cols-3">
      <NumberField
        label="Level"
        value={level}
        min={OWNER_LIMITS.level[0]}
        max={OWNER_LIMITS.level[1]}
        compact
        onchange={(v) => setMercenaryOwner("level", v)}
      />
      <NumberField
        label="Total Veteran Points"
        value={veteran}
        min={OWNER_LIMITS.veteran[0]}
        max={OWNER_LIMITS.veteran[1]}
        compact
        onchange={(v) => setMercenaryOwner("veteran", v)}
      />
      <NumberField
        label={statName("charisma")}
        hint={discount > 0
          ? `−${formatPercent(discount, { decimals: 2, preserveNonzero: true })} prices`
          : "no discount"}
        value={mercenaryOwner.charisma}
        min={OWNER_LIMITS.charisma[0]}
        max={OWNER_LIMITS.charisma[1]}
        compact
        onchange={(v) => setMercenaryOwner("charisma", v)}
      />
      <p class="text-sm text-muted-foreground sm:col-span-3">
        {TOTAL_VETERAN_POINTS_NOTE}
      </p>
    </div>
  </PageSection>

  <PageSection
    topic="combat"
    title="At Level {level}, with {veteran} Total Veteran Points"
    id="at-level-title"
    boxed
  >
    <div class="space-y-4">
      <!-- Source: server-scripts/Player.cs:UserCode_CmdReloadMercenary__Int32__String__Boolean__String__String__String__String__String__Single__Single__Int32__MercenaryLoadouts__String__Int32__String__Int32__String__Int32__String__Int32__Boolean__Boolean__Boolean__Boolean__Boolean__Boolean, Constitution.cs:GetHealthBonus — Health and Mana come from the class curve, the hire roll, veteran points, and attributes. -->
      <dl class="grid grid-cols-2 gap-3 md:grid-cols-4">
        {#if stats.health}{@render stat(
            "Maximum Hit Points",
            range("health", stats.health),
          )}{/if}
        {#if stats.mana}{@render stat(
            "Maximum Mana",
            range("mana", stats.mana),
          )}{/if}
        {#if stats.attack}{@render stat(
            statName("attack_power"),
            range("attack_power", stats.attack),
          )}{/if}
        {#if stats.spell}{@render stat(
            statName("spell_power"),
            range("spell_power", stats.spell),
          )}{/if}
        {@render stat(
          "Skill Rank",
          String(skillRank),
          "Each skill stops at its own maximum rank.",
        )}
      </dl>
      <p class="text-sm text-muted-foreground">
        Ranges include all available races and hire bonuses, but not gear.
        <a href="/mechanics/mercenary-stats" class="reference-link">
          Compare the races
        </a>.
      </p>
    </div>
  </PageSection>

  <PageSection
    topic="details"
    title="Shared Mercenary Rules"
    id="shared-rules-title"
    boxed
  >
    <div class="space-y-4">
      <dl class="grid gap-3 sm:grid-cols-3">
        {@render stat(
          "Active Mercenaries",
          String(activeMercenaryLimit(level)),
          `Up to ${MAX_HIRED} hired`,
        )}
        {@render stat(
          "Hire Price",
          `${formatNumber(hirePrice(level, veteran, discount))} gold`,
        )}
        {@render stat(
          "Resurrection Fee",
          `${formatNumber(resurrectionPrice(level, veteran, discount))} gold`,
        )}
      </dl>
      <p class="text-sm text-muted-foreground">
        These limits and prices apply to every class.
        <a href="/mercenaries#how-it-works" class="reference-link">
          Hiring, orders, and resurrection
        </a>.
      </p>
    </div>
  </PageSection>

  <PageSection topic="gain" title="Growth" id="growth-title" boxed>
    <div class="space-y-6">
      <!-- Source: server-scripts/Player.cs:UpdateMercStatsByLevel — per-class attribute intervals. -->
      <!-- Source: the export's pets.json — each resistance grows linearly with level. -->
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b text-left text-muted-foreground">
            <th class="py-2 pr-4 font-medium">Stat</th>
            <th class="py-2 pr-4 font-medium">Gain</th>
            <th class="py-2 pr-4 text-right font-medium">At Level {level}</th>
            <th class="hidden w-1/3 py-2 sm:table-cell">
              <span class="sr-only">Share of the Level 50 Value</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {#each growth as g (g.name)}
            <tr class="border-b border-border/50">
              <td class="py-2 pr-4">{g.name}</td>
              <td class="py-2 pr-4 text-muted-foreground">
                {formatStat(g.id, 1, { signed: true })} every {g.every} levels
              </td>
              <td class="py-2 pr-4 text-right font-medium tabular-nums">
                {formatStat(g.id, g.atLevel, { signed: true })}
              </td>
              <td class="hidden py-2 sm:table-cell">
                <div class="h-1.5 rounded-full bg-muted">
                  <div
                    class="h-1.5 rounded-full bg-sky-500"
                    style={`width:${(g.atLevel / growthMax) * 100}%`}
                  ></div>
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      <!-- Source: the export's pets.json — each resistance is base + per_level × (level − 1). -->
      {#each resistanceRows as r (r.label)}
        <p class="text-sm">
          {r.label}:
          <span class="font-medium tabular-nums">
            {formatStat(r.id, r.atLevel)}
          </span>
          at level {level}, {formatStat(r.id, r.per_level, { signed: true })} every
          level.
        </p>
      {/each}
      <!-- Source: server-scripts/Constitution.cs:GetPoisonResistBonus — Constitution adds 0.25 Poison Resist per point, rounded to nearest even. -->
      <p class="text-sm">
        Constitution adds {formatStat(
          "poison_resist",
          iround(multiplyF32(Math.floor(level / classDef.div.CON), 0.25)),
        )}
        Poison Resist to the base value at level {level}, before equipment.
      </p>

      <div class="grid gap-4 sm:grid-cols-2">
        <PageSection level={3} title="Skill Rank">
          {#snippet aside()}
            <a href="/mercenaries#skill-ranks" class="reference-link text-sm">
              How Skill Ranks Grow
            </a>
          {/snippet}
          <!-- Source: server-scripts/PetSkills.cs:RefreshSkillLevels — mercenary ranks use owner level and veteran points, cap at each skill's max, and have a minimum of 1 for Bards, Necromancers and Paladins. -->
          <p class="text-sm">
            Gains one rank per 5 character levels and per 10 total veteran
            points, up to each skill's maximum.
          </p>
        </PageSection>
        <PageSection level={3} title="Veteran Resource Bonuses">
          <!-- Source: server-scripts/Player.cs:UserCode_CmdBuyMercenary__Int32__Int64__String__Boolean,UserCode_CmdReloadMercenary__Int32__String__Boolean__String__String__String__String__String__Single__Single__Int32__MercenaryLoadouts__String__Int32__String__Int32__String__Int32__String__Int32__Boolean__Boolean__Boolean__Boolean__Boolean__Boolean; Health.cs:max; Mana.cs:max; Energy.cs:max; BardMercenarySkills.cs:MaximumCombatSongs — veteran points raise maximum Health and usable Mana but not maximum Rage or the Bard song limit. -->
          <div class="space-y-1 text-sm">
            <p>
              Your {veteran} total veteran points add about
              {formatNumber(veteranPools.health)} maximum Hit Points{veteranRaisesMana
                ? ` and ${formatNumber(veteranPools.mana)} maximum Mana`
                : ""} at level {level}.
            </p>
            {#if classDef.role === "energy"}
              <p class="text-muted-foreground">
                Total veteran points do not change maximum Rage.
              </p>
            {:else if cls === "Bard"}
              <p class="text-muted-foreground">
                Veteran points do not increase the Bard's combat-song limit.
              </p>
            {/if}
          </div>
        </PageSection>
      </div>

      <Alert variant="info">
        <TopicIcon topic="details" />
        <div>
          <p>
            Each total veteran point adds 1 to base Attack Power and Spell
            Power.
            <a href="/mercenaries#how-it-works" class="reference-link">
              Veteran Bonuses Shared by All Mercenaries
            </a>
          </p>
        </div>
      </Alert>
    </div>
  </PageSection>

  {#if pet.profile.companions.length > 0}
    {@const summon = pet.profile.companions[0]}
    <PageSection topic="pet" title="Companion" id="companion-title" boxed>
      <div class="space-y-4 text-sm">
        <!-- Source: server-scripts/NecromancerMercenarySummons.cs:NeedsCompanion,SummonCompanion; MercenarySummonSkill.cs:UsesReaper,GetPrefab — the mercenary keeps one companion, chosen by the player's level. -->
        <p>
          The mercenary uses
          <a href="/skills/{summon.skill_id}" class="reference-link">
            {summon.skill_name}
          </a>
          to keep one undead companion beside it. Your level decides which one.
        </p>
        <table class="w-full">
          <thead>
            <tr class="border-b text-left text-muted-foreground">
              <th class="py-2 pr-4 font-medium">Companion</th>
              <th class="py-2 font-medium">Your Level</th>
            </tr>
          </thead>
          <tbody>
            {#each pet.profile.companions as companion (companion.id)}
              {@const active =
                companion.form === "reaper"
                  ? level >= MERCENARY_REAPER_OWNER_LEVEL
                  : level < MERCENARY_REAPER_OWNER_LEVEL}
              <tr
                class="border-b border-border/50 {active
                  ? ''
                  : 'text-muted-foreground'}"
              >
                <td class="py-2 pr-4">
                  <a href={petHref(companion.id, false)} class="reference-link">
                    {companion.name}
                  </a>
                </td>
                <td class="py-2 tabular-nums">
                  {companion.form === "reaper"
                    ? `${MERCENARY_REAPER_OWNER_LEVEL} or higher`
                    : `Below ${MERCENARY_REAPER_OWNER_LEVEL}`}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
        <!-- Source: server-scripts/NecromancerMercenaryPet.cs:RefreshFromSummoner,GetDamageBonus,GetMagicDamageBonus,GetVeteranResistanceBonus,CanAttack; NecromancerMercenarySummons.cs:LateUpdate — the companion takes the player's level, gains 10% of the mercenary's Spell Power and up to 200 veteran points of bonuses, attacks the mercenary's target, and leaves when either dies. -->
        <ul class="list-disc space-y-1 pl-5">
          <li>
            Its level matches yours. It gains {formatPercent(
              MERCENARY_COMPANION_SPELL_POWER_SHARE,
              { decimals: 0 },
            )} of the mercenary's Spell Power as Attack Power and as Spell Power.
          </li>
          <li>
            Up to 200 of your total veteran points, each point adds 1% of its
            base Attack Power and Spell Power and 0.25% of each base resistance.
          </li>
          <li>
            It attacks only the mercenary's target while the companion and
            mercenary are both in aggressive stance.
          </li>
          <li>
            It disappears when the mercenary or you die. When it dies, the
            mercenary must wait the full summon cooldown before summoning
            another.
          </li>
        </ul>
      </div>
    </PageSection>
  {/if}
  {#if cls === "Bard"}
    {@const cadence = skillById("mercenary_final_cadence")}
    {@const strike = skillById("mercenary_bardic_strike")}
    {@const slash = skillById("mercenary_slash")}
    <PageSection topic="music" title="Songs" id="songs-title" boxed>
      <div class="space-y-4 text-sm">
        <p>
          The Bard starts and maintains its songs automatically, with two combat
          songs below level 40 and three from level 40.
        </p>
        <table class="w-full">
          <thead>
            <tr class="border-b text-left text-muted-foreground">
              <th class="py-2 pr-4 font-medium">Song</th>
              <th class="py-2 pr-4 font-medium">Plays</th>
              <th class="py-2 font-medium">From Level</th>
            </tr>
          </thead>
          <tbody>
            {#each SONG_ROLES as song (song.id)}
              {@const skill = skillById(song.id)}
              <tr
                class="border-b border-border/50 {level < song.from
                  ? 'text-muted-foreground'
                  : ''}"
              >
                <td class="py-2 pr-4">
                  <a href="/skills/{skill.id}" class="reference-link">
                    {skill.name}
                  </a>
                </td>
                <td class="py-2 pr-4">{song.when}</td>
                <td class="py-2 tabular-nums">{song.from}</td>
              </tr>
            {/each}
          </tbody>
        </table>
        <!-- Source: server-scripts/BardMercenarySkills.cs:MaximumCombatSongs,CanUseFinalCadence,NextAttackSkill -->
        <ul class="list-disc space-y-1 pl-5">
          <li>
            <a href="/skills/{cadence.id}" class="reference-link">
              {cadence.name}
            </a> needs level 50 and every combat song active.
          </li>
          <li>
            Its attack priority is {cadence.name}, then
            <a href="/skills/{strike.id}" class="reference-link">
              {strike.name}
            </a>, then
            <a href="/skills/{slash.id}" class="reference-link">
              {slash.name}
            </a>.
          </li>
          <li>
            Songs do not use Mana. Polyphony and song duration bonuses do not
            apply.
          </li>
        </ul>
      </div>
    </PageSection>
  {/if}

  {#if cls === "Paladin"}
    <PageSection topic="skill" title="Auras" id="auras-title" boxed>
      <div class="space-y-4 text-sm">
        <!-- Source: server-scripts/PaladinMercenarySkills.cs:LateUpdate,Pulse,selectedAura — the mercenary keeps its selected aura on the party without casting it, starting with Devotion. -->
        <p>
          The Paladin keeps one aura active and starts with Aura of Devotion.
          You choose which one.
        </p>
        <table class="w-full">
          <thead>
            <tr class="border-b text-left text-muted-foreground">
              <th class="py-2 pr-4 font-medium">Aura</th>
              <th class="py-2 font-medium">Effect</th>
            </tr>
          </thead>
          <tbody>
            {#each AURA_EFFECTS as aura (aura.id)}
              {@const skill = skillById(aura.id)}
              <tr class="border-b border-border/50">
                <td class="py-2 pr-4">
                  <a href="/skills/{skill.id}" class="reference-link">
                    {skill.name}
                  </a>
                </td>
                <td class="py-2">{aura.effect}</td>
              </tr>
            {/each}
          </tbody>
        </table>
        <!-- Source: server-scripts/UIEquipmentMercenary.cs:CreateAuraButton,RefreshAuras; PaladinMercenarySkills.cs:UserCode_CmdSelectAura__PaladinAuraKind,PreferenceKey,OnStartClient,UserCode_RpcAuraChanged__Skill — aura buttons, shared cooldown and a choice saved per character and mercenary name. -->
        <!-- Source: server-scripts/BardSongSkill.cs:CollectPartyInRange; PaladinAuraSkill.cs:Offer; the export's skills.json — each mercenary aura has a 12 yd range, a 10-second cooldown and no Mana cost; auras of one kind keep the stronger one. -->
        <ul class="list-disc space-y-1 pl-5">
          <li>
            Switch auras with the buttons at the bottom left of the Paladin's
            equipment window. After a switch, wait {requireLinearValue(
              skillById(AURA_EFFECTS[0].id).cooldown,
              "aura cooldown",
            ).base_value} seconds before the next one.
          </li>
          <li>
            The game remembers your choice for each mercenary on this computer.
            A renamed Paladin starts with Aura of Devotion again.
          </li>
          <li>
            The aura reaches you, your party, and everyone's mercenaries and
            companions within 12 yd of the Paladin. It costs no Mana.
          </li>
          <li>
            Two auras of the same kind do not add up. The stronger one stays.
            Different auras from two Paladins work together.
          </li>
        </ul>
      </div>
    </PageSection>
  {/if}

  {#if deathSave && deathSaveInfo}
    <PageSection topic="death" title="Death Save" id="death-save-title" boxed>
      <div class="space-y-4 text-sm">
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — a lethal hit on a Warrior or Rogue mercenary applies GameManager.invulWarriorSkill when the player is level 50+, the cooldown has elapsed, and the mercenary has enough Rage. -->
        <p>
          From level {DEATH_SAVE_MIN_LEVEL},
          <a href="/skills/{deathSave.id}" class="reference-link">
            {deathSave.name}
          </a>
          saves the mercenary from a lethal hit and briefly makes it invulnerable
          to attacks. It needs enough Rage and must be off cooldown.
        </p>
        {#if level < DEATH_SAVE_MIN_LEVEL}
          <Alert variant="warning">
            <TopicIcon topic="details" />
            <p>
              It works from level {DEATH_SAVE_MIN_LEVEL}. You are level
              {level}.
            </p>
          </Alert>
        {/if}
        <dl class="grid grid-cols-3 gap-3">
          {@render stat(
            "Invulnerable For",
            formatSeconds(deathSaveInfo.now.seconds),
          )}
          {@render stat(
            `${statName("rage")} Cost`,
            formatStat("rage", deathSaveInfo.now.rage),
          )}
          {@render stat("Cooldown", formatSeconds(deathSaveInfo.cooldown))}
        </dl>
        <table class="w-full text-left">
          <thead>
            <tr class="border-b">
              <th class="py-2">Total Veteran Points</th><th class="py-2">
                Duration
              </th><th class="py-2">Rage Cost</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b">
              <td class="py-2">0</td><td class="py-2">
                {formatSeconds(deathSaveInfo.low.seconds)}
              </td><td class="py-2">
                {formatStat("rage", deathSaveInfo.low.rage)}
              </td>
            </tr>
            <tr class="bg-muted/50">
              <td class="py-2">{MAX_VETERAN}</td><td class="py-2">
                {formatSeconds(deathSaveInfo.high.seconds)}
              </td><td class="py-2">
                {formatStat("rage", deathSaveInfo.high.rage)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </PageSection>
  {/if}

  <PageSection topic="equipment" title="Equipment" id="equipment-title" boxed>
    <div class="space-y-4 text-sm">
      <!-- Source: the export's equipment_slots.json — the mercenary prefab's MercenaryEquipment.slotInfo. -->
      <dl class="grid grid-cols-2 gap-3 md:grid-cols-4">
        {@render stat("Main Hand", slotName(mainHand.accepted_category))}
        {#if slot13}{@render stat(
            "Off-Hand",
            slotName(slot13.accepted_category),
          )}{/if}
      </dl>
      <p>
        <span class="text-muted-foreground">Other Slots:</span>
        {#each slotGroups as g, i (g.category)}{i > 0 ? " · " : ""}{slotName(
            g.category,
          )}{g.count > 1 ? ` ×${g.count}` : ""}{/each}
      </p>
      <!-- Source: server-scripts/EquipmentItem.cs:CanEquipMercenary,CanClassUse — the item must allow the mercenary's class, and the player must meet its level. -->
      <ul class="list-disc space-y-1 pl-5">
        <li>
          <a
            href="/classes/{pet.classLink.class_id}#equipment"
            class="reference-link"
          >
            {cls} gear
          </a> only.
        </li>
        <li>
          <a href="/mercenaries#equipment" class="reference-link">
            Shared Equipment Rules
          </a>
        </li>
        {#if slot13?.accepted_category === "Shield" || slot13?.accepted_category === "Instrument"}
          <!-- Source: server-scripts/EquipmentItem.cs:CanEquipMercenary — WeaponSword2H and WeaponWand2H block the off-hand shield or instrument; the export has no 2H wand. -->
          <li>
            You cannot equip a 2H Weapon with {slot13.accepted_category ===
            "Instrument"
              ? "an instrument"
              : "a shield"} in the off-hand.
          </li>
        {/if}
        {#if cls === "Paladin"}
          {@const judgment = skillById("mercenary_shield_of_judgment")}
          {@const vigil = skillById("mercenary_vigil_of_dawn")}
          <!-- Source: server-scripts/ScriptableSkill.cs:CheckWeapon; MercenaryEquipment.cs:CanUseShield; the export's skills.json — both skills require a shield, and a two-handed weapon or a broken shield blocks them. -->
          <li>
            It needs no equipped shield, but with a 2H Weapon or a broken shield
            it cannot use
            <a href="/skills/{judgment.id}" class="reference-link">
              {judgment.name}
            </a>
            or
            <a href="/skills/{vigil.id}" class="reference-link">
              {vigil.name}
            </a>.
          </li>
        {/if}
      </ul>
    </div>
  </PageSection>

  {#if pet.skills.length > 0}
    <PageSection topic="skill" title="Skills ({pet.skills.length})">
      <div class="space-y-3">
        {#if disarmsTraps}
          <Alert variant="info">
            <TopicIcon topic="details" />
            <p>
              Besides these skills, it disarms traps near you automatically.
              <a href="/traps" class="reference-link"> Traps </a>
            </p>
          </Alert>
        {/if}
        {#if pet.skills.some((skill) => skill.id === "mercenary_purifying_winds")}
          <p>
            At level 40, the Ranger learns <a
              class="reference-link"
              href="/skills/mercenary_purifying_winds"
            >
              Purifying Winds
            </a> to cleanse nearby allies of fire and cold debuffs.
          </p>
        {/if}
        {#if cls === "Paladin"}
          {@const vigil = skillById("mercenary_vigil_of_dawn")}
          <!-- Source: server-scripts/PaladinMercenarySkills.cs:NextBuffSkill — Vigil of Dawn needs 80% Health or less and a targeted monster that targets the Paladin. -->
          <p>
            The Paladin uses <a
              class="reference-link"
              href="/skills/{vigil.id}"
            >
              {vigil.name}
            </a> at 80% Hit Points or less while the monster it fights is attacking
            it.
          </p>
          {#if pet.emergency_heal}
            <!-- Source: server-scripts/PaladinMercenarySkills.cs:TryEmergencyHeal; server-scripts/Health.cs:ApplyDamage; server-scripts/PaladinMercySkill.cs:EmpoweredMercenaryHeal — damage that leaves at most 30% Health triggers the heal at its highest rank, 50% stronger, if the owner is level 50, the Mana is there and the heal leaves the mercenary alive. -->
            <p>
              From your level {DEATH_SAVE_MIN_LEVEL}, it also heals itself with
              <a
                class="reference-link"
                href="/skills/{pet.emergency_heal.skill_id}"
              >
                {pet.emergency_heal.skill_name}
              </a>
              when damage leaves it at 30% Hit Points or less, once every {formatSeconds(
                pet.emergency_heal.cooldown,
              )}. The heal costs {formatNumber(pet.emergency_heal.mana_cost)}
              Mana and is 50% stronger than the skill at its highest rank. It can
              also save the Paladin from a hit that would kill it, if the heal is
              large enough.
            </p>
          {/if}
        {/if}
        <PetSkillsTable skills={pet.skills} urlKey="pet-{pet.id}-skills" />
      </div>
    </PageSection>
  {/if}

  {#if pet.recruiters.length > 0}
    <PageSection topic="place" title="Recruited At">
      {#snippet aside()}
        <a href="/mercenaries#how-it-works" class="reference-link text-sm">
          Hiring, Commands, and Resurrection
        </a>
      {/snippet}
      {#snippet description()}
        <!-- Source: server-scripts/Npc.cs:InteractNpc — recruiters serve players from level 10. -->
        Hire this class at any recruiter from level 10.
      {/snippet}
      <RecruiterTable
        recruiters={pet.recruiters}
        {cls}
        urlKey="pet-{pet.id}-recruited-at"
      />
    </PageSection>
  {/if}
</PageFrame>
