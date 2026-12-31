<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import { gameBugs, type GameBug } from "#lib/data/game-bugs.ts";
  const EVIDENCE: Record<GameBug["review"]["evidence"], string> = {
    source: "Game code",
    export: "Game data",
    "source and export": "Game code and data",
  };
  const entries: [string, GameBug][] = Object.entries(gameBugs);
</script>

<Seo
  title="Known Bugs - Ancient Kingdoms"
  description="Reproduced Ancient Kingdoms game bugs, ways to avoid them, affected builds and screenshots."
  path="/known-bugs"
/>
<div class="container mx-auto max-w-4xl px-4 py-8 sm:px-8">
  <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Known Bugs" }]} />
  <header class="page-heading scroll-mt-24" id="reports">
    <h1 class="text-3xl font-bold">Known Bugs</h1>
    <details class="mt-3">
      <summary
        class="w-fit cursor-pointer py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        Jump to a Report ({entries.length})
      </summary>
      <nav
        aria-label="Game bug reports"
        class="grid gap-x-6 text-sm sm:grid-cols-2"
      >
        {#each entries as [id, bug] (id)}
          <a href={"#" + id} class="reference-link flex min-h-10 items-center">
            {bug.title}
          </a>
        {/each}
      </nav>
    </details>
  </header>
  {#each entries as [id, bug] (id)}
    <article
      {id}
      aria-labelledby={id + "-title"}
      class="scroll-mt-24 border-t py-5"
    >
      <h2 id={id + "-title"} class="text-lg font-semibold">
        <a href={"#" + id} class="hover:underline">{bug.title}</a>
      </h2>
      {#if bug.review.status === "unresolved"}
        <p class="mt-2 text-sm font-medium">
          Last seen in {(bug.reproducedAgain ?? bug.observed).version}.
          Unconfirmed in later versions.
        </p>
      {/if}
      <p class="mt-1 max-w-prose leading-relaxed">{bug.summary}</p>
      {#if bug.workaround}
        <p class="mt-1 text-sm leading-6 text-muted-foreground">
          {bug.workaround}
        </p>
      {/if}
      <details class="group mt-2 text-sm">
        <summary
          class="flex min-h-10 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 py-1 text-muted-foreground hover:text-foreground"
        >
          <ChevronDown
            class="size-4 shrink-0 group-open:rotate-180"
            aria-hidden="true"
          />
          <span class="font-medium text-foreground">
            Test Details<span class="sr-only"> for {bug.title}</span>
          </span>
          {#if bug.images.length}
            <span>
              {bug.images.length}
              {bug.images.length === 1 ? "Screenshot" : "Screenshots"}
            </span>
          {/if}
        </summary>
        <div
          class="mt-1 space-y-4 rounded-lg border bg-muted/30 p-4 leading-6 [overflow-wrap:anywhere] sm:p-5"
        >
          <dl class="grid gap-x-4 gap-y-1 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <dt class="font-medium text-muted-foreground">Affected Players</dt>
            <dd>{bug.affected}</dd>
            <dt class="font-medium text-muted-foreground">Reproduced on</dt>
            <dd>{bug.observed.version} (Steam {bug.observed.build})</dd>
            {#if bug.reproducedAgain}
              <dt class="font-medium text-muted-foreground">
                Reproduced Again
              </dt>
              <dd>
                {bug.reproducedAgain.version} (Steam {bug.reproducedAgain
                  .build}){#if bug.reproducedAgain.method}, {bug.reproducedAgain
                    .method}{/if}
              </dd>
            {/if}
            <dt class="font-medium text-muted-foreground">Also Checked In</dt>
            <dd>
              {EVIDENCE[bug.review.evidence]}{bug.review.status === "unresolved"
                ? ", without a clear result"
                : ""}
            </dd>
          </dl>
          <h3 class="border-t pt-4 font-semibold">How to Reproduce</h3>
          <ol class="list-decimal space-y-2 pl-5">
            {#each bug.steps as step (step)}<li>{step}</li>{/each}
          </ol>
          <p><strong>Expected Result</strong> — {bug.expected}</p>
          <p class="[overflow-wrap:anywhere]">
            <strong>Cause</strong> — {bug.cause}
          </p>
          {#if bug.images.length}
            <div class="grid gap-4 md:grid-cols-2">
              {#each bug.images as [file, caption] (file)}
                {@const src = "/game-bugs/" + file + ".webp"}
                <figure>
                  <a class="block" href={src} data-sveltekit-reload>
                    <img
                      {src}
                      width="1400"
                      height="910"
                      alt={caption}
                      loading="lazy"
                      class="w-full rounded-md"
                    />
                  </a>
                  <figcaption class="mt-1 text-sm text-muted-foreground">
                    {caption}
                  </figcaption>
                </figure>
              {/each}
            </div>
          {/if}
        </div>
      </details>
    </article>
  {/each}
  <a
    class="reference-link inline-flex min-h-10 items-center text-sm"
    href="#reports"
  >
    Back to Reports
  </a>
</div>
