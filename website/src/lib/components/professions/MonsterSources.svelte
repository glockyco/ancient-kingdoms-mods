<script lang="ts">
  import CharacterLink from "#lib/components/professions/CharacterLink.svelte";
  import type { MonsterSource } from "#lib/types/item-sources.ts";
  import SeasonLabel from "#lib/components/SeasonLabel.svelte";
  import { formatPercent } from "#lib/utils/format.ts";
  let {
    sources,
    portraits,
    showName = true,
  }: {
    sources: readonly MonsterSource[];
    portraits: Record<string, string | null>;
    showName?: boolean;
  } = $props();
  const percent = (value: number) =>
    formatPercent(value, { decimals: 3, preserveNonzero: true });
</script>

<ul class="divide-y text-sm">
  {#each sources as source, i (source.monster_id + ":" + i)}
    <li
      class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3"
    >
      <div>
        {#if showName}<CharacterLink
            domain="monster"
            id={source.monster_id}
            name={source.monster_name}
            {portraits}
          />{/if}
        {#each source.seasons as season (season)}<SeasonLabel {season} />{/each}
        <p class:pl-10={showName} class="text-muted-foreground">
          {#each source.zones as zone, index (zone.zone_id)}{index
              ? ", "
              : ""}<a class="reference-link" href="/zones/{zone.zone_id}">
              {zone.zone_name}
            </a>{/each}
        </p>
      </div>
      <div class="ml-auto text-right tabular-nums">
        {#if source.per_kill_chance != null}{percent(source.per_kill_chance)} per
          kill
        {:else if source.is_distribution_roll || source.is_boss}{percent(
            source.drop_rate,
          )} per roll
        {:else}{percent(source.drop_rate)} per kill{/if}
        {#if source.per_kill_chance_with_fatecharm != null && source.per_kill_chance_with_fatecharm !== source.per_kill_chance}<p
            class="text-muted-foreground"
          >
            {percent(source.per_kill_chance_with_fatecharm)} per kill with Fatecharm
          </p>{/if}
      </div>
    </li>
  {/each}
</ul>
