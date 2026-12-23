<script lang="ts">
  import type { Snippet } from "svelte";
  import EvidenceNote from "./EvidenceNote.svelte";
  import {
    gameBugs,
    type GameBug,
    type GameBugId,
  } from "#lib/data/game-bugs.ts";

  let { id, children }: { id: GameBugId; children?: Snippet } = $props();
  const bug: GameBug = $derived(gameBugs[id]);
</script>

<EvidenceNote risk={bug.review.status === "supported" && bug.risk}>
  {#if bug.review.status === "unresolved"}
    Last seen in {(bug.reproducedAgain ?? bug.observed).version}. {bug.summary}
  {:else if children}
    {@render children()}
  {:else if !bug.shortLabel}
    {bug.note ?? bug.summary}
  {/if}
  <a class="reference-link inline-block min-h-6" href={"/known-bugs#" + id}>
    {bug.review.status === "supported" && bug.shortLabel
      ? bug.shortLabel
      : "Bug report"}<span class="sr-only"> for {bug.title}</span>
  </a>
</EvidenceNote>
