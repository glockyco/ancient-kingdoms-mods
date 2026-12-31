<!-- @component
  The stages of an event in order, with how long each lasts. Side by side on
  wide screens and stacked on small ones.
-->
<script lang="ts" module>
  import type { Snippet } from "svelte";
  import type { Topic } from "#lib/icons/topics.ts";

  export type StageTone = "neutral" | "warning" | "danger" | "success";

  export interface EventStage {
    name: string;
    topic: Topic;
    tone: StageTone;
    /** How long the stage lasts, such as "up to 20 min". */
    time?: string;
    text: string | Snippet;
  }

  const MARKER_TONES: Record<StageTone, string> = {
    neutral: "bg-muted text-foreground ring-border",
    warning:
      "bg-amber-500/15 text-amber-700 ring-amber-500/40 dark:text-amber-400",
    danger: "bg-red-500/15 text-red-700 ring-red-500/40 dark:text-red-400",
    success:
      "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 dark:text-emerald-400",
  };
</script>

<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";

  let { stages }: { stages: readonly EventStage[] } = $props();
</script>

<ol class="lg:grid lg:grid-cols-3">
  {#each stages as stage, i (stage.name)}
    <li class="relative flex gap-4 pb-6 last:pb-0 lg:block lg:pr-6 lg:pb-0">
      {#if i < stages.length - 1}
        <!-- Connector to the next stage: vertical below the marker when stacked, horizontal beside it in columns. -->
        <span
          aria-hidden="true"
          class="absolute top-11 bottom-2 left-[1.125rem] w-px bg-muted-foreground/40 lg:top-[1.125rem] lg:right-3 lg:bottom-auto lg:left-12 lg:h-px lg:w-auto"
        ></span>
      {/if}
      <span
        class="flex size-9 shrink-0 items-center justify-center rounded-full ring-1 ring-inset {MARKER_TONES[
          stage.tone
        ]}"
      >
        <TopicIcon plain topic={stage.topic} class="size-4" />
      </span>
      <div class="min-w-0 pt-1.5 lg:mt-3 lg:pt-0">
        <p class="flex flex-wrap items-baseline gap-x-2">
          <span class="font-semibold text-foreground">{stage.name}</span>
          {#if stage.time}
            <span class="text-sm text-muted-foreground tabular-nums">
              {stage.time}
            </span>
          {/if}
        </p>
        <p class="mt-1 text-sm leading-relaxed text-muted-foreground">
          {#if typeof stage.text === "string"}
            {stage.text}
          {:else}
            {@render stage.text()}
          {/if}
        </p>
      </div>
    </li>
  {/each}
</ol>
