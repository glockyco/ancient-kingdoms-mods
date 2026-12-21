<script lang="ts">
  let { full = false }: { full?: boolean } = $props();
</script>

{#if full}
  <section
    id="arrow-yield"
    aria-labelledby="arrow-yield-title"
    class="space-y-2 rounded-md border bg-muted/30 p-4 text-sm"
  >
    <h2 id="arrow-yield-title" class="text-base font-semibold">
      How many arrows do you get?
    </h2>
    <p>
      The tooltip says “A Pack of 25 Wooden Arrows.” In a test on version
      0.10.7.4,
      <a class="reference-link" href="/recipes/pack_100_arrows">
        crafting with one Heavy Lumber
      </a>
      added 100 arrows directly to the inventory. The Wandering Merchant’s delivery
      hasn’t been verified.
    </p>
    <p>
      A level 1 Warrior given the pack separately couldn’t open it. The pack
      remained in the inventory and yielded no arrows.
    </p>
  </section>
{:else}
  <p class="text-sm">
    The Pack 100 Arrows tooltip says 25. Crafting delivered 100 arrows in
    version 0.10.7.4.
    <a class="reference-link" href="/items/pack_100_arrows#arrow-yield">
      What was tested
    </a>
  </p>
{/if}
