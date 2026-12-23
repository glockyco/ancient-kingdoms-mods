<script lang="ts">
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import ReferencePage from "#lib/components/reference/ReferencePage.svelte";
  import BuffsChapter from "./chapters/BuffsChapter.svelte";
  import ClassMechanicsChapter from "./chapters/ClassMechanicsChapter.svelte";
  import CrowdControlChapter from "./chapters/CrowdControlChapter.svelte";
  import DamageChapter from "./chapters/DamageChapter.svelte";
  import DefenseChapter from "./chapters/DefenseChapter.svelte";
  import HealingChapter from "./chapters/HealingChapter.svelte";
  import SpeedChapter from "./chapters/SpeedChapter.svelte";
  import TargetsChapter from "./chapters/TargetsChapter.svelte";
  import ThreatChapter from "./chapters/ThreatChapter.svelte";
  import { COMBAT_OUTLINE } from "./outline";
  import { formatPercent, formatNumber } from "#lib/utils/format.ts";
  let { data } = $props();
  let rank = $state(1);
  const strike = $derived(data.ranks[rank - 1]);
</script>

<Seo
  title="Combat Mechanics - Ancient Kingdoms"
  description="Damage, healing, Armor Class, resists, Haste, Spell Casting Haste and how buffs and debuffs scale in Ancient Kingdoms combat."
  path="/mechanics/combat"
/>

<div class="container mx-auto max-w-6xl px-4 py-4 sm:px-8 sm:py-8">
  <ReferencePage outline={COMBAT_OUTLINE}>
    {#snippet header()}
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Mechanics", href: "/mechanics" },
          { label: "Combat" },
        ]}
      />
      <h1 class="mt-4 text-4xl font-bold tracking-tight">Combat</h1>
      <p class="mt-3 max-w-[72ch] text-lg text-muted-foreground">
        If an attack lands, the target’s defenses reduce damage before the
        critical hit roll. Ward absorbs damage before Mana Shield.
      </p>
      <nav
        aria-label="Damage reference"
        class="mt-3 flex flex-wrap gap-x-5 text-sm font-medium"
      >
        <a
          class="reference-link inline-flex min-h-11 items-center"
          href="#damage-pipeline"
        >
          Hit sequence
        </a>
        <a
          class="reference-link inline-flex min-h-11 items-center"
          href="#damage-formulas"
        >
          Starting damage
        </a>
        <a
          class="reference-link inline-flex min-h-11 items-center"
          href="#mitigation"
        >
          Damage reduction
        </a>
        <a
          class="reference-link inline-flex min-h-11 items-center"
          href="#critical-hits"
        >
          Critical hits
        </a>
        <a
          class="reference-link inline-flex min-h-11 items-center"
          href="#avoidance"
        >
          Avoid hits
        </a>
        <a
          class="reference-link inline-flex min-h-11 items-center"
          href="#haste"
        >
          Attack and cast faster
        </a>
        <a
          class="reference-link inline-flex min-h-11 items-center"
          href="#rage-generation"
        >
          Build Rage
        </a>
      </nav>
      <section
        class="mt-3 rounded-xl border bg-muted/20 p-4 sm:p-5"
        aria-label="Armor penetration example"
      >
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="font-semibold">
            Armor penetration with <a
              class="reference-link"
              href="/skills/shadowstrike"
            >
              Shadowstrike
            </a>
          </h2>
          <label class="flex items-center gap-3 text-sm js-only">
            Skill rank
            <select
              class="min-h-11 rounded-lg border px-3 bg-background text-base"
              bind:value={rank}
            >
              {#each data.ranks as row (row.level)}<option value={row.level}>
                  {row.level}
                </option>{/each}
            </select>
          </label>
        </div>
        <dl aria-live="polite" class="my-4 grid grid-cols-3 gap-3 text-sm">
          {#each [["Rage cost", formatNumber(strike.rage)], ["Attack Power", formatPercent( strike.multiplier, { decimals: 1 } )], ["AC ignored", formatPercent( data.penetration, { decimals: 1 } )]] as [label, value] (label)}
            <div class="flex flex-col justify-between gap-1">
              <dt class="text-muted-foreground">{label}</dt>
              <dd class="font-semibold tabular-nums text-xl">{value}</dd>
            </div>
          {/each}
        </dl>
        <p class="text-sm leading-relaxed text-muted-foreground">
          Against a target with 1,000 Armor Class, only {formatNumber(
            Math.round(1000 * (1 - data.penetration)),
          )} AC counts for this hit. Raising the rank increases the damage before
          <a href="#mitigation" class="reference-link">armor reduces it</a>.
        </p>
      </section>
    {/snippet}

    <TargetsChapter />
    <DamageChapter />
    <DefenseChapter />
    <HealingChapter />
    <BuffsChapter />
    <CrowdControlChapter />
    <SpeedChapter />
    <ThreatChapter />
    <ClassMechanicsChapter />
  </ReferencePage>
</div>
