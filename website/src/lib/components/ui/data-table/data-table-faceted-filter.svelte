<script lang="ts" generics="TData extends RowData, TValue">
  import type { RowData } from "@tanstack/table-core";
  import CirclePlusIcon from "@lucide/svelte/icons/circle-plus";
  import CheckIcon from "@lucide/svelte/icons/check";
  import XIcon from "@lucide/svelte/icons/x";
  import type { Column } from "./create-table.js";
  import { SvelteSet } from "svelte/reactivity";
  import * as Command from "#lib/components/ui/command/index.ts";
  import * as Popover from "#lib/components/ui/popover/index.ts";
  import { keepKeyboardClosedAfterTouch } from "#lib/components/ui/popover/touch-auto-focus.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { cn } from "#lib/utils.js";
  import { Separator } from "#lib/components/ui/separator/index.ts";
  import { Badge } from "#lib/components/ui/badge/index.ts";
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import type { Topic } from "#lib/icons/topics.ts";
  import { formatNumber } from "#lib/utils/format.ts";

  let {
    column,
    title,
    options,
    counts,
  }: {
    column: Column<TData, TValue>;
    title: string;
    options: {
      label: string;
      value: string;
      icon?: Topic;
    }[];
    counts?: Map<string, number>;
  } = $props();

  const autoFacets = $derived(column?.getFacetedUniqueValues());
  const facets = $derived(counts ?? autoFacets);
  const selectedValues = $derived(
    new SvelteSet(column?.getFilterValue() as string[]),
  );
</script>

<div class="flex items-center gap-1">
  <Popover.Root>
    <Popover.Trigger>
      {#snippet child({ props })}
        <Button
          {...props}
          variant="outline"
          size="sm"
          class="h-8 border-dashed"
        >
          <CirclePlusIcon class="mr-2 h-4 w-4" />
          {title}
          {#if selectedValues.size > 0}
            <Separator orientation="vertical" class="mx-2 h-4" />
            <Badge
              variant="secondary"
              class="rounded-sm px-1 font-normal lg:hidden"
            >
              {formatNumber(selectedValues.size)}
            </Badge>
            <div class="hidden space-x-1 lg:flex">
              {#if selectedValues.size > 2}
                <Badge variant="secondary" class="rounded-sm px-1 font-normal">
                  {formatNumber(selectedValues.size)} Selected
                </Badge>
              {:else}
                {#each options.filter( (opt) => selectedValues.has(opt.value) ) as option (option.value)}
                  <Badge
                    variant="secondary"
                    class="rounded-sm px-1 font-normal"
                  >
                    {option.label}
                  </Badge>
                {/each}
              {/if}
            </div>
          {/if}
        </Button>
      {/snippet}
    </Popover.Trigger>
    <Popover.Content
      class="w-[250px] p-0"
      align="start"
      onOpenAutoFocus={keepKeyboardClosedAfterTouch}
    >
      <Command.Root>
        <Command.Input
          placeholder="Search {title.toLowerCase()} options"
          aria-label="{title} filter"
        />
        <Command.List>
          <Command.Empty>No results found.</Command.Empty>
          <Command.Group>
            {#each options as option (option.value)}
              {@const isSelected = selectedValues.has(option.value)}
              <Command.Item
                onSelect={() => {
                  if (isSelected) {
                    selectedValues.delete(option.value);
                  } else {
                    selectedValues.add(option.value);
                  }
                  const filterValues = Array.from(selectedValues);
                  column?.setFilterValue(
                    filterValues.length ? filterValues : undefined,
                  );
                }}
              >
                <div
                  class={cn(
                    "border-primary me-2 flex size-4 items-center justify-center rounded-sm border",
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : "opacity-50 [&_svg]:invisible",
                  )}
                >
                  <CheckIcon class="size-4" />
                </div>
                {#if option.icon}
                  <TopicIcon
                    plain
                    topic={option.icon}
                    class="text-muted-foreground"
                  />
                {/if}

                <span>{option.label}</span>
                {#if facets?.get(option.value)}
                  <span
                    class="ms-auto flex min-w-5 items-center justify-center font-mono text-sm"
                  >
                    {formatNumber(facets.get(option.value)!)}
                  </span>
                {/if}
              </Command.Item>
            {/each}
          </Command.Group>
          {#if selectedValues.size > 0}
            <Command.Separator />
            <Command.Group>
              <Command.Item
                onSelect={() => column?.setFilterValue(undefined)}
                class="justify-center text-center"
              >
                Clear Filters
              </Command.Item>
            </Command.Group>
          {/if}
        </Command.List>
      </Command.Root>
    </Popover.Content>
  </Popover.Root>
  {#if selectedValues.size > 0}
    <Button
      variant="ghost"
      size="sm"
      class="h-8 px-2"
      aria-label="Clear {title} filter"
      onclick={() => column?.setFilterValue(undefined)}
    >
      <XIcon class="h-4 w-4" />
    </Button>
  {/if}
</div>
