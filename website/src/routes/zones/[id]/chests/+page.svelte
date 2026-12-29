<script lang="ts">
  import Box from "@lucide/svelte/icons/box";
  import Fish from "@lucide/svelte/icons/fish";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import Seo from "#lib/components/Seo.svelte";
  import ZoneSection from "#lib/components/zone/ZoneSection.svelte";
  import ZoneTile from "#lib/components/zone/ZoneTile.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import type { ZoneChest } from "#lib/types/zones.ts";
  import { formatNumber, formatRange } from "#lib/utils/format.ts";

  let { data } = $props();
  const mapped = $derived(data.zone.has_map_bounds);

  function contents(chest: ZoneChest) {
    const gold =
      chest.gold_max === 0
        ? null
        : chest.gold_min === chest.gold_max
          ? `${formatNumber(chest.gold_min)} gold`
          : `${formatRange(chest.gold_min, chest.gold_max)} gold`;
    return [
      gold ?? chest.item_reward_name,
      chest.key_required_name && `needs ${chest.key_required_name}`,
    ]
      .filter(Boolean)
      .join(", ");
  }
</script>

<Seo
  title={detailTitle(`${data.zone.name} Chests`, { family: "Zone" })}
  description={`Every chest and gathering spot in ${data.zone.name}, with gold, keys and map links.`}
  path={`/zones/${data.zone.id}/chests`}
/>

{#if data.chests.length}
  <ZoneSection topic="loot" title="Chests">
    {#each data.chests as chest (chest.id)}
      <ZoneTile
        href="/chests/{chest.id}"
        name={chest.key_required_name ? "Locked Chest" : "Chest"}
        image={chest.visual_public_path}
        icon={Box}
        note={contents(chest)}
        map={mapped && chest.position_x !== null
          ? { type: "chest", id: chest.id, name: "this chest" }
          : null}
      />
    {/each}
  </ZoneSection>
{/if}

{#if data.resources.length}
  <ZoneSection topic="loot" title="Resources">
    {#each data.resources as resource (resource.id)}
      <ZoneTile
        href="/gather-items/{resource.id}"
        name={resource.name}
        image={resource.visual_public_path}
        icon={resource.is_fishing_spot ? Fish : Sparkles}
        note={resource.spawn_count === 1
          ? "1 place"
          : `${formatNumber(resource.spawn_count)} places`}
        map={mapped ? { type: "resource", id: resource.id } : null}
      />
    {/each}
  </ZoneSection>
{/if}
