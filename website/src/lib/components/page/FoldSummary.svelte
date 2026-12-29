<!-- @component The line that opens a folded section: its title with the symbol of its topic. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { cn } from "#lib/utils.js";
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import type { Topic } from "#lib/icons/topics.ts";

  let {
    topic,
    class: className,
    children,
  }: { topic: Topic; class?: string; children: Snippet } = $props();
</script>

<summary class={cn("cursor-pointer py-3 text-lg font-semibold", className)}>
  <TopicIcon {topic} class="mx-1 inline size-5 align-[-0.15em]" />
  {@render children()}
</summary>
