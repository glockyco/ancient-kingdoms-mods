<!-- @component The symbol of a topic on a rounded tile in its color. -->
<script lang="ts">
  import { cn } from "#lib/utils.js";
  import TopicIcon from "./TopicIcon.svelte";
  import { TOPICS, type Topic } from "./topics.ts";

  let {
    topic,
    class: className = "size-10",
    iconClass = "size-6",
  }: { topic: Topic; class?: string; iconClass?: string } = $props();
</script>

<div
  class={cn(
    "grid shrink-0 place-items-center rounded-lg",
    TOPICS[topic].badge,
    className,
  )}
>
  <TopicIcon {topic} class={iconClass} />
</div>
