<!--
  Defines "rounded" for the reader at its first use on a page. Place it after
  any calculation or sentence that rounds to the nearest whole number. Later
  uses on the same page render nothing.
-->
<script lang="ts">
  import { claimRoundingDefinition } from "#lib/calculation/rounding.ts";

  const first = claimRoundingDefinition();
</script>

{#if first}
  <details class="text-sm text-muted-foreground">
    <summary class="cursor-pointer py-2 font-medium">
      How rounding works
    </summary>
    <p>
      Round to the nearest whole number. Halfway between two numbers, use the
      even one. For example, 2.5 rounds to 2 and 3.5 rounds to 4.
    </p>
  </details>
{/if}
