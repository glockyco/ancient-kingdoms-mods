<script lang="ts">
  import type { Snippet } from "svelte";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";

  let {
    label,
    children,
    class: className,
  }: {
    label: string;
    children: Snippet;
    class?: string;
  } = $props();
</script>

<div class="comparison min-w-0">
  <ScrollRegion {label} class={className}>{@render children()}</ScrollRegion>
</div>

<style>
  .comparison {
    container: comparison / inline-size;
  }
  .comparison :global(table) {
    white-space: normal;
    font-size: 0.875rem;
    line-height: 1.375rem;
  }
  @container comparison (width < 52rem) {
    .comparison :global(table),
    .comparison :global(tbody) {
      display: block;
    }
    /* Leave the native column headings available to screen readers. */
    .comparison :global(thead) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .comparison :global(tbody > tr) {
      display: grid;
      gap: 0.5rem;
      padding: 0.875rem;
      grid-template-columns: minmax(0, 1fr);
    }
    .comparison :global(tbody > tr:first-child) {
      border-top: 0;
    }
    .comparison :global(td) {
      min-width: 0;
      padding: 0;
      text-align: left;
      white-space: normal;
    }
    .comparison :global(td[data-label]) {
      display: grid;
      grid-template-columns: min(30%, 8rem) minmax(0, 1fr);
      gap: 0.75rem;
      align-items: baseline;
    }
    .comparison :global(td[data-label]::before) {
      content: attr(data-label);
      color: var(--muted-foreground);
      font-variant-numeric: normal;
      font-weight: normal;
      overflow-wrap: break-word;
    }
    .comparison :global(td[data-label] > *) {
      grid-column: 2;
      min-width: 0;
    }
  }
</style>
