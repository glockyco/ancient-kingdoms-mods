<script lang="ts">
  import MapLink from "#lib/components/MapLink.svelte";
  import { distinctSubzoneName } from "#lib/utils/format.ts";
  let {
    locations,
    entityType,
    label,
  }: {
    locations: {
      id: string;
      zone_id: string;
      zone_name: string;
      sub_zone_name: string | null;
    }[];
    entityType: "alchemy_table" | "crafting_station" | "scribing_table";
    label: string;
  } = $props();
</script>

<ul aria-label={label} class="grid gap-x-8 text-sm md:grid-cols-2">
  {#each locations as location (location.id)}
    {@const area = distinctSubzoneName(
      location.zone_name,
      location.sub_zone_name,
    )}
    <li class="flex items-center justify-between gap-3 border-t py-3">
      <div>
        <a href="/zones/{location.zone_id}" class="reference-link">
          {location.zone_name}
        </a>
        {#if area}<div class="text-muted-foreground">{area}</div>{/if}
      </div>
      <MapLink
        {entityType}
        entityId={location.id}
        name={label + " in " + (area ?? location.zone_name)}
        compact
      />
    </li>
  {/each}
</ul>
