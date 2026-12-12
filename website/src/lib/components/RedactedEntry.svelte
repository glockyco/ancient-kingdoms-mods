<!--
  A placeholder for content the compendium leaves out. Its label opens the
  reason on hover, tap or key press, like "rounded".
-->
<script lang="ts">
  import { onDestroy } from "svelte";
  import * as Popover from "#lib/components/ui/popover/index.ts";
  import {
    REDACTED_HOVER,
    redactedCountLabel,
    type RedactedKind,
  } from "#lib/utils/redacted.ts";

  let {
    kind,
    slot = true,
    count = 1,
  }: {
    kind: RedactedKind;
    /** The dashed slot stands where an icon would, so names stay aligned in lists. */
    slot?: boolean;
    count?: number;
  } = $props();

  let open = $state(false);
  let closing: ReturnType<typeof setTimeout> | undefined;

  function hover(pointer: PointerEvent) {
    if (pointer.pointerType !== "mouse") return;
    clearTimeout(closing);
    open = true;
  }

  function leave(pointer: PointerEvent) {
    if (pointer.pointerType !== "mouse") return;
    closing = setTimeout(() => (open = false), 150);
  }

  onDestroy(() => clearTimeout(closing));
</script>

<span
  class={slot
    ? "inline-flex items-center gap-2 align-middle text-muted-foreground"
    : "whitespace-nowrap text-muted-foreground"}
>
  {#if slot}<span
      class="inline-flex size-7 shrink-0 rounded-md border border-dashed border-current opacity-60"
      aria-hidden="true"

    ></span>{:else}<!-- Inline in running text: a dashed box sized to the line stands where the icon would, on the surrounding baseline. --><span
      class="mr-[0.3em] inline-block size-[1.1em] rounded-[0.2em] border border-dashed border-current align-[-0.2em] opacity-60"
      aria-hidden="true"
    ></span>{/if}<Popover.Root bind:open>
    <Popover.Trigger
      class="cursor-help underline decoration-muted-foreground decoration-dotted underline-offset-4"
      onpointerenter={hover}
      onpointerleave={leave}
    >
      {redactedCountLabel(kind, count)}
    </Popover.Trigger><Popover.Content
      class="w-64 p-3 text-sm leading-normal"
      onpointerenter={hover}
      onpointerleave={leave}
      onOpenAutoFocus={(event) => event.preventDefault()}
    >
      {REDACTED_HOVER}
    </Popover.Content>
  </Popover.Root>
</span>
