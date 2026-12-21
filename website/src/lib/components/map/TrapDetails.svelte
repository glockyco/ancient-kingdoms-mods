<script lang="ts">
  import type { TrapMapEntity } from "#lib/types/map.ts";
  import { formatTrapArea } from "#lib/utils/trapArea.ts";
  let {
    trap,
  }: {
    trap: TrapMapEntity;
  } = $props();
</script>

{#if trap.effectSkillId && trap.effectSkillName}
  <div class="flex justify-between gap-4">
    <span class="text-muted-foreground">Effect</span>
    <a href="/skills/{trap.effectSkillId}" class="reference-link text-right">
      {trap.effectSkillName}
    </a>
  </div>
{/if}
{#if trap.teleportZoneId && trap.teleportZoneName}
  <div class="flex justify-between gap-4">
    <span class="text-muted-foreground">Teleports To</span>
    <a href="/zones/{trap.teleportZoneId}" class="reference-link text-right">
      {trap.teleportZoneName}
    </a>
  </div>
{/if}
{#if trap.fireInterval != null}
  <div class="flex justify-between">
    <span class="text-muted-foreground">Fires Every</span>
    <span>{trap.fireInterval}s</span>
  </div>
{/if}
<!-- Area info, matching the outline drawn for the selected trap -->
{#if trap.areaPaths}
  <div class="flex items-center gap-2 border-t pt-2">
    <span class="inline-block h-2 w-2 rounded-full bg-rose-500"></span>
    <span class="text-muted-foreground">
      Trap area: {formatTrapArea(trap.areaPaths)}
    </span>
  </div>
{/if}
