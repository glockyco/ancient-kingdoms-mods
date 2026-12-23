<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import EvidenceNote from "./EvidenceNote.svelte";
  const result =
    "Crafting yielded 100 arrows in 0.10.7.4. The Pack 100 Arrows tooltip says 25.";
  let { full = false }: { full?: boolean } = $props();
</script>

<div id={full ? "arrow-yield" : undefined} class="scroll-mt-24">
  <EvidenceNote>
    {#if full}
      <details>
        <summary
          class="group flex cursor-pointer list-none flex-wrap items-center gap-x-1 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          {result}
          <span
            class="inline-flex items-center gap-1 font-medium text-foreground"
          >
            Test details <ChevronDown
              class="size-3.5 group-open:rotate-180"
              aria-hidden="true"
            />
          </span>
        </summary>
        <div class="mt-2 max-w-prose space-y-2">
          <p>
            On 21 December 2026 (Steam 27455029), crafting with <a
              class="reference-link"
              href="/recipes/pack_100_arrows"
            >
              one Heavy Lumber
            </a>
            added 100 arrows directly to inventory. The tooltip reads "A Pack of 25
            Wooden Arrows."
          </p>
          <p>
            A level 1 Warrior couldn't open a separately supplied pack. It
            stayed in the bag and gave no arrows. The Wandering Merchant's pack
            wasn't tested.
          </p>
        </div>
      </details>
    {:else}
      {result}
      <a
        class="reference-link inline-block min-h-6"
        href="/items/pack_100_arrows#arrow-yield"
      >
        Test details
      </a>
    {/if}
  </EvidenceNote>
</div>
