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
      </nav>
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
