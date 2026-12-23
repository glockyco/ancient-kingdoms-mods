<script lang="ts" generics="T extends string | number">
  import type { Snippet } from "svelte";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import { Button } from "#lib/components/ui/button/index.js";

  interface Props {
    id?: string;
    label: string;
    value: T;
    index: number;
    count: number;
    onselectindex: (index: number) => void;
    children: Snippet;
  }
  let {
    id,
    label,
    value = $bindable(),
    index,
    count,
    onselectindex,
    children,
  }: Props = $props();
</script>

<div class="@container">
  <div class="grid grid-cols-2 gap-2 @lg:grid-cols-[auto_minmax(0,1fr)_auto]">
    <div class="relative col-span-2 min-w-0 @lg:order-2 @lg:col-span-1">
      <select
        {id}
        bind:value
        aria-label={label}
        class="field-text h-11 w-full appearance-none rounded-md border bg-background px-3 pr-10 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {@render children()}
      </select>
      <ChevronDown
        class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
    <Button
      type="button"
      variant="outline"
      class="h-11 @lg:order-1"
      disabled={index <= 0}
      onclick={() => onselectindex(index - 1)}
    >
      Previous<span class="sr-only"> {label.toLowerCase()}</span>
    </Button>
    <Button
      type="button"
      variant="outline"
      class="h-11 @lg:order-3"
      disabled={index >= count - 1}
      onclick={() => onselectindex(index + 1)}
    >
      Next<span class="sr-only"> {label.toLowerCase()}</span>
    </Button>
  </div>
</div>
