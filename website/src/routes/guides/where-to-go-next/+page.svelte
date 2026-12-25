<script lang="ts">
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import SceneBanner from "#lib/components/SceneBanner.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import { formatNumber } from "#lib/utils/format.ts";

  let { data } = $props();
</script>

<Seo
  title="Where to Go Next - Ancient Kingdoms"
  description="The order of dungeons and bosses in Ancient Kingdoms from level 30 to Old Valorath, with veteran levels, keys and resistances for each step."
  path="/guides/where-to-go-next"
/>
<div class="container mx-auto max-w-4xl px-4 py-8 sm:px-8">
  <Breadcrumb
    items={[{ label: "Home", href: "/" }, { label: "Where to Go Next" }]}
  />
  <header class="page-heading">
    <h1 class="text-3xl font-bold">Where to Go Next</h1>
    <p class="mt-2 max-w-prose text-muted-foreground">
      The order most players follow from level 30 to the endgame. The levels are
      typical, not required. Good gear gets you there earlier. If a boss is too
      hard, farm the step before it.
    </p>
  </header>
  <ol class="mt-6 space-y-8">
    {#each data.steps as step (step.id)}
      <li
        id={step.id}
        aria-labelledby="{step.id}-title"
        class="scroll-mt-24 overflow-hidden rounded-xl border bg-card"
      >
        <SceneBanner
          id="{step.id}-title"
          title={step.title}
          eyebrow={step.level}
          scene={step.scene}
          sceneY={step.sceneY}
        />
        <div class="space-y-4 p-4 sm:p-5">
          <p class="max-w-prose leading-relaxed">{step.text}</p>
          <ul class="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {#each step.stops as stop (stop.href)}
              <li>
                <a
                  href={stop.href}
                  class="group flex min-h-12 items-center gap-3 py-1"
                >
                  <EntityIcon src={stop.icon} alt="" size={40} />
                  <span>
                    <span class="reference-link block font-medium">
                      {stop.name}
                    </span>
                    <span class="block text-sm text-muted-foreground">
                      {stop.note}
                    </span>
                  </span>
                </a>
              </li>
            {/each}
          </ul>
          {#if step.keys.length || step.hazards.length}
            <div
              class="flex flex-wrap items-center gap-x-5 gap-y-1 border-t pt-3 text-sm"
            >
              <span class="font-medium">You Need</span>
              {#each step.hazards as hazard (hazard.resistName)}
                <span>
                  {hazard.resistNeeded}
                  {hazard.resistName} on you and every mercenary
                </span>
              {/each}
              {#if step.itemLevel}
                <span>{formatNumber(step.itemLevel)} total item level</span>
              {/if}
              {#each step.keys as key (key.href)}
                <a
                  href={key.href}
                  class="reference-link inline-flex min-h-9 items-center gap-2"
                >
                  <EntityIcon src={key.icon} alt="" size={24} />
                  {key.name}
                </a>
              {/each}
            </div>
          {/if}
        </div>
      </li>
    {/each}
  </ol>
</div>
