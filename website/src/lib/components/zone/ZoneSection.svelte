<!-- @component
  A heading over a grid of zone tiles.
-->
<script lang="ts">
  import type { Snippet } from "svelte";

  let { title, children }: { title: string; children: Snippet } = $props();
</script>

<section>
  <h2 class="mb-3 text-xl font-semibold">{title}</h2>
  <ul class="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
    {@render children()}
  </ul>
</section>
