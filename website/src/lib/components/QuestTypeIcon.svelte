<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import { ICON_BADGE } from "#lib/styles/badge.ts";
  import { getQuestTypeConfig } from "#lib/utils/quests.ts";

  let { type }: { type: string } = $props();
</script>

<TopicIcon
  topic={getQuestTypeConfig(type)?.topic ?? "quest"}
  class={ICON_BADGE.iconSize}
/>
