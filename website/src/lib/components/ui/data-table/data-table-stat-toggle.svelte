<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { Badge } from "#lib/components/ui/badge/index.ts";
  import { Separator } from "#lib/components/ui/separator/index.ts";
  import { cn } from "#lib/utils.js";
  import { formatNumber } from "#lib/utils/format.ts";

  let {
    open = $bindable(false),
    selectedCount = 0,
    mode = "all",
  }: {
    open?: boolean;
    selectedCount?: number;
    mode?: "any" | "all";
  } = $props();
</script>

<Button
  variant="outline"
  size="sm"
  class="h-8 self-center border-dashed"
  onclick={() => (open = !open)}
>
  <TopicIcon plain topic="combat" class="mr-2 h-4 w-4" />
  Stats
  {#if selectedCount > 0}
    <Separator orientation="vertical" class="mx-2 h-4" />
    <Badge variant="secondary" class="rounded-sm px-1 font-normal">
      {formatNumber(selectedCount)} ({mode === "all" ? "All" : "Any"})
    </Badge>
  {/if}
  <ChevronDownIcon
    class={cn("ml-2 h-4 w-4 transition-transform", open && "rotate-180")}
  />
</Button>
