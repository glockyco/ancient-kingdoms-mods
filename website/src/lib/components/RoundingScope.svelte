<!-- Starts a page's rounding scope; see #lib/calculation/rounding.ts. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { provideRoundingScope } from "#lib/calculation/rounding.ts";

  let { children }: { children: Snippet } = $props();

  provideRoundingScope();
</script>

{@render children()}
