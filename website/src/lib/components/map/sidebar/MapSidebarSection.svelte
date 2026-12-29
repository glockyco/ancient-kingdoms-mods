<script lang="ts">
  import EntityGlyph from "#lib/components/EntityGlyph.svelte";
  import { TOPICS, type Topic } from "#lib/icons/topics.ts";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";

  interface Props {
    title: string;
    topic?: Topic;
    /** Color for the icon indicator (CSS color string) */
    iconColor?: string;
    /** Whether the section is expanded */
    expanded?: boolean;
    /** Callback when expanded state changes */
    onExpandedChange?: (expanded: boolean) => void;
    /** Toggle state: "all" = all checked, "some" = indeterminate, "none" = none checked */
    toggleState?: "all" | "some" | "none";
    /** Callback when toggle is clicked */
    onToggleAll?: () => void;
    /** Children to render inside the section */
    children: import("svelte").Snippet;
  }

  let {
    title,
    topic,
    iconColor,
    expanded = $bindable(true),
    onExpandedChange,
    toggleState,
    onToggleAll,
    children,
  }: Props = $props();

  const id = $props.id();

  function toggle() {
    expanded = !expanded;
    onExpandedChange?.(expanded);
  }
</script>

<div class="border-b border-border last:border-b-0">
  <div class="flex items-center pl-1">
    {#if toggleState !== undefined && onToggleAll}
      <label
        class="grid size-11 shrink-0 cursor-pointer place-items-center rounded hover:bg-muted/50 focus-within:ring-2 focus-within:ring-ring"
      >
        <input
          type="checkbox"
          checked={toggleState === "all"}
          indeterminate={toggleState === "some"}
          onchange={onToggleAll}
          class="size-4 rounded border-border accent-primary cursor-pointer"
          aria-label="Toggle all {title.toLowerCase()}"
        />
      </label>
    {/if}
    <button
      type="button"
      class="flex flex-1 items-center justify-between rounded pr-4 py-3 text-sm font-medium hover:bg-muted/50 transition-colors focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
      aria-expanded={expanded}
      aria-controls={expanded ? `section-${id}` : undefined}
      onclick={toggle}
    >
      <span class="flex items-center gap-2">
        {#if topic}
          <span style:color={iconColor}>
            <EntityGlyph icon={TOPICS[topic].icon} size={16} />
          </span>
        {/if}
        <span>{title}</span>
      </span>
      <ChevronDown
        class="h-4 w-4 text-muted-foreground transition-transform duration-200 {expanded
          ? 'rotate-180'
          : ''}"
      />
    </button>
  </div>

  {#if expanded}
    <div id="section-{id}" class="px-4 pb-3">
      {@render children()}
    </div>
  {/if}
</div>
