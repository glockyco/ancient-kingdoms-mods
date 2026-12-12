<script lang="ts">
  import type { NpcRoles } from "#lib/types/npcs.ts";
  import {
    getActiveRoles,
    ROLE_RULES,
    type RoleCategory,
  } from "#lib/utils/roles.ts";
  import { ICON_BADGE } from "#lib/styles/badge.ts";
  import Scroll from "@lucide/svelte/icons/scroll";
  import ShoppingBag from "@lucide/svelte/icons/shopping-bag";
  import Wrench from "@lucide/svelte/icons/wrench";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import Shield from "@lucide/svelte/icons/shield";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import Compass from "@lucide/svelte/icons/compass";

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

  const categoryColors: Record<RoleCategory, string> = {
    quest: "text-orange-500",
    merchant: "text-green-500",
    service: "text-blue-500",
    special: "text-purple-500",
    combat: "text-red-500",
    renewal: "text-teal-500",
    travel: "text-cyan-500",
  };
</script>

{#snippet categoryIcon(category: RoleCategory)}
  {#if category === "quest"}
    <Scroll class="{ICON_BADGE.iconSize} {categoryColors[category]}" />
  {:else if category === "merchant"}
    <ShoppingBag class="{ICON_BADGE.iconSize} {categoryColors[category]}" />
  {:else if category === "service"}
    <Wrench class="{ICON_BADGE.iconSize} {categoryColors[category]}" />
  {:else if category === "special"}
    <Sparkles class="{ICON_BADGE.iconSize} {categoryColors[category]}" />
  {:else if category === "combat"}
    <Shield class="{ICON_BADGE.iconSize} {categoryColors[category]}" />
  {:else if category === "renewal"}
    <RefreshCw class="{ICON_BADGE.iconSize} {categoryColors[category]}" />
  {:else if category === "travel"}
    <Compass class="{ICON_BADGE.iconSize} {categoryColors[category]}" />
  {/if}
{/snippet}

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
          {@render categoryIcon(role.category)}
          {role.label}
        </a>
      {:else}
        <span class="{ICON_BADGE.base} {ICON_BADGE.static}">
          {@render categoryIcon(role.category)}
          {role.label}
        </span>
      {/if}
    {/each}
  </div>
{:else}
  <span class="text-muted-foreground">-</span>
{/if}
