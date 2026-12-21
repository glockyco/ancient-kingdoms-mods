<script lang="ts" generics="T">
  import type { Snippet } from "svelte";
  import { scheduleDeferredTask } from "#lib/utils/defer.ts";
  import { loadMapItemIconPaths } from "#lib/queries/popup.ts";
  import RetryDetails from "./RetryDetails.svelte";

  type Paths = Record<string, string | null> | null;

  let {
    id,
    name,
    load,
    itemIds,
    children,
  }: {
    id: string;
    name: string;
    load: (id: string) => Promise<T>;
    itemIds: (details: T) => string[];
    children: Snippet<[T | null, boolean, Paths]>;
  } = $props();

  let attempt = $state(0);
  let details = $state.raw<T | null>(null);
  let paths = $state.raw<Paths>(null);
  let loading = $state(true);
  let failed = $state(false);

  $effect(() => {
    void attempt;
    const selected = id;
    let cancelled = false;
    loading = true;
    failed = false;
    details = null;
    paths = null;

    async function fetchDetails() {
      try {
        const data = await load(selected);
        if (cancelled) return;
        details = data;
        const icons = await loadMapItemIconPaths(itemIds(data));
        if (!cancelled) paths = icons;
      } catch {
        if (!cancelled) failed = true;
      } finally {
        if (!cancelled) loading = false;
      }
    }

    const cancel = scheduleDeferredTask(() => {
      void fetchDetails();
    });
    return () => {
      cancelled = true;
      cancel();
    };
  });
</script>

<span role="status" class="sr-only">
  {#if loading}Loading details for {name}…{:else if !failed}Details ready for {name}.{/if}
</span>
{#if failed}
  <RetryDetails
    message="Some details couldn’t load. Check your connection and try again."
    retry={() => attempt++}
  />
{/if}
{@render children(details, loading, paths)}
