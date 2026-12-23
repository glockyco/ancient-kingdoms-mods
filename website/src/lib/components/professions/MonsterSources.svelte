<script lang="ts">
  import type { MonsterSource } from "#lib/types/item-sources.ts";
  import SeasonLabel from "#lib/components/SeasonLabel.svelte";
  import { formatPercent } from "#lib/utils/format.ts";
  let { sources }: { sources: readonly MonsterSource[] } = $props();
  const percent = (value: number) =>
    formatPercent(value, { decimals: 3, preserveNonzero: true });
</script>

<ul class="divide-y text-sm">
  {#each sources as source, i (source.monster_id + ":" + i)}
    <li class="flex flex-wrap justify-between gap-2 py-3">
      <div>
        <a class="reference-link" href="/monsters/{source.monster_id}">
          {source.monster_name}
        </a>
        {#each source.seasons as season (season)}<SeasonLabel {season} />{/each}
        <p class="text-muted-foreground">
          {source.zones.map((z) => z.zone_name).join(", ")}
        </p>
      </div>
      <div class="tabular-nums">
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
