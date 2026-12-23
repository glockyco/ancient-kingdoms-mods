<script lang="ts" module>
  import type { Component, Snippet } from "svelte";
  import type { PageSection } from "#lib/components/page-sections.ts";

  import type { Profession } from "#lib/queries/professions.ts";
  import ProfessionIcon from "./ProfessionIcon.svelte";

  export type ProfessionHeaderData = Pick<
    Profession,
    | "name"
    | "category"
    | "achievement_id"
    | "achievement_name"
    | "icon_path"
    | "icon_width"
    | "icon_height"
  >;

  interface Props {
    profession: ProfessionHeaderData;
    icon: Component<{ class?: string }>;
    iconClass: string;
    iconBackgroundClass: string;
    /** Mastery value that unlocks the achievement. */
    capPercent?: number;
    sections?: readonly PageSection[];
    children: Snippet;
  }
</script>

<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import PageSections from "#lib/components/PageSections.svelte";
  import AchievementLink from "#lib/components/AchievementLink.svelte";

  function revealSection() {
    const target = document.querySelector(":target");
    if (target instanceof HTMLDetailsElement) target.open = true;
  }
  afterNavigate(revealSection);

  let {
    profession,
    icon: Icon,
    iconClass,
    iconBackgroundClass,
    capPercent = 100,
    sections = [],
    children,
  }: Props = $props();
</script>

<svelte:window onhashchange={revealSection} />
<header class="space-y-4">
  <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
    <div class="flex items-center gap-3">
      <div class="inline-flex rounded-xl p-2 {iconBackgroundClass}">
        <ProfessionIcon {profession} fallback={Icon} color={iconClass} />
      </div>
      <div>
        <p
          class="text-sm font-medium uppercase tracking-widest text-muted-foreground"
        >
          {profession.category}
        </p>
        <h1 class="text-3xl font-bold tracking-tight">{profession.name}</h1>
      </div>
    </div>
    {#if profession.achievement_id && profession.achievement_name}
      <AchievementLink
        class="text-sm"
        achievementId={profession.achievement_id}
        achievementName={profession.achievement_name}
        text={`${profession.achievement_name} · ${capPercent}%`}
      />
    {/if}
  </div>
  <div class="max-w-prose text-pretty leading-relaxed">
    {@render children()}
  </div>
  {#if sections.length >= 4}<PageSections {sections} compact />{/if}
</header>
