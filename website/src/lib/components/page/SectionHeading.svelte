<!-- @component The heading of a page's section: its title with the symbol of its topic. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import type { Topic } from "#lib/icons/topics.ts";

  let {
    topic,
    id,
    children,
  }: { topic: Topic; id?: string; children: Snippet } = $props();
</script>

<h2 {id} class="flex scroll-mt-4 items-center gap-2.5 text-2xl font-semibold">
  <TopicIcon {topic} class="size-6" />
  <span class="min-w-0">{@render children()}</span>
</h2>
