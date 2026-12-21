<script lang="ts">
  import { Badge } from "#lib/components/ui/badge/index.ts";
  import { getNpcRoles } from "#lib/utils/tooltip.ts";

  let { bitmask, class: className }: { bitmask: number; class: string } =
    $props();
  const roles = $derived(getNpcRoles(bitmask));
</script>

{#if roles.length}
  <div class="flex flex-wrap gap-1 {className}">
    {#each roles as role (role)}
      <Badge
        class="max-w-full whitespace-normal rounded bg-blue-500/20 px-1.5 text-reference-link"
      >
        {role}
      </Badge>
    {/each}
  </div>
{/if}
