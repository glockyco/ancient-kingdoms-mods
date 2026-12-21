<script lang="ts">
  import type { SpecialMechanicText } from "#lib/special-mechanics.ts";

  interface Props {
    parts: SpecialMechanicText;
  }

  let { parts }: Props = $props();
</script>

{#each parts as part, index (index)}
  {#if typeof part === "string"}
    {part}{:else}<a href={part.href} class="reference-link">
      {part.label}
    </a>
  {/if}
{/each}
