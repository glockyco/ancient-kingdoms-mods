<!-- @component
  The heading of a section that has no card. Its text and symbol come from the page's contents.
-->
<script lang="ts">
  import SectionHeading from "#lib/components/page/SectionHeading.svelte";
  import { getMechanicsSection } from "./context";

  let { section: id }: { section: string } = $props();

  const find = getMechanicsSection();
  const section = $derived(find(id));
</script>

{#if section.topic}
  <SectionHeading topic={section.topic}>{section.label}</SectionHeading>
{:else}
  <h3 class="text-base font-semibold text-foreground">{section.label}</h3>
{/if}
