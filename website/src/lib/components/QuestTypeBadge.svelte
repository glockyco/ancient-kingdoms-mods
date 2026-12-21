<script lang="ts">
  import QuestTypeIcon from "./QuestTypeIcon.svelte";
  import { ICON_BADGE } from "#lib/styles/badge.ts";
  interface Props {
    /** Quest display type (Kill, Gather, Deliver, etc.) */
    type: string;
    /** Additional CSS classes for the badge */
    class?: string;
  }

  let { type, class: className = "" }: Props = $props();
</script>

<span class="{ICON_BADGE.base} {ICON_BADGE.static} {className}">
  <QuestTypeIcon {type} />
  {type}
</span>
