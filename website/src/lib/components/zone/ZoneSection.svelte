<!-- @component
  A section with a grid of zone tiles.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import PageSection from "#lib/components/page/PageSection.svelte";
  import type { SectionTopic } from "#lib/components/page/section-topics.ts";

  let {
    title,
    topic,
    children,
  }: { title: string; topic: SectionTopic; children: Snippet } = $props();
</script>

<PageSection {title} {topic}>
  <ul class="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
    {@render children()}
  </ul>
</PageSection>
