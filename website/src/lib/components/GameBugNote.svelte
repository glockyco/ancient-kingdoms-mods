<script lang="ts">
  import type { Snippet } from "svelte";
  import { Alert } from "#lib/components/ui/alert/index.ts";
  import {
    gameBugs,
    type GameBug,
    type GameBugId,
  } from "#lib/data/game-bugs.ts";

  let { id, children }: { id: GameBugId; children?: Snippet } = $props();
  const bug: GameBug = $derived(gameBugs[id]);
</script>

<Alert variant="warning" role="note" class="my-3 block space-y-1">
  <strong>
    {bug.review.status === "unresolved"
      ? "Previously reported game bug"
      : "Known game bug"}
  </strong>
  <div>
    {#if children}{@render children()}{:else}{bug.summary}{/if}
  </div>
  <a
    class="inline-flex min-h-6 items-center underline underline-offset-2"
    href={"/known-bugs#" + id}
  >
    View report and evidence<span class="sr-only"> for {bug.title}</span>
  </a>
</Alert>
