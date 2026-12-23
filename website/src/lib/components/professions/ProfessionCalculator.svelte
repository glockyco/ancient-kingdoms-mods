<script lang="ts">
  import type { Snippet } from "svelte";
  let {
    title,
    reset,
    controls,
    children,
    extra,
    resultId,
  }: {
    title: string;
    reset: () => void;
    controls: Snippet;
    children: Snippet;
    extra?: Snippet;
    resultId?: string;
  } = $props();
</script>

<div class="overflow-hidden rounded-xl border bg-muted/20">
  <div class="grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
    <div class="min-w-0 space-y-5 p-5 lg:p-7">
      <div class="flex items-center justify-between gap-3">
        <h3 class="font-semibold">{title}</h3>
        <button
          class="js-only min-h-11 px-1 text-sm reference-link"
          type="button"
          onclick={reset}
        >
          Reset
        </button>
      </div>
      {@render controls()}
    </div>
    <div
      id={resultId}
      class="min-w-0 border-t bg-background/60 p-5 md:border-t-0 md:border-l lg:p-7"
    >
      {@render children()}
    </div>
  </div>
  {@render extra?.()}
</div>
