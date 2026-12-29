<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import { getActiveQuestFlags } from "#lib/utils/quests.ts";
  import { ICON_BADGE } from "#lib/styles/badge.ts";

  interface Props {
    /** Quest flags data */
    quest: {
      is_main_quest: boolean;
      is_epic_quest: boolean;
      is_adventurer_quest: boolean;
      is_repeatable: boolean;
    };
    /** Additional CSS classes for the container */
    class?: string;
  }

  let { quest, class: className = "" }: Props = $props();

  const activeFlags = $derived(getActiveQuestFlags(quest));
</script>

{#if activeFlags.length > 0}
  <div class="flex flex-wrap gap-1 {className}">
    {#each activeFlags as flag (flag.key)}
      <span class="{ICON_BADGE.base} {ICON_BADGE.static}">
        <TopicIcon topic={flag.topic} class={ICON_BADGE.iconSize} />
        {flag.label}
      </span>
    {/each}
  </div>
{/if}
