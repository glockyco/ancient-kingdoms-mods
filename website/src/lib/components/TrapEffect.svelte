<script lang="ts">
  interface Props {
    effectSkillId: string | null;
    effectSkillName: string | null;
    teleportZoneId: string | null;
    teleportZoneName: string | null;
  }

  let {
    effectSkillId,
    effectSkillName,
    teleportZoneId,
    teleportZoneName,
  }: Props = $props();
</script>

{#if effectSkillId && effectSkillName}
  <a href="/skills/{effectSkillId}" class="reference-link">
    {effectSkillName}
  </a>
{:else if teleportZoneId && teleportZoneName}
  <span>Teleports to&nbsp;</span><a
    href="/zones/{teleportZoneId}"
    class="reference-link"
  >
    {teleportZoneName}
  </a>
{:else}
  <span class="text-muted-foreground">Effect details unavailable</span>
{/if}
