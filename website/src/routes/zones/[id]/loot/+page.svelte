<script lang="ts">
  import { snapshot } from "$app/navigation";
  import Package from "@lucide/svelte/icons/package";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import ZoneTile from "#lib/components/zone/ZoneTile.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import { getClassConfig } from "#lib/utils/classes.ts";
  import { formatEquipmentCategory, formatPercent } from "#lib/utils/format.ts";

  let { data } = $props();

  let playerClass = $state("");
  snapshot({
    id: "zone-loot",
    capture: () => playerClass,
    restore: (value) => {
      playerClass = value;
    },
    reset: () => {
      playerClass = "";
    },
  });
  const classes = $derived(
    [
      ...new Set(
        data.loot.flatMap((boss) => boss.drops.flatMap((d) => d.classes)),
      ),
    ].sort(),
  );
  const shown = $derived(
    data.loot
      .map((boss) => ({
        ...boss,
        drops: boss.drops.filter(
          (drop) =>
            !playerClass ||
            !drop.classes.length ||
            drop.classes.includes(playerClass),
        ),
      }))
      .filter((boss) => boss.drops.length),
  );
</script>

<Seo
  title={detailTitle(`${data.zone.name} Loot`, { family: "Zone" })}
  description={`What the bosses and elites of ${data.zone.name} drop, with chances: ${data.loot.map((boss) => boss.name).join(", ")}.`}
  path={`/zones/${data.zone.id}/loot`}
/>

{#if classes.length}
  <label class="js-only flex items-center gap-3">
    Show Loot For
    <select
      class="h-11 rounded-lg border bg-background px-3 text-base"
      bind:value={playerClass}
    >
      <option value="">All Classes</option>
      {#each classes as id (id)}
        <option value={id}>{getClassConfig(id).name}</option>
      {/each}
    </select>
  </label>
{/if}

{#if data.fatecharm}
  <!-- Source: server-scripts/Monster.cs:OnDeath — a Fatecharm raises a boss's equipment drops to at least two. -->
  <ul class="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
    <ZoneTile
      href="/items/{data.fatecharm.id}"
      name={data.fatecharm.name}
      image={data.fatecharm.image}
      note="The next boss drops at least two pieces of equipment"
    />
    <ZoneTile
      href="/items/{data.fatecharm.fragment_id}"
      name={data.fatecharm.fragment_name}
      image={data.fatecharm.fragment_image}
      note="{data.fatecharm.fragments} make one Fatecharm"
    />
  </ul>
{/if}

{#each shown as boss (boss.id)}
  <section class="border-t pt-6">
    <h2 class="mb-3 text-xl font-semibold">
      <a
        href="/monsters/{boss.id}"
        class="inline-flex items-center gap-3 hover:underline"
      >
        <EntityIcon
          src={boss.image ? `/${boss.image}` : null}
          alt=""
          size={48}
          bordered={false}
        />
        {boss.name}
      </a>
    </h2>
    <ul class="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
      {#each boss.drops as drop (drop.id)}
        <li class="flex min-h-12 min-w-0 items-center gap-3 py-1">
          <ItemLink
            itemId={drop.id}
            itemName={drop.name}
            lazyTooltip
            imageAvailable={drop.image}
            quality={drop.quality}
            fallback={Package}
            variant="reference"
            iconOnly
            size={40}
          />
          <span class="min-w-0">
            <a
              href="/items/{drop.id}"
              class="reference-link block font-medium"
              tabindex="-1"
              aria-hidden="true"
            >
              {drop.name}
            </a>
            <span class="block text-sm text-muted-foreground">
              {[
                drop.slot && formatEquipmentCategory(drop.slot),
                formatPercent(drop.chance, {
                  decimals: 1,
                  trailingZeros: true,
                }),
              ]
                .filter(Boolean)
                .join(", ")}
            </span>
          </span>
        </li>
      {/each}
    </ul>
  </section>
{/each}
