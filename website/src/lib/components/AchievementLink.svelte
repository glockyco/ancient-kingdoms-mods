<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import { achievementAnchor } from "#lib/data/achievements/relationships.ts";

  let {
    achievementId,
    achievementName,
    class: className = "",
    text = `Achievement: ${achievementName}`,
  }: {
    achievementId: string;
    achievementName: string;
    class?: string;
    text?: string;
  } = $props();
</script>

<a
  href="/achievements#{achievementAnchor(achievementId)}"
  class="inline-flex items-center gap-1.5 font-medium text-achievement underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-visible {className}"
>
  <TopicIcon topic="achievement" class="h-4 w-4" />
  <span>{text}</span>
</a>
