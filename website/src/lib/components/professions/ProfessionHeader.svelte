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
  import PageSections from "#lib/components/PageSections.svelte";
  import AchievementLink from "#lib/components/AchievementLink.svelte";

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

<header class="space-y-4">
  <div class="flex items-center gap-3">
    <div class="inline-flex rounded-lg p-2 {iconBackgroundClass}">
      <ProfessionIcon {profession} fallback={Icon} color={iconClass} />
    </div>
    <div>
      <h1 class="text-3xl font-bold tracking-tight">{profession.name}</h1>
      <p
        class="text-sm uppercase tracking-wider text-muted-foreground"
        aria-label="Category"
      >
        {profession.category}
      </p>
    </div>
  </div>

  <div class="max-w-2xl text-balance leading-relaxed">
    {@render children()}
  </div>

  {#if profession.achievement_id && profession.achievement_name}
    <p class="text-sm">
      <AchievementLink
        achievementId={profession.achievement_id}
        achievementName={profession.achievement_name}
        text={`At ${capPercent}%, you unlock the ${profession.achievement_name} achievement.`}
      />
    </p>
  {/if}

  {#if sections.length >= 4}
    <PageSections {sections} />
  {/if}
</header>
