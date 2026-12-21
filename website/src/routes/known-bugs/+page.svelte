<script lang="ts">
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import { gameBugs, type GameBug } from "#lib/data/game-bugs.ts";
  const entries: [string, GameBug][] = Object.entries(gameBugs);
</script>

<Seo
  title="Known Bugs - Ancient Kingdoms"
  description="Reproduced Ancient Kingdoms game bugs, ways to avoid them, affected builds and screenshots."
  path="/known-bugs"
/>
<div class="container mx-auto max-w-5xl px-4 py-8 sm:px-8">
  <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Known Bugs" }]} />
  <header class="page-heading" id="reports">
    <h1 class="text-3xl font-bold">Known Bugs</h1>
    <p class="lead">
      These issues were reproduced in Ancient Kingdoms. Each report lists the
      build tested in game and a separate review of the code or game data. Later
      patches may change the result.
    </p>
  </header>
  <nav aria-label="Game bug reports" class="mb-8 grid gap-x-6 md:grid-cols-2">
    {#each entries as [id, bug] (id)}
      <a href={"#" + id} class="reference-link flex min-h-11 items-center py-2">
        {bug.title}
      </a>
    {/each}
  </nav>
  {#each entries as [id, bug] (id)}
    <article
      {id}
      aria-labelledby={id + "-title"}
      class="scroll-mt-24 space-y-3 border-t py-7"
    >
      <h2 id={id + "-title"} class="text-xl font-semibold">
        <a href={"#" + id} class="hover:underline">{bug.title}</a>
      </h2>
      {#if bug.review.status === "unresolved"}<p class="font-medium">
          Historical observation · Needs another in-game check
        </p>{/if}
      <p>{bug.summary}</p>
      <dl class="grid gap-2 sm:grid-cols-[9rem_1fr]">
        <dt class="font-semibold">Who it affects</dt>
        <dd>{bug.affected}</dd>
        <dt class="font-semibold">What to do</dt>
        <dd>{bug.workaround}</dd>
        <dt class="font-semibold">Reproduced on</dt>
        <dd>{bug.observed.version} (Steam {bug.observed.build})</dd>
        {#if bug.reproducedAgain}
          <dt class="font-semibold">Reproduced again</dt>
          <dd>
            {bug.reproducedAgain.version} (Steam {bug.reproducedAgain.build})
          </dd>
        {/if}
        <dt class="font-semibold">Reviewed on</dt>
        <dd>
          {bug.review.version} (Steam {bug.review.build}) · {bug.review
            .evidence}{bug.review.status === "supported"
            ? " review supports the cause"
            : " only, outcome unconfirmed"}
        </dd>
      </dl>
      <details class="rounded-lg border bg-card px-4">
        <summary class="cursor-pointer py-3 font-medium">
          Steps and evidence{bug.images.length
            ? " (" +
              bug.images.length +
              " " +
              (bug.images.length === 1 ? "screenshot" : "screenshots") +
              ")"
            : ""}
        </summary>
        <div class="space-y-3 pb-4">
          <ol class="list-decimal space-y-2 pl-5">
            {#each bug.steps as step (step)}<li>{step}</li>{/each}
          </ol>
          <p><strong>Expected result</strong> — {bug.expected}</p>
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
      <a
        class="reference-link inline-flex min-h-8 items-center text-sm"
        href="#reports"
      >
        Back to reports
      </a>
    </article>
  {/each}
</div>
