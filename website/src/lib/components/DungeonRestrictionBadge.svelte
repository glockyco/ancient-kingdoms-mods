<script lang="ts">
  import { IconBadge } from "#lib/components/ui/icon-badge/index.ts";

  interface Props {
    /** Whether the item/skill is allowed in dungeons */
    allowDungeon: boolean;
    /** Additional CSS classes for the badge */
    class?: string;
  }

  let { allowDungeon, class: className = "" }: Props = $props();
</script>

{#if !allowDungeon}
  <IconBadge topic="dungeon" class={className}>No Dungeon Use</IconBadge>
{/if}
