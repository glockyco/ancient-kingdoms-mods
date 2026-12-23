<script lang="ts">
  import type { PageSection } from "./page-sections";

  interface Props {
    compact?: boolean;
    onselect?: (id: string) => void;
    sections: readonly PageSection[];
  }

  let { sections, compact = false, onselect }: Props = $props();
</script>

{#snippet links()}
  <ul class="flex flex-wrap items-baseline text-sm gap-x-5">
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
          class="reference-link inline-flex min-h-11 items-center font-medium"
        >
          {compact ? (section.shortLabel ?? section.label) : section.label}
        </a>
      </li>
    {/each}
  </ul>
{/snippet}
<nav aria-label="Page sections" class="border-y">
  {#if sections.length > 7}
    <details>
      <summary class="cursor-pointer py-3 text-sm font-medium">
        On this page <span class="ml-1 text-muted-foreground">
          {sections.length} sections
        </span>
      </summary>
      {@render links()}
    </details>
  {:else}
    {@render links()}
  {/if}
</nav>
