<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import { ICON_BADGE } from "#lib/styles/badge.ts";
  import {
    SEASONS,
    seasonDates,
    seasonHref,
    type Season,
  } from "#lib/data/seasonal-events.ts";

  interface Props {
    season: Season;
    /**
     * A label inside a row, a header badge, the unlinked heading of the
     * season's own section, or an icon beside a name in a table row, where a
     * text label would wrap the row. Sentences name a season as plain text
     * through seasonInSentence, because a muted label inside prose does not
     * read as a link.
     */
    variant?: "badge" | "inline" | "title" | "icon";
  }

  let { season, variant = "inline" }: Props = $props();

  const description = $derived(
    `${SEASONS[season].name}, ${seasonDates(season)}`,
  );
</script>

{#snippet content()}
  <TopicIcon
    topic={season}
    class={variant === "title" ? "size-[1em]" : ICON_BADGE.iconSize}
  />
  {SEASONS[season].name}
{/snippet}

{#if variant === "title"}
  <span class="inline-flex items-center gap-2">{@render content()}</span>
{:else if variant === "icon"}
  <a
    href={seasonHref(season)}
    title={description}
    aria-label={SEASONS[season].name}
    class="inline-flex shrink-0 rounded-sm p-0.5 align-middle hover:bg-muted"
  >
    <TopicIcon topic={season} class={ICON_BADGE.iconSize} />
  </a>
{:else}
  <a
    href={seasonHref(season)}
    title={description}
    class={variant === "badge"
      ? `${ICON_BADGE.base} ${ICON_BADGE.link}`
      : "inline-flex items-center gap-1 whitespace-nowrap text-sm text-muted-foreground hover:text-foreground hover:underline"}
  >
    {@render content()}
  </a>
{/if}
