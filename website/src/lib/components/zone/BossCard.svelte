<!-- @component
  A boss of a zone: a large portrait, its level and when it comes back.
-->
<script lang="ts">
  import type { ZoneMonster } from "#lib/types/zones.ts";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import { describeReturn } from "#lib/zones/describe.ts";
  import MapPin from "./MapPin.svelte";

  let { boss, mapped }: { boss: ZoneMonster; mapped: boolean } = $props();
</script>

<li class="relative">
  <a
    href="/monsters/{boss.id}"
    class="block h-full overflow-hidden rounded-xl border bg-card transition-colors hover:border-muted-foreground"
  >
    <span class="stage">
      {#if boss.visual_public_path}
        <img
          src={generatedImageAsset(boss.visual_public_path)}
          alt=""
          loading="lazy"
          decoding="async"
        />
      {/if}
    </span>
    <span class="block px-3 py-2.5">
      <span class="block font-semibold">{boss.name}</span>
      <span class="block text-sm">Level {boss.level_max}</span>
      <span class="block text-sm text-muted-foreground">
        {describeReturn(boss)}
      </span>
    </span>
  </a>
  {#if mapped}
    <span class="dark absolute top-1 right-1">
      <MapPin type="monster" id={boss.id} name={boss.name} />
    </span>
  {/if}
</li>

<style>
  /* The portraits are drawn for a dark ground, so it stays dark in both themes. */
  .stage {
    display: flex;
    height: 8.5rem;
    align-items: center;
    justify-content: center;
    background: radial-gradient(circle at 50% 55%, #1c2440, #05070f 65%);
  }
  img {
    max-width: 72%;
    height: 6.25rem;
    object-fit: contain;
    image-rendering: pixelated;
  }
  @media (max-width: 40rem) {
    .stage {
      height: 7rem;
    }
  }
</style>
