<script lang="ts">
  import type { PageSection } from "./page-sections";

  interface Props {
    compact?: boolean;
    onselect?: (id: string) => void;
    sections: readonly PageSection[];
  }

  let { sections, compact = false, onselect }: Props = $props();
</script>

<!--
  Jump list for a long reference page. A wrapping row rather than a column grid:
  labels run from "Healing" to "Equipment, Death, and Remains", and a fixed
  column count leaves short labels stranded in wide empty tracks while long ones
  still wrap. Wrapping packs every label at its own width instead.

  The rules and the label are what stop it reading as a stray group of links
  between the intro and the first section.
-->
<nav
  aria-label="Page sections"
  class={compact ? "border-y" : "border-y py-3.5"}
>
  {#if !compact}<p
      class="mb-2.5 text-sm uppercase tracking-wider text-muted-foreground"
    >
      On This Page
    </p>{/if}
  <ul
    class={[
      "flex flex-wrap items-baseline text-sm",
      compact ? "gap-x-5" : "gap-x-5 gap-y-1.5",
    ]}
  >
    {#each sections as section (section.id)}
      <li>
        <a
          href="#{section.id}"
          onclick={(event) => {
            // Following the same fragment again does not fire hashchange.
            if (
              event.ctrlKey ||
              event.metaKey ||
              event.altKey ||
              event.shiftKey ||
              event.button !== 0
            )
              return;
            onselect?.(section.id);
            const target = document.getElementById(section.id);
            if (target instanceof HTMLDetailsElement) target.open = true;
          }}
          class={compact
            ? "reference-link inline-flex min-h-11 items-center font-medium"
            : "text-foreground/80 transition-colors hover:text-foreground hover:underline"}
        >
          {compact ? (section.shortLabel ?? section.label) : section.label}
        </a>
      </li>
    {/each}
  </ul>
</nav>
