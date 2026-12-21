<script lang="ts">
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
    /** When true, removes absolute positioning for use inside a drawer */
    mode?: "card" | "drawer";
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

  let cardClass = $derived(
    mode === "drawer"
      ? "w-full gap-0 border-0 bg-transparent py-0 shadow-none"
      : "absolute right-4 top-4 z-10 w-80 gap-0 bg-background/95 py-0 backdrop-blur supports-[backdrop-filter]:bg-background/80",
  );
</script>

<Card.Root class={cardClass}>
  <Card.Header class="!gap-0 border-b !py-2">
    <div class="flex items-start justify-between gap-2">
      <div>
        <Card.Title class="text-base {titleClass}">{title}</Card.Title>
        {#if subtitle}
          <p class="text-sm text-muted-foreground">{subtitle}</p>
        {/if}
      </div>
      <div class="flex shrink-0 gap-1">
        {#if onFocusClick}
          <Button
            variant="ghost"
            size="sm"
            onclick={onFocusClick}
            class="h-8 w-8 pointer-coarse:size-11 cursor-pointer p-0"
            title="Focus on map"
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
    class="max-h-[calc(100dvh-10rem)] space-y-1.5 overflow-y-auto py-2 text-sm"
  >
    {@render children()}
  </Card.Content>

  {#if detailsUrl}
    <a
      href={detailsUrl}
      class="block border-t py-2 text-center text-sm text-primary hover:underline"
    >
      View Details
    </a>
  {/if}
</Card.Root>
