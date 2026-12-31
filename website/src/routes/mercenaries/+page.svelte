<script lang="ts">
  import SectionHeading from "#lib/components/page/SectionHeading.svelte";
  import TopicTile from "#lib/icons/TopicTile.svelte";
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import GameBugNote from "#lib/components/GameBugNote.svelte";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import { formatNumber } from "#lib/utils/format.ts";
  import {
    EQUIPMENT_TEMPLATE_COSTS,
    MERCENARY_EQUIPMENT_TEMPLATES,
  } from "#lib/data/equipment-templates.ts";
  import { statName } from "#lib/stats.ts";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import MercenaryNav from "#lib/components/MercenaryNav.svelte";
  import RecruiterTable from "#lib/components/RecruiterTable.svelte";
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import { Alert } from "#lib/components/ui/alert/index.ts";
  import Calculation from "#lib/components/Calculation.svelte";
  import {
    mercenaryPrice,
    mercenaryRank,
  } from "#lib/calculation/mercenaries.ts";
  import { TOTAL_VETERAN_POINTS_NOTE } from "#lib/calculation/inputs.ts";
  import { buildCollectionPage } from "#lib/seo/jsonld.ts";
  import {
    CLASSES,
    DEATH_SAVE_MIN_LEVEL,
    MAX_HIRED,
    MAX_PARTY,
    MERC_MIN_LEVEL,
    activeMercenaryLimit,
    mercenaryResource,
  } from "#lib/utils/merc-stats.ts";
  import { petHref } from "#lib/utils/pets.ts";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import Check from "@lucide/svelte/icons/check";

  let { data } = $props();

  const link = "reference-link";
  const mercenaryTemplateCosts = EQUIPMENT_TEMPLATE_COSTS.slice(
    0,
    MERCENARY_EQUIPMENT_TEMPLATES,
  );
  const rankCalculation = mercenaryRank();
  // The roster section defines the total once for all calculations on this page.
  delete rankCalculation.note;

  const collectionNode = $derived(
    buildCollectionPage({
      path: "/mercenaries",
      name: "Mercenaries - Ancient Kingdoms Compendium",
      description: `The ${formatNumber(data.mercenaries.length)} hireable mercenary classes in Ancient Kingdoms, compared.`,
      items: data.mercenaries.map((m) => ({
        name: m.name,
        path: petHref(m.id, true),
      })),
    }),
  );

  const recruiterCount = $derived(
    new Set(data.recruiters.map((r) => r.npc_id)).size,
  );

  const ATTRIBUTES = [
    ["STR", "strength"],
    ["DEX", "dexterity"],
    ["CON", "constitution"],
    ["INT", "intelligence"],
    ["WIS", "wisdom"],
    ["CHA", "charisma"],
  ] as const;

  const rows = $derived(
    data.mercenaries.map((m) => {
      const cls = m.type_monster;
      const def = CLASSES[cls];
      if (!def) throw new Error(`No growth data for mercenary class ${cls}`);
      const fastest = ATTRIBUTES.filter(([key]) => def.div[key] === 2).map(
        ([, id]) => statName(id),
      );
      return {
        ...m,
        resource: mercenaryResource(cls),
        fastest,
      };
    }),
  );

  const deathSaveClasses = $derived(rows.filter((r) => r.hasDeathSave));

  const resourceClass: Record<string, string> = {
    rage: "text-stat-atk",
    mana: "text-stat-mana",
    Songs: "text-foreground",
  };

  const LIMIT_STEPS = [10, 20, 30, 40].map((level) => ({
    level,
    limit: activeMercenaryLimit(level),
  }));
</script>

