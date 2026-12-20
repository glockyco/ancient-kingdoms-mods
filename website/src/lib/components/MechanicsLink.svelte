<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    section: string;
    children: Snippet;
  }

  let { section, children }: Props = $props();
</script>

<a href="/mechanics/{section}" class="reference-link">
  {@render children()}
</a>
