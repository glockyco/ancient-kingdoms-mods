<script lang="ts">
  import NpcRoleIcon from "#lib/components/NpcRoleIcon.svelte";
  import type { NpcRoles } from "#lib/types/npcs.ts";
  import { getActiveRoles, ROLE_RULES } from "#lib/utils/roles.ts";
  import { ICON_BADGE } from "#lib/styles/badge.ts";

  interface Props {
    /** NPC roles object */
    roles: NpcRoles;
    /** Link each badge to the section that explains its service */
    linked?: boolean;
    /** Additional CSS classes for the container */
    class?: string;
  }

  let { roles, linked = false, class: className = "" }: Props = $props();

  const activeRoles = $derived(getActiveRoles(roles));
</script>

{#if activeRoles.length > 0}
  <div class="flex flex-wrap gap-1 {className}">
    {#each activeRoles as role (role.key)}
      {@const rules = linked ? ROLE_RULES[role.key] : undefined}
      {#if rules}
        <a
          href={rules.href}
          title={rules.label}
          class="{ICON_BADGE.base} {ICON_BADGE.link}"
        >
          <NpcRoleIcon category={role.category} />
          {role.label}
        </a>
      {:else}
        <span class="{ICON_BADGE.base} {ICON_BADGE.static}">
          <NpcRoleIcon category={role.category} />
          {role.label}
        </span>
      {/if}
    {/each}
  </div>
{:else}
  <span class="text-muted-foreground">-</span>
{/if}
