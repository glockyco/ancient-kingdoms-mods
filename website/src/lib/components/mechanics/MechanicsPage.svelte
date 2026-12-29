<!-- @component
  The frame of a mechanics page: its width, title and contents list. The title comes from
  MECHANICS_GROUPS and the contents from MECHANICS_SECTIONS, which also feed the menus and
  site search.
-->
<script lang="ts">
  import type { ComponentProps, Snippet } from "svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import {
    MECHANICS_SECTIONS,
    mechanicsSection,
  } from "#lib/data/mechanics-sections.ts";
  import { setMechanicsSection } from "./context";
  import MechanicsHeader from "./MechanicsHeader.svelte";

  const WIDTHS = {
    narrow: "max-w-4xl",
    normal: "max-w-5xl",
    wide: "max-w-6xl",
  };

  type Props = Omit<ComponentProps<typeof MechanicsHeader>, "children"> & {
    width?: keyof typeof WIDTHS;
    /** What the page is about, between the title and the contents. */
    intro?: Snippet;
    children: Snippet;
  };

  let { width = "normal", intro, children, ...header }: Props = $props();

  const sections = $derived(MECHANICS_SECTIONS[header.href]);
  setMechanicsSection((id) => mechanicsSection(header.href, id));
</script>

<div
  class={[
    "container mx-auto space-y-8 px-4 py-6 sm:px-8 sm:py-8",
    WIDTHS[width],
  ]}
>
  <MechanicsHeader {...header} />
  {@render intro?.()}
  {#if sections.length > 0}
    <div id="contents" tabindex="-1" class="scroll-mt-4">
      <PageSections compact {sections} />
    </div>
  {/if}
  {@render children()}
</div>
