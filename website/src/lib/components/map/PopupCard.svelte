<script lang="ts" module>
  export type PopupMode = "card" | { expanded: boolean; toggle: () => void };
</script>

<script lang="ts">
  import ChevronUp from "@lucide/svelte/icons/chevron-up";
  import * as Card from "#lib/components/ui/card/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import type { Snippet } from "svelte";

  interface Props {
    title: string;
    subtitle?: string;
    titleClass?: string;
    detailsUrl?: string | null;
    onClose: () => void;
    onFocusClick?: () => void;
    children: Snippet;
    mode?: PopupMode;
  }

  let {
    title,
    subtitle,
    titleClass = "",
    detailsUrl = null,
    onClose,
    onFocusClick,
    children,
    mode = "card",
  }: Props = $props();

  const titleId = $props.id();
  let cardClass = $derived(
    mode !== "card"
      ? "w-full min-h-0 gap-0 border-0 bg-transparent py-0 shadow-none"
      : "absolute right-4 top-4 z-10 w-80 gap-0 bg-background/95 py-0 backdrop-blur supports-[backdrop-filter]:bg-background/80",
  );
</script>

<Card.Root class={cardClass}>
  <Card.Header
    class={mode === "card"
      ? "!gap-0 border-b !py-2"
      : "shrink-0 !gap-0 border-b px-3 pb-2 pt-1"}
  >
    <div class="flex items-start justify-between gap-2">
      {#if mode === "card"}
        <div>
          <Card.Title level={2} class="text-base {titleClass}">
            {title}
          </Card.Title>
          {#if subtitle}
            <p class="text-sm text-muted-foreground">{subtitle}</p>
          {/if}
        </div>
      {:else}
        <button
          type="button"
          class="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          aria-expanded={mode.expanded}
          aria-label={mode.expanded ? "Show more map" : "Expand details"}
          aria-describedby={titleId}
          onclick={mode.toggle}
        >
          <ChevronUp
            aria-hidden="true"
            size={20}
            class="shrink-0 text-muted-foreground {mode.expanded
              ? 'rotate-180'
              : ''}"
          />
          <span id={titleId} class="min-w-0 [overflow-wrap:anywhere]">
            <span
              class="block text-base font-semibold leading-tight {titleClass}"
            >
              {title}
            </span>
            {#if subtitle}<span class="block text-sm text-muted-foreground">
                {subtitle}
              </span>{/if}
          </span>
        </button>
      {/if}
      <div class="flex shrink-0 gap-1">
        {#if onFocusClick}
          <Button
            variant="ghost"
            size="sm"
            onclick={onFocusClick}
            class="h-8 w-8 pointer-coarse:size-11 cursor-pointer p-0"
            title="Focus on Map"
          >
            <span class="sr-only">Focus on Map</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v4" />
              <path d="M12 18v4" />
              <path d="M2 12h4" />
              <path d="M18 12h4" />
            </svg>
          </Button>
        {/if}
        <Button
          variant="ghost"
          size="sm"
          onclick={onClose}
          class="h-8 w-8 pointer-coarse:size-11 cursor-pointer p-0"
        >
          <span class="sr-only">Close</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </Button>
      </div>
    </div>
  </Card.Header>

  <Card.Content
    class="min-h-0 space-y-1.5 overflow-y-auto py-2 text-sm {mode === 'card'
      ? 'max-h-[calc(100dvh-10rem)]'
      : 'overscroll-contain'}"
  >
    {@render children()}
  </Card.Content>

  {#if detailsUrl}
    <a
      href={detailsUrl}
      class="block shrink-0 border-t py-2 text-center text-sm text-primary hover:underline"
    >
      View Details
    </a>
  {/if}
</Card.Root>
