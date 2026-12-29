<!-- @component
  The outer frame of a page about one thing, such as an item or a monster: its width, its
  margins, the breadcrumb and the distance between sections.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Breadcrumb, {
    type BreadcrumbItem,
  } from "#lib/components/Breadcrumb.svelte";

  let {
    breadcrumb,
    children,
  }: { breadcrumb: BreadcrumbItem[]; children: Snippet } = $props();
</script>

<div class="container mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb items={breadcrumb} />
  <div class="space-y-10">{@render children()}</div>
</div>
