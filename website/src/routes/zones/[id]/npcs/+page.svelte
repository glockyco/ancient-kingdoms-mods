<script lang="ts">
  import Hammer from "@lucide/svelte/icons/hammer";
  import Seo from "#lib/components/Seo.svelte";
  import ZoneSection from "#lib/components/zone/ZoneSection.svelte";
  import ZoneTile from "#lib/components/zone/ZoneTile.svelte";
  import { SEASONS } from "#lib/data/seasonal-events.ts";
  import { detailTitle } from "#lib/seo/title.ts";
  import { getActiveRoles } from "#lib/utils/roles.ts";

  let { data } = $props();
  const mapped = $derived(data.zone.has_map_bounds);
</script>

<Seo
  title={detailTitle(`${data.zone.name} NPCs`, { family: "Zone" })}
  description={`The NPCs of ${data.zone.name} and what each one offers${data.stations.length ? ", with all crafting stations" : ""}.`}
  path={`/zones/${data.zone.id}/npcs`}
/>

{#if data.npcs.length}
  <ZoneSection topic="people" title="NPCs">
    {#each data.npcs as npc (npc.id)}
      <ZoneTile
        href="/npcs/{npc.id}"
        name={npc.name}
        image={npc.visual_public_path}
        note={[
          ...getActiveRoles(npc.roles).map((role) => role.label),
          npc.season && `only during ${SEASONS[npc.season].name}`,
        ]
          .filter(Boolean)
          .join(", ")}
        map={mapped && npc.position_x !== null
          ? { type: "npc", id: npc.id }
          : null}
      />
    {/each}
  </ZoneSection>
{/if}

{#if data.stations.length}
  <ZoneSection topic="craft" title="Crafting Stations">
    {#each data.stations as station (station.id)}
      <ZoneTile
        name={station.name}
        icon={Hammer}
        note={station.area === data.zone.name ? null : station.area}
        map={mapped && station.position_x !== null
          ? { type: station.type, id: station.id }
          : null}
      />
    {/each}
  </ZoneSection>
{/if}
