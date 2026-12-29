<script lang="ts" module>
  import type { Topic } from "#lib/icons/topics.ts";
  import type { RoleCategory } from "#lib/utils/roles.ts";

  const TOPIC: Record<RoleCategory, Topic> = {
    quest: "quest",
    merchant: "shop",
    service: "service",
    special: "service",
    combat: "combat",
    renewal: "repeat",
    travel: "explore",
  };
</script>

<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import { ICON_BADGE } from "#lib/styles/badge.ts";
  let {
    category,
    sizeClass = ICON_BADGE.iconSize,
  }: { category: RoleCategory; sizeClass?: string } = $props();
</script>

<TopicIcon topic={TOPIC[category]} class={sizeClass} />
