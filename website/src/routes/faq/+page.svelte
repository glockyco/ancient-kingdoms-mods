<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import { onMount } from "svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import SceneBanner from "#lib/components/SceneBanner.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import { FAQ } from "#lib/data/faq.ts";

  let { data } = $props();

  /** Open the question a link or search result points to. */
  function openLinked() {
    const target = document.getElementById(location.hash.slice(1));
    if (target instanceof HTMLDetailsElement) target.open = true;
  }
  onMount(openLinked);
</script>

<svelte:window onhashchange={openLinked} />

<Seo
  title="FAQ - Ancient Kingdoms"
  description="Short answers to the questions Ancient Kingdoms players ask most: rare spawns, respawn timers, mercenaries, resistances, augments, molds, resets and saves."
  path="/faq"
/>
<div class="container mx-auto max-w-4xl px-4 py-8 sm:px-8">
  <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "FAQ" }]} />
  <header class="page-heading">
    <h1 class="text-3xl font-bold">Frequently Asked Questions</h1>
  </header>
  <div class="mt-6 space-y-8">
    {#each FAQ as topic (topic.id)}
      <section
        id={topic.id}
        aria-labelledby="{topic.id}-title"
        class="scroll-mt-24 overflow-hidden rounded-xl border bg-card"
      >
        <SceneBanner
          id="{topic.id}-title"
          title={topic.title}
          scene={data.pictures[topic.scene].src}
          sceneY={topic.sceneY}
        />
        <div class="divide-y">
          {#each topic.entries as entry (entry.id)}
            <details id={entry.id} class="group scroll-mt-24">
              <summary
                class="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2 font-medium hover:bg-muted/40 sm:px-5 [&::-webkit-details-marker]:hidden"
              >
                <EntityIcon
                  src={data.pictures[entry.image].src}
                  alt=""
                  size={36}
                />
                <span class="flex-1">{entry.question}</span>
                <ChevronDown
                  class="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div class="pr-4 pb-4 pl-4 sm:pr-5 sm:pl-17">
                <p class="max-w-prose leading-relaxed text-muted-foreground">
                  {entry.answer}
                </p>
                {#if entry.links.length}
                  <p class="mt-1 flex flex-wrap gap-x-5 text-sm">
                    {#each entry.links as link (link.href)}
                      <a
                        href={link.href}
                        class="reference-link inline-flex min-h-9 items-center"
                      >
                        {link.label}
                      </a>
                    {/each}
                  </p>
                {/if}
              </div>
            </details>
          {/each}
        </div>
      </section>
    {/each}
  </div>
</div>
