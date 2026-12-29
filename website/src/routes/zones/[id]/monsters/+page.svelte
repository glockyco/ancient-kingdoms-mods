<script lang="ts">
  import Seo from "#lib/components/Seo.svelte";
  import ZoneSection from "#lib/components/zone/ZoneSection.svelte";
  import ZoneTile from "#lib/components/zone/ZoneTile.svelte";
  import { SEASONS } from "#lib/data/seasonal-events.ts";
  import { detailTitle } from "#lib/seo/title.ts";
  import { describeLevels } from "#lib/zones/describe.ts";

  let { data } = $props();
</script>

<Seo
  title={detailTitle(`${data.zone.name} Monsters`, { family: "Zone" })}
  description={`The ordinary monsters of ${data.zone.name} with their levels: ${data.monsters
    .slice(0, 8)
    .map((monster) => monster.name)
    .join(", ")}.`}
  path={`/zones/${data.zone.id}/monsters`}
/>

<ZoneSection topic="monster" title="Monsters">
  {#each data.monsters as monster (monster.id)}
    <ZoneTile
      href="/monsters/{monster.id}"
      name={monster.name}
      image={monster.visual_public_path}
      note={[
        describeLevels(monster.level_min, monster.level_max),
        monster.season && `only during ${SEASONS[monster.season].name}`,
      ]
        .filter(Boolean)
        .join(", ")}
      map={data.zone.has_map_bounds && monster.hasMap
        ? { type: "monster", id: monster.id }
        : null}
    />
  {/each}
</ZoneSection>