{#snippet mark(yes: boolean)}
  {#if yes}
    <Check
      class="inline-block h-4 w-4 align-middle text-positive"
      aria-label="Yes"
    />
  {:else}
    <span class="text-muted-foreground" aria-label="No">—</span>
  {/if}
{/snippet}

<Seo
  title="Mercenaries - Ancient Kingdoms"
  description={`Compare the ${formatNumber(data.mercenaries.length)} mercenary classes in Ancient Kingdoms. Learn how hiring, party limits, growth, stance, and resurrection work, and find every recruiter.`}
  path="/mercenaries"
/>

<JsonLd node={collectionNode} />

<div class="container mx-auto max-w-6xl space-y-10 px-4 py-6 sm:px-8 sm:py-8">
  <div class="space-y-4">
    <Breadcrumb
      items={[{ label: "Home", href: "/" }, { label: "Mercenaries" }]}
    />
  </div>

  <section class="rounded-lg border p-6 md:p-8">
    <div class="flex flex-wrap items-start gap-4">
      <div class="rounded-lg bg-teal-500/10 p-3">
        <TopicIcon topic="mercenary" class="h-7 w-7" />
      </div>
      <div class="min-w-0 flex-1">
        <h1 class="text-3xl font-bold">Mercenaries</h1>
        <p class="mt-2 max-w-3xl text-muted-foreground">
          You can hire mercenaries to fight in your party, and they level up
          with you. Not sure which to hire? See
          <a href="/guides/choosing-mercenaries" class={link}>
            Choosing Mercenaries
          </a>.
        </p>
      </div>
    </div>

    <!-- Source: server-scripts/Npc.cs:InteractNpc, UIMercenaries.cs:Update,ButtonSummonMercenary — isRecruiterMercenaries needs level 10, one to four mercenaries can be active by level, and ten can be hired. -->
    <div class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold tabular-nums">
          {formatNumber(data.mercenaries.length)}
        </div>
        <div class="text-sm text-muted-foreground">Classes</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold tabular-nums">
          {formatNumber(recruiterCount)}
        </div>
        <div class="text-sm text-muted-foreground">Recruiters</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold tabular-nums">{MERC_MIN_LEVEL}</div>
        <div class="text-sm text-muted-foreground">Level to Hire</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold tabular-nums">
          {activeMercenaryLimit(40)}
        </div>
        <div class="text-sm text-muted-foreground">Active at Level 40</div>
      </div>
      <div class="rounded-lg border p-4">
        <div class="text-2xl font-semibold tabular-nums">{MAX_HIRED}</div>
        <div class="text-sm text-muted-foreground">Hired at Most</div>
      </div>
    </div>
  </section>

  <MercenaryNav mercenaries={data.links} current="overview" />

  <section id="classes" class="space-y-4">
    <div>
      <SectionHeading topic="class">Compare the Classes</SectionHeading>
      <p class="mt-1 text-sm text-muted-foreground">
        Every recruiter hires every class.
      </p>
    </div>
    <ScrollRegion label="Mercenary Class Comparison" class="rounded-lg border">
      <table class="w-full min-w-[560px] text-sm">
        <thead>
          <tr class="border-b text-left text-muted-foreground">
            <th class="px-4 py-2.5 font-medium">Class</th>
            <th class="px-4 py-2.5 font-medium">Resource</th>
            <th class="px-4 py-2.5 text-center font-medium">Heals</th>
            <th class="px-4 py-2.5 text-center font-medium">Buffs</th>
            <th class="px-4 py-2.5 text-center font-medium">Death Save</th>
            <th class="px-4 py-2.5 font-medium">Grows Fastest</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as row (row.id)}
            <tr class="border-b last:border-0 hover:bg-muted/30">
              <td class="px-4 py-2.5 font-medium">
                <EntityLink
                  href={petHref(row.id, true)}
                  name={row.type_monster}
                  domain="class"
                  entityId={row.type_monster.toLowerCase()}
                  imageKind="icon"
                  imageAvailable={row.class_icon}
                  variant="reference"
                  fallback="mercenary"
                  size={28}
                />
              </td>
              <td class="px-4 py-2.5 font-medium {resourceClass[row.resource]}">
                {row.resource === "Songs"
                  ? row.resource
                  : statName(row.resource)}
              </td>
              <!-- Source: server-scripts/Pet.cs:UpdateServer_IDLE,TryQueueHealSkill,TryQueueCleanseSkill — hasHeals and hasBuffs switch on the pet AI heal and buff checks. -->
              <td class="px-4 py-2.5 text-center">
                {@render mark(row.has_heals)}
              </td>
              <td class="px-4 py-2.5 text-center">
                {#if row.type_monster === "Bard"}
                  <!-- Source: server-scripts/BardMercenarySkills.cs:LateUpdate,RefreshAura — Bard songs buff allies outside the pet buff AI. -->
                  <a href="{petHref(row.id, true)}#songs-title" class={link}>
                    Songs
                  </a>
                {:else if row.type_monster === "Paladin"}
                  <!-- Source: server-scripts/PaladinMercenarySkills.cs:LateUpdate,Pulse,NextBuffSkill — auras buff the party outside the pet buff AI, which casts only the Paladin's own Vigil of Dawn. -->
                  <a href="{petHref(row.id, true)}#auras-title" class={link}>
                    Auras
                  </a>
                {:else}
                  {@render mark(row.has_buffs)}
                {/if}
              </td>
              <td class="px-4 py-2.5 text-center">
                {#if row.hasDeathSave}
                  <a
                    href="{petHref(row.id, true)}#death-save-title"
                    class="inline-flex align-middle"
                    aria-label="{row.type_monster} death save"
                  >
                    <Check class="h-4 w-4 text-positive" />
                  </a>
                {:else}
                  {@render mark(false)}
                {/if}
              </td>
              <td class="px-4 py-2.5">{row.fastest.join(", ")}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </ScrollRegion>
  </section>

  <section id="growth" class="space-y-4">
    <div>
      <SectionHeading topic="gain">Attribute Growth</SectionHeading>
      <!-- Source: server-scripts/Player.cs:UpdateMercStatsByLevel — each attribute gains 1 at every multiple of its class interval. -->
      <p class="mt-1 text-sm text-muted-foreground">
        Each table value is the number of levels a mercenary needs to gain +1 in
        that attribute.
      </p>
    </div>
    <ScrollRegion label="Attribute Growth by Class" class="rounded-lg border">
      <table class="w-full min-w-[640px] text-sm">
        <thead>
          <tr class="border-b text-muted-foreground">
            <th class="px-4 py-2.5 text-left font-medium">Class</th>
            {#each ATTRIBUTES as [, id] (id)}
              <th class="px-4 py-2.5 text-right font-medium">{statName(id)}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each rows as row (row.id)}
            <tr class="border-b last:border-0 hover:bg-muted/30">
              <td class="px-4 py-2.5 font-medium">
                <EntityLink
                  href={petHref(row.id, true)}
                  name={row.type_monster}
                  domain="class"
                  entityId={row.type_monster.toLowerCase()}
                  imageKind="icon"
                  imageAvailable={row.class_icon}
                  variant="reference"
                  fallback="mercenary"
                  size={28}
                />
              </td>
              {#each ATTRIBUTES as [key] (key)}
                {@const every = CLASSES[row.type_monster].div[key]}
                <td
                  class="px-4 py-2.5 text-right tabular-nums {every === 2
                    ? 'font-semibold text-foreground'
                    : 'text-muted-foreground'}"
                >
                  {every}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </ScrollRegion>
    <!-- Source: the export's pets.json — every mercenary prefab has 1 + 1 per level in each resistance. -->
    <p class="text-sm text-muted-foreground">
      Every class also gains +1 to each resistance every level.
    </p>
  </section>

  <section id="how-it-works" class="rounded-lg border p-5">
    <SectionHeading topic="mechanics">How Mercenaries Work</SectionHeading>

    <div class="mt-4 divide-y">
      <div
        id="roster"
        class="grid grid-cols-1 gap-3 py-4 first:pt-0 md:grid-cols-[2rem_1fr]"
      >
        <div class="text-sm text-muted-foreground">1</div>
        <div>
          <div>
            Hire a mercenary at a <a href="#recruiters" class={link}>
              recruiter
            </a>.
          </div>
          <div class="mt-1 space-y-2 text-sm leading-6 text-muted-foreground">
            <!-- Source: server-scripts/Npc.cs:InteractNpc, UIMercenaries.cs:CalculatePriceMercenaryLevel, Charisma.cs:GetDiscountPurchaseBonus, UINpcTrading.cs:CalculatePurchaseItemPrice, Utils.cs:GetRandomChar — isRecruiterMercenaries needs level 10, Charisma discounts the level price, and the recruiter preference picks a race the class allows. -->
            <p>
              Recruiters serve you from level {MERC_MIN_LEVEL}. Hiring costs
              more as your level and veteran points rise. Charisma lowers the
              price. For a particular race, choose a recruiter that prefers it
              and check that your class allows it.
              <a href="/mechanics/mercenary-stats" class={link}>
                Compare races and hiring odds
              </a>.
            </p>
            <Calculation calculation={mercenaryPrice()} />
            <p id="total-veteran-points">
              {TOTAL_VETERAN_POINTS_NOTE}
            </p>
            <SeeAlso
              links={[
                {
                  href: "/mechanics/experience#veteran-points",
                  label: "Veteran Points",
                },
              ]}
            />
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">2</div>
        <div>
          <div>Summon it into your party.</div>
          <div class="mt-1 space-y-2 text-sm leading-6 text-muted-foreground">
            <!-- Source: server-scripts/UIMercenaries.cs:Update,ButtonSummonMercenary, Player.cs:UserCode_CmdBuyMercenary__Int32__Int64__String__Boolean,UserCode_CmdReloadMercenary__Int32__String__Boolean__String__String__String__String__String__Single__Single__Int32__MercenaryLoadouts__String__Int32__String__Int32__String__Int32__String__Int32__Boolean__Boolean__Boolean__Boolean__Boolean__Boolean — ten hired mercenaries, one to four active by level, and at most five party members. -->
            <p>
              <span class="block">
                You can keep up to {MAX_HIRED} hired mercenaries.
              </span>
              <span class="block">
                Your level sets how many of them can be active:
              </span>
            </p>
            <ul class="flex flex-wrap gap-2">
              {#each LIMIT_STEPS as step (step.level)}
                <li
                  class="rounded-md border px-2.5 py-1 text-sm tabular-nums text-foreground"
                >
                  Level {step.level}+ · {step.limit} active
                </li>
              {/each}
            </ul>
            <p>
              A party holds at most {MAX_PARTY} members, including active mercenaries.
              Make room before summoning one.
            </p>
          </div>
        </div>
      </div>
      <!-- Source: server-scripts/UITarget.cs:Update; UIEquipmentMercenary.cs:CanDisband; UIMercenaries.cs:OnRecallClicked,OnRenameClicked,OnDeleteClicked; Player.cs:UserCode_CmdDismissMercenary__String — dismissal sends a mercenary to the roster, recall rejects dead mercenaries, and deletion checks equipped gear. -->
      <div class="grid grid-cols-1 gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">3</div>
        <div>
          <div>Manage your roster.</div>
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            <span class="block">
              Dismissing a mercenary sends it back to your roster.
            </span>
            <span class="block">
              A dead mercenary must be resurrected before you can summon it
              again.
            </span>
            <span class="block">
              Dismiss an active mercenary before renaming it.
            </span>
            <span class="block">
              Remove the mercenary's equipped gear before permanently deleting
              it.
            </span>
            <span class="block">
              Retrieve supplies before deletion if you want to keep them.
            </span>
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">4</div>
        <div>
          <div>Your mercenaries match your level.</div>
          <div class="mt-1 space-y-2 text-sm leading-6 text-muted-foreground">
            <!-- Source: server-scripts/Player.cs:UpdateMercStatsByLevel,LevelUpMercenaries,UserCode_CmdReloadMercenary__Int32__String__Boolean__String__String__String__String__String__Single__Single__Int32__MercenaryLoadouts__String__Int32__String__Int32__String__Int32__String__Int32__Boolean__Boolean__Boolean__Boolean__Boolean__Boolean; PetSkills.cs:RefreshSkillLevels; Health.cs:MaxBeforeRealmScaling; Mana.cs:max; Energy.cs:max; BardMercenarySkills.cs:MaximumCombatSongs — veteran points increase maximum Health and usable Mana, but not maximum Rage or the Bard song limit. -->
            <p>
              <span class="block">
                Each Veteran Level adds 0.25% of base Hit Points to your
                mercenary's maximum Hit Points. Mercenaries who use Mana also
                gain 0.25% of their base Mana per Veteran Level.
              </span>
              <span class="block">
                Your Veteran Level doesn't change how many songs a Bard can keep
                active.
              </span>
            </p>
            <GameBugNote id="mercenary-energy" />
            <!-- Source: server-scripts/PetSkills.cs:RefreshSkillLevels — Bard, Necromancer and Paladin skill ranks have a minimum of 1, and every skill has its own maximum rank. -->
            <div id="skill-ranks">
              <Calculation calculation={rankCalculation} />
              <p class="mt-2 text-muted-foreground">
                Find Max. Rank in the Skills table on each
                <a href="#classes" class={link}>mercenary class page</a>.
              </p>
            </div>
            <p>
              <a href={petHref("bard_mercenary", true)} class={link}>
                Bard Songs and Level Unlocks
              </a>
            </p>
            <Alert variant="info">
              <TopicIcon topic="details" />
              <div>
                <!-- Source: server-scripts/Player.cs:UserCode_CmdBuyMercenary__Int32__Int64__String__Boolean,UserCode_CmdReloadMercenary__Int32__String__Boolean__String__String__String__String__String__Single__Single__Int32__MercenaryLoadouts__String__Int32__String__Int32__String__Int32__String__Int32__Boolean__Boolean__Boolean__Boolean__Boolean__Boolean — hiring and resummoning add total veteran points to both base damage values after restoring the shared hire roll, including zero. -->
                <p class="font-medium">Veteran Attack Power and Spell Power</p>
                <p>
                  Each Veteran Level gives your mercenary 1 base Attack Power
                  and 1 base Spell Power.
                </p>
              </div>
            </Alert>
            <SeeAlso links={[{ href: "#growth", label: "Attribute Growth" }]} />
          </div>
        </div>
      </div>

      <div
        id="commands"
        class="grid grid-cols-1 gap-3 py-4 md:grid-cols-[2rem_1fr]"
      >
        <div class="text-sm text-muted-foreground">5</div>
        <div class="space-y-3">
          <div>Give it orders.</div>
          <!-- Source: server-scripts/GameManager.cs:OnMercenaryHoldPositionKeyPressed,OnMercenaryAttackKeyPressed,OnMercenaryStanceKeyPressed; Player.cs:UserCode_CmdSetHoldPositionPets__Boolean — group orders affect combat pets too, while the delay for the others requires a Warrior or Paladin mercenary. -->
          <p class="text-sm leading-6 text-muted-foreground">
            These orders apply to your mercenaries and combat companion.
          </p>
          <!-- Source: server-scripts/Pet.cs:TryReacquireCombatTarget,UpdateServer_IDLE,UserCode_CmdSetAggresiveStance__Boolean__NetworkConnectionToClient; PetSkills.cs:NextBuffSkill — aggression gates attacks, while defensive stance clears a hostile action but retains support. -->
          <!-- Source: server-scripts/GameManager.cs:OnMercenaryHoldPositionKeyPressed,OnMercenaryAttackKeyPressed,AttackDelayMercs,OnMercenaryStanceKeyPressed; Player.cs:UserCode_CmdSetHoldPositionPets__Boolean; Pet.cs:ComeHereNow,UserCode_CmdAttackTarget__NetworkIdentity__NetworkConnectionToClient — group toggles, tank-first attack order, and movement commands. -->
          <ScrollRegion label="Mercenary Orders">
            <table class="w-full min-w-[36rem] text-left text-sm leading-6">
              <thead class="border-b text-foreground">
                <tr>
                  <th class="py-2 pr-5">Order</th><th class="py-2">Effect</th>
                </tr>
              </thead>
              <tbody class="text-muted-foreground">
                <tr class="border-b">
                  <th class="py-2 pr-5 font-medium text-foreground">
                    Aggressive
                  </th><td class="py-2">
                    <span class="block">
                      Your mercenaries and companion attack the enemies you are
                      fighting.
                    </span><span class="block">They still heal and buff.</span>
                  </td>
                </tr>
                <!-- Source: server-scripts/Pet.cs:EventFollowOwner,CanHealFromHere,IsFollowingRetreat,TryFollowRetreatingOwner — a defensive mercenary follows beyond 7 units also in combat; a defensive healer stays while it can heal the ally that an enemy attacks, until its owner moves away from that enemy. -->
                <tr class="border-b">
                  <th class="py-2 pr-5 font-medium text-foreground">
                    Defensive
                  </th><td class="py-2">
                    <span class="block">
                      Stop attacking but continue healing and buffing.
                    </span><span class="block">
                      Mercenaries follow you once you are more than 7 yd away,
                      even during a fight.
                    </span><span class="block">
                      A Cleric or Druid stays in place while it can heal the
                      ally under attack. It follows when you back away from the
                      enemy.
                    </span>
                  </td>
                </tr>
                <!-- Source: server-scripts/Player.cs:SetMercenaryStance — a group order is kept only for the session, while an order to one mercenary is saved. -->
                <tr class="border-b">
                  <th class="py-2 pr-5 font-medium text-foreground">
                    Group Stance
                  </th><td class="py-2">
                    <span class="block">
                      Switch everyone to defensive stance if anyone is
                      aggressive. Otherwise, switch everyone to aggressive.
                    </span><span class="block">
                      This lasts until you log out. A stance you set on one
                      mercenary is saved.
                    </span>
                  </td>
                </tr>
                <tr class="border-b">
                  <th class="py-2 pr-5 font-medium text-foreground">
                    Group Attack
                  </th><td class="py-2">
                    <span class="block">
                      A Warrior or Paladin mercenary attacks first.
                    </span><span class="block">
                      Other aggressive mercenaries and your companion join 1.5
                      seconds later. Everyone attacks a <a
                        href="/monsters/spectral_goblet"
                        class={link}
                      >
                        Spectral Goblet
                      </a> at once.
                    </span><span class="block">
                      A defensive mercenary or companion takes the target but
                      waits until you make it aggressive.
                    </span>
                  </td>
                </tr>
                <!-- Source: server-scripts/Pet.cs:UserCode_CmdAttackTarget__NetworkIdentity__NetworkConnectionToClient — individual orders break the target's enchanted sleep; an aggressive mercenary finishes a heal, cleanse, buff or area taunt first. -->
                <!-- Source: server-scripts/Pet.cs:TryResumeOrderedAttack — it then returns to the ordered target. -->
                <tr class="border-b">
                  <th class="py-2 pr-5 font-medium text-foreground">
                    Individual Attack
                  </th><td class="py-2">
                    <span class="block">
                      In aggressive stance, the selected mercenary or companion
                      attacks your target and stops holding position.
                    </span><span class="block">
                      An aggressive mercenary finishes a heal, buff or area
                      taunt first. The order interrupts any other action.
                    </span><span class="block">
                      An aggressive mercenary returns to this target after it
                      heals, buffs or dodges.
                    </span><span class="block">
                      It ends <a href="/mechanics/combat#sleep" class={link}>
                        Sleep
                      </a> on the target.
                    </span>
                  </td>
                </tr>
                <tr class="border-b">
                  <th class="py-2 pr-5 font-medium text-foreground">
                    Hold Position
                  </th><td class="py-2">
                    <span class="block">
                      Mercenaries and companions stay in place until you order
                      Follow or an attack.
                    </span>
                  </td>
                </tr>
                <tr class="border-b">
                  <th class="py-2 pr-5 font-medium text-foreground">
                    Follow
                  </th><td class="py-2">
                    <span class="block">
                      Mercenaries and companions return to you and stop holding
                      position.
                    </span>
                  </td>
                </tr>
                <tr>
                  <th class="py-2 pr-5 font-medium text-foreground">
                    Come Here
                  </th><td class="py-2">
                    <span class="block">
                      The selected mercenary or companion drops its target,
                      stops casting, and moves next to you.
                    </span><span class="block">
                      The order does not work while it is feared, stunned, or
                      rooted.
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </ScrollRegion>
          <!-- Source: server-scripts/SkillbarMacroCommand.cs:TryParseCompanionOrder; server-scripts/UISkillbar.cs:ExecuteCompanionMacro — macros send attack, stance, hold and follow orders to named mercenaries, all of them, or the combat pet. -->
          <p class="text-sm leading-6 text-muted-foreground">
            <a href="/mechanics/character#macros" class={link}>
              Skillbar macros
            </a>
            can give these orders to one mercenary by name, to all of them, or to
            your companion.
          </p>
        </div>
      </div>

      <div
        id="resurrection"
        class="grid grid-cols-1 gap-3 py-4 md:grid-cols-[2rem_1fr]"
      >
        <div class="text-sm text-muted-foreground">6</div>
        <div>
          <div>If it dies, resurrect it.</div>
          <div class="mt-1 space-y-2 text-sm leading-6 text-muted-foreground">
            <!-- Source: server-scripts/Pet.cs:OnDeath,UpdateServer_DEAD, Combat.cs:DealDamageAt -->
            <p>
              <span class="block">The corpse stays for 5 minutes.</span>
              {#if deathSaveClasses.length > 0}
                <span class="block">
                  From level {DEATH_SAVE_MIN_LEVEL},
                  {#each deathSaveClasses as c, i (c.id)}{i > 0
                      ? " and "
                      : ""}<a
                      href="{petHref(c.id, true)}#death-save-title"
                      class={link}
                    >
                      {c.type_monster}
                    </a>{/each} mercenaries can survive a hit that would kill them.
                </span>
              {/if}
            </p>
            <!-- Source: server-scripts/TargetHealSkill.cs:Apply, Player.cs:ResurrectMercenaryNearOwner,UserCode_CmdResurrectMerc__String__Int64,ProcessMercenariesOnPlayerRespawn,UserCode_CmdReloadMercenary__Int32__String__Boolean__String__String__String__String__String__Single__Single__Int32__MercenaryLoadouts__String__Int32__String__Int32__String__Int32__String__Int32__Boolean__Boolean__Boolean__Boolean__Boolean__Boolean — a resurrection leaves health.current at 10% of the maximum. -->
            <ScrollRegion label="Mercenary Recovery Methods">
              <table class="text-sm">
                <thead>
                  <tr class="text-left">
                    <th class="py-1.5 pr-6 font-medium text-foreground">
                      Recovery Method
                    </th>
                    <th class="py-1.5 pr-6 font-medium text-foreground">
                      When
                    </th>
                    <th class="py-1.5 font-medium text-foreground">
                      Maximum Hit Points Restored
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr class="border-t">
                    <td class="py-1.5 pr-6 text-foreground">
                      A resurrect skill or scroll
                    </td>
                    <td class="py-1.5 pr-6">While the corpse stays</td>
                    <td class="py-1.5">10%</td>
                  </tr>
                  <tr class="border-t">
                    <td class="py-1.5 pr-6 text-foreground">
                      A recruiter, for a fee
                    </td>
                    <td class="py-1.5 pr-6">At any time</td>
                    <td class="py-1.5">
                      10%, or full at the next summon if the corpse is gone
                    </td>
                  </tr>
                  <tr class="border-t">
                    <td class="py-1.5 pr-6 text-foreground">
                      Your respawn, for a fee each
                    </td>
                    <td class="py-1.5 pr-6">When you respawn</td>
                    <td class="py-1.5">10%</td>
                  </tr>
                </tbody>
              </table>
            </ScrollRegion>
            <!-- Source: server-scripts/UIMercenaries.cs:OnResurrectClicked,ResurrectAll — recruiter resurrection handles one dead mercenary or all dead roster members, charging the full combined fee. -->
            <p>
              <span class="block">
                A recruiter can resurrect one dead mercenary or all dead
                mercenaries in your roster.
              </span>
              <span class="block">
                Resurrecting all requires enough gold for the complete group.
              </span>
            </p>
            <!-- Source: server-scripts/Player.cs:GetMercenaryResurrectionPrice -->
            <Calculation calculation={mercenaryPrice(true)} />
            <!-- Source: server-scripts/UsableItem.cs:CanUse — CanUse refuses an item below its minLevel. -->
            <!-- Source: the export's items.json — scroll_of_resurrection has level_required 30. -->
            <!-- Source: server-scripts/Pet.cs:IsMercenaryHealSkill,IsMercenaryTargetHealSkill — mercenary healing AI skips resurrection skills. -->
            <p>
              <span class="block">
                A <a href="/items/scroll_of_resurrection" class={link}>
                  Scroll of Resurrection
                </a> requires level 30.
              </span>
              <span class="block">
                Healer mercenaries do not cast resurrection automatically.
              </span>
            </p>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 py-4 md:grid-cols-[2rem_1fr]">
        <div class="text-sm text-muted-foreground">7</div>
        <div>
          <div>If you die, your mercenaries leave.</div>
          <!-- Source: server-scripts/Player.cs:DestroyLivingMercenariesOnOwnerDeath,ReloadSummonedMercenaries,UserCode_CmdResurrect__Int32__Single__Single__NetworkIdentity, UIRespawn.cs:Respawn, Player.cs:ProcessMercenariesOnPlayerRespawn,UserCode_TargetRpcCompleteMercenaryPlayerRespawn__List_00601__Int64__Int32__Boolean — a respawn and a resurrection both run ReloadSummonedMercenaries. -->
          <p class="mt-1 text-sm leading-6 text-muted-foreground">
            <span class="block">
              Living mercenaries return when you respawn or when someone
              resurrects you.
            </span>
            <span class="block">
              When you respawn, you pay the resurrection fee for each dead
              summoned mercenary, up to 4.
            </span>
            <span class="block">
              If you cannot pay for all dead summoned mercenaries, none of the
              dead ones return.
            </span>
            <!-- Source: server-scripts/UIRespawn.cs:Respawn,Update — the paid mercenary return is available only through non-Hardcore respawn. -->
            <span class="block">
              <a href="/mechanics/world#game-modes" class={link}>
                Hardcore characters
              </a>
              cannot respawn.
            </span>
          </p>
        </div>
      </div>
    </div>
  </section>

  <section id="equipment" class="space-y-4 rounded-lg border p-5">
    <SectionHeading topic="equipment">Equipping a Mercenary</SectionHeading>
    <!-- Source: server-scripts/UITarget.cs:Update; EquipmentItem.cs:CanEquipMercenary; MercenaryEquipment.cs:slotInfo — the target-panel helmet icon opens equipment, with owner-level, class, slot, and two-handed checks. -->
    <p class="text-sm leading-6 text-muted-foreground">
      <span class="block">
        Open the selected mercenary's equipment with the helmet icon.
      </span>
      <span class="block">
        Each item must fit its slot and the mercenary's class.
      </span>
      <span class="block">Your level must meet its level requirement.</span>
      <span class="block">
        With a two-handed weapon in the main hand, the off-hand cannot hold a
        shield or instrument.
      </span>
    </p>
    <!-- Source: server-scripts/MercenaryEquipment.cs:MaxEquipmentTemplates,UserCode_CmdSelectMercenaryTemplate__Int32__Boolean,ExchangeWithStorage,InheritEmptySlots; PlayerEquipment.cs:GetEquipmentTemplateUnlockPrice — a mercenary unlocks up to three templates at the player prices, a new template copies the current gear, each template's gear stays stored on the mercenary, and switching fills empty slots with compatible gear from the current template. -->
    <p class="text-sm leading-6 text-muted-foreground">
      <span class="block">
        Each mercenary can keep up to three
        <a href="/mechanics/inventory#equipment-templates" class={link}>
          equipment templates
        </a>.
      </span>
      <span class="block">
        The second costs {formatNumber(mercenaryTemplateCosts[1])} gold and the third
        {formatNumber(mercenaryTemplateCosts[2])} gold.
      </span>
      <span class="block">
        A new template starts with the mercenary's current gear.
      </span>
      <span class="block">
        Each template keeps its gear on the mercenary, so switching does not use
        your bags.
      </span>
      <span class="block">
        Switching fills the new template's empty slots with compatible gear from
        the current template.
      </span>
    </p>
    <!-- Source: server-scripts/Pet.cs:OnDeath; Combat.cs:DealDamageAt — OnDeath changes no durability. Only an armor-breaking hit lowers it, with DecreaseDurability on one of the mercenary's slots. -->
    <p class="text-sm leading-6 text-muted-foreground">
      Gear stays equipped when the mercenary dies. Death does not lower its
      durability.
    </p>
    <!-- Source: server-scripts/MercenaryEquipment.cs:OnEquipmentChanged,AdjustItemAttributes,AdjustSetThreshold,ApplyActiveArmorSetAttributeBonuses,CountActiveSetPieces,ModifyEquipmentAttributes — only durable items and augments grant attributes; three active matching pieces give attribute bonuses, with no five-piece skill bonus. -->
    <p class="text-sm leading-6 text-muted-foreground">
      <span class="block">
        Equipment and augments increase a mercenary's attributes.
      </span>
      <span class="block">
        Three matching, unbroken <a
          href="/mechanics/inventory#armor-sets"
          class={link}
        >
          armor-set pieces
        </a>
        give the set's attribute bonus.
      </span>
      <span class="block">
        Mercenaries do not receive the five-piece skill bonus.
      </span>
      <span class="block">Broken gear gives no active attribute bonus.</span>
    </p>
    <!-- Source: server-scripts/ScrollItem.cs:UseAfterCast; UIEquipmentMercenary.cs:Start; MercenaryEquipment.cs:RefreshEquipment — repair kits select an owned mercenary target and helmet visibility changes the appearance. -->
    <p class="text-sm leading-6 text-muted-foreground">
      <span class="block">
        A repair kit restores equipped gear up to the kit's quality.
      </span>
      <span class="block">
        Target your mercenary first, or the kit repairs your own gear.
      </span>
      <span class="block">A hidden helmet remains equipped.</span>
    </p>
    <p class="text-sm leading-6">
      <a href="#auto-consume" class={link}>
        Auto-Consume Supplies and Thresholds
      </a>
    </p>
  </section>

  <section id="auto-consume" class="space-y-4 rounded-lg border p-5">
    <SectionHeading topic="alchemy">Auto-Consume</SectionHeading>
    <!-- Source: server-scripts/Pet.cs:foodItemSlot,utilityPotionItemSlot,healthPotionItemSlot,manaPotionItemSlot,UpdateServer_IDLE,TryUseUtilityPotion; UIEquipmentMercenary.cs:Start,OnConsumeFoodAndPotionsChanged; UIMercenaries.cs:OnRecallClicked — a per-mercenary saved toggle gates use of four dedicated supply slots while the owner is in combat. -->
    <p class="text-sm leading-6 text-muted-foreground">
      <span class="block">
        Each mercenary has food, utility potion, healing potion, and resource
        potion slots.
      </span>
      <span class="block">
        Supplies in your backpack do not fill these slots.
      </span>
      <span class="block">
        The Auto-Consume toggle is saved separately for each mercenary.
      </span>
      <span class="block">Supplies are used while you are in combat.</span>
    </p>
    <!-- Source: server-scripts/Pet.cs:UpdateServer — integer Random.Range checks food and utility potions every 5–9 seconds, Health and resource potions every 1–2 seconds, with 15-second reuse and 90% efficiency gates. -->
    <ScrollRegion label="Automatic Supply Use">
      <table class="w-full text-left text-sm leading-6">
        <thead class="border-b text-foreground">
          <tr>
            <th class="py-2 pr-5">Supply</th><th class="py-2">
              Automatic-Use Condition
            </th>
          </tr>
        </thead>
        <tbody class="text-muted-foreground">
          <tr class="border-b">
            <th class="py-2 pr-5 font-medium text-foreground">Food</th><td
              class="py-2"
            >
              <span class="block">
                When no ordinary food's effect is active.
              </span>
            </td>
          </tr>
          <tr class="border-b">
            <th class="py-2 pr-5 font-medium text-foreground">
              Utility Potion
            </th><td class="py-2">
              <span class="block">
                When neither the potion's buff nor another buff of its category
                is active. Bandages go in this slot.
              </span><span class="block">
                Bandages are used only below full Hit Points, at most once per
                their cooldown for each mercenary.
              </span>
            </td>
          </tr>
          <tr class="border-b">
            <th class="py-2 pr-5 font-medium text-foreground">
              Healing Potion
            </th><td class="py-2">
              <span class="block">
                Below 50% Hit Points, if at least 90% of the potion's healing
                would be used.
              </span>
            </td>
          </tr>
          <tr>
            <th class="py-2 pr-5 font-medium text-foreground">
              Resource Potion
            </th><td class="py-2">
              <span class="block">
                Below 25% Rage for Warriors and Rogues, or 25% Mana for Mana
                users other than Bards, if at least 90% of the potion would be
                used.
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </ScrollRegion>
    <GameBugNote id="mercenary-drinks" />
    <!-- Source: server-scripts/Pet.cs:UpdateServer_IDLE — healing and resource potions each have a 15-second reuse timer. -->
    <p class="text-sm leading-6 text-muted-foreground">
      <span class="block">
        Healing and resource potions each have a 15-second reuse delay.
      </span>
    </p>
  </section>

  <section id="ai-behavior" class="space-y-4 rounded-lg border p-5">
    <SectionHeading topic="targeting">
      Healers, Taunts, and Area Attacks
    </SectionHeading>
    <!-- Source: server-scripts/Pet.cs:GetSupportCandidates,HasEnoughAreaHealTargets,ShouldUseHealOverTimeBuffOnTarget,ShouldUseSingleTargetHeal,CalculateHealScore; PetSkills.cs:NextAttackSkill,WouldDropBelowHealerManaReserve — target score, healing thresholds, range, efficiency, and offensive mana reserve; party members count within 12 yd of the healer or 20 yd of its owner. -->
    <p class="text-sm leading-6 text-muted-foreground">
      <span class="block">
        Cleric and Druid healers consider you, your mercenaries and companion,
        and other party members within 12 yd of the healer or 20 yd of you,
        along with those members' mercenaries and companions.
      </span>
      <span class="block">
        Healers prioritize allies with fewer Hit Points, allies under attack,
        Warriors, and Paladins.
      </span>
      <span class="block">
        Healers reserve 35% of maximum Mana rather than spend it on attacks.
      </span>
    </p>
    <!-- Source: server-scripts/Pet.cs:UpdateServer_CASTING,HasFrontalAttackSkill,GetPreferredRangedAreaClearance — Rogues and Bards seek the back of any target; Rangers, Wizards and Necromancers add bosses and elites; ranged classes count a frontal damage skill only within its cast range plus 1, and frontal projectiles always; ranged mercenaries hold a distance outside cast-time area attacks that their range allows. -->
    <ScrollRegion label="Movement After Attacks" class="rounded-lg border">
      <table class="w-full text-left text-sm">
        <thead>
          <tr class="border-b">
            <th class="px-4 py-2">Class</th><th class="px-4 py-2">
              Moves Behind the Target After Attacks
            </th>
          </tr>
        </thead>
        <tbody>
          <tr class="border-b">
            <th class="px-4 py-2 font-medium">Rogue, Bard</th><td
              class="px-4 py-2"
            >
              Against any target
            </td>
          </tr>
          <tr class="border-b bg-muted/50">
            <th class="px-4 py-2 font-medium">
              Ranger, Wizard, Necromancer
            </th><td class="px-4 py-2">
              Against bosses, elites, and monsters with frontal attacks that can
              reach them
            </td>
          </tr>
          <tr class="border-b">
            <th class="px-4 py-2 font-medium">Cleric, Druid</th><td
              class="px-4 py-2"
            >
              Against monsters with frontal attacks that can reach them
            </td>
          </tr>
          <tr class="bg-muted/50">
            <th class="px-4 py-2 font-medium">Warrior, Paladin</th><td
              class="px-4 py-2"
            >
              Does not move behind the target
            </td>
          </tr>
        </tbody>
      </table>
    </ScrollRegion>
    <p class="text-sm leading-6 text-muted-foreground">
      Ranged mercenaries also stay outside the area of a monster's cast-time
      area attacks when their own attack range allows it.
    </p>
    <!-- Source: server-scripts/Pet.cs:GetHealTarget,TryFindHealSkillForTarget,NeedsAreaHeal,HasEnoughAreaHealTargets,ShouldUseHealOverTimeBuffOnTarget,ShouldUseSingleTargetHeal — candidate, heal-over-time, area, and direct-heal thresholds. -->
    <ScrollRegion label="Healing Thresholds" class="rounded-lg border">
      <table class="w-full text-left text-sm leading-6">
        <thead class="border-b bg-muted/50 text-foreground">
          <tr>
            <th class="px-4 py-2">Healing Choice</th><th class="px-4 py-2">
              Threshold
            </th>
          </tr>
        </thead>
        <tbody class="text-muted-foreground">
          <tr class="border-b">
            <th class="px-4 py-2 font-medium text-foreground">
              When Healing Starts
            </th><td class="px-4 py-2">
              Below 90% Hit Points. Below 40%, healing can interrupt an
              offensive cast.
            </td>
          </tr>
          <tr class="border-b">
            <th class="px-4 py-2 font-medium text-foreground">
              Heal-over-Time Buff
            </th><td class="px-4 py-2">
              Below 70% Hit Points, without that buff already active.
            </td>
          </tr>
          <tr class="border-b">
            <th class="px-4 py-2 font-medium text-foreground">Area Heal</th><td
              class="px-4 py-2"
            >
              At least 3 allies below 60% Hit Points within healing range.
            </td>
          </tr>
          <tr>
            <th class="px-4 py-2 font-medium text-foreground">
              Single-Target Heal
            </th><td class="px-4 py-2">
              <span class="block">
                At 75% Hit Points or lower, or 85% with full Mana. Above that,
                the ally must need at least half the heal.
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </ScrollRegion>
    <!-- Source: server-scripts/Pet.cs:ShouldAvoidHealOverlap,OwnerHasMultipleActiveMercenaryHealers,CountActiveMercenaryHealer,IsAnotherOwnerMercenaryHealerCastingHealOn,IsMercenaryHealerCastingHealOn,TryQueueHealSkill,TryQueuePrioritySupportSkill,TryInterruptOffensiveCastForSupport,FindBestCleanseSkill — cleansing takes priority and same-owner healers avoid duplicate noncritical direct heals. -->
    <!-- Source: server-scripts/Pet.cs:TryQueueHealSkill; website/data/compendium.db pet_skills, skills.is_cleanse — healer cleansing takes priority, using each class's cleanse skill. -->
    <p class="text-sm leading-6 text-muted-foreground">
      <span class="block">
        Healers cleanse before healing when their cleanse skill is ready:
        <a href="/skills/radiant_cleansing" class={link}>Radiant Cleansing</a>
        for Clerics or
        <a href="/skills/puritys_touch" class={link}>Purity's Touch</a>
        for Druids.
      </span>
      <span class="block">
        Healers with the same owner avoid duplicate direct heals unless the
        target is below 40% Hit Points.
      </span>
    </p>
    <!-- Source: server-scripts/PetSkills.cs:SingleTargetTaunt,AreaTaunt,NextAttackSkill,TryGetReadyAreaTaunt,TryGetReadySingleTaunt; Pet.cs:PrioritizeTankTaunt,CollectTauntCandidates,FindPaladinTauntTarget,TryFindAreaTauntTarget,IsValidAreaTauntEnemy — each tank class chooses its single-target taunt first; against two or more valid monsters that attack party members within 20 yd of the owner, a Paladin picks one that does not attack it, and otherwise the area taunt goes first. -->
    <!-- Source: server-scripts/ScriptableSkill.cs:CheckWeapon; MercenaryEquipment.cs:CanUseShield — a Paladin mercenary cannot use a shield skill with a two-handed weapon or a broken shield. -->
    <p class="text-sm leading-6 text-muted-foreground">
      <span class="block">
        Warriors use <a href="/skills/challenge" class={link}>Challenge</a>
        whenever it is ready, and Paladins use
        <a href="/skills/mercenary_shield_of_judgment" class={link}>
          Shield of Judgment
        </a>. Both draw one monster to the mercenary.
      </span>
      <span class="block">
        Against groups, a Warrior in aggressive stance uses
        <a href="/skills/battle_shout" class={link}>Battle Shout</a> first, and
        a Paladin uses
        <a href="/skills/mercenary_consecration" class={link}>Consecration</a>.
        At least two monsters within 20 yd of you must be attacking your party.
      </span>
      <span class="block">
        Against such a group, an aggressive Paladin goes for monsters that
        attack someone else. It uses Consecration when one is close enough,
        otherwise Shield of Judgment on the nearest one in range.
      </span>
      <span class="block">
        A Paladin cannot use Shield of Judgment with a 2H Weapon or a broken
        shield. It can use it with an empty off-hand.
      </span>
    </p>
    <!-- Source: server-scripts/MonsterSkills.cs:StartAreaSkillAvoidance,GetBestEscapePosition; Pet.cs:TryStartAvoidanceSupport,UpdateServer_REPOSITIONING — telegraphed area avoidance needs a reachable safe destination; mercenaries react to any cast time and take the shortest safe path, companions need a cast time of at least 1 second; familiars and aggressive Warriors and Paladins are excluded; healers can cast at the escape point. -->
    <!-- Source: server-scripts/MonsterSkills.cs:GetBestEscapePosition; Pet.cs:TryEvaluateMercenaryRepositioningPath — a mercenary prefers an escape path clear of other monsters' aggro range, and takes the best other path when none is clear. -->
    <p class="text-sm leading-6 text-pretty text-muted-foreground">
      <span class="block">
        Mercenaries try to dodge every area attack that has a cast time, and run
        to the nearest safe spot they can reach in time. They prefer a route
        that does not pull more monsters, but take one that does when no other
        escape exists.
      </span>
      <span class="block">
        Companions only dodge area attacks with cast times of at least 1 second.
      </span>
      <span class="block">
        Familiars and aggressive Warriors and Paladins do not try this escape.
      </span>
      <span class="block">Healers can keep supporting you from safety.</span>
    </p>
  </section>

  <section id="recruiters" class="space-y-4">
    <div>
      <SectionHeading topic="place">Where to Hire</SectionHeading>
      <p class="mt-1 text-sm text-muted-foreground">
        A preferred race applies only to the classes that allow it. Each
        mercenary page shows the race that class gets.
      </p>
    </div>
    <RecruiterTable
      recruiters={data.recruiters}
      urlKey="mercenary-recruiters"
    />
  </section>

  <section>
    <a
      href="/mechanics/mercenary-stats"
      class="group flex items-center gap-4 rounded-lg border p-5 transition-colors hover:bg-muted/30"
    >
      <TopicTile topic="mercenary" class="size-12" />
      <div class="min-w-0 flex-1">
        <div class="font-semibold group-hover:underline">Mercenary Stats</div>
        <p class="mt-1 text-sm text-muted-foreground">
          Compare Hit Points, Mana, Attack Power, and Spell Power for every
          class and race at any level. See how many hires it takes to roll a
          strong mercenary.
        </p>
      </div>
      <ArrowRight class="h-5 w-5 shrink-0 text-muted-foreground" />
    </a>
  </section>
</div>
