<!-- @component
  What players advise against a boss, next to the ability each tip answers. A boss without tips
  points to Discord instead, where players can ask.
  The tips start closed, because they tell players how to win a fight they may want to work out.
-->
<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import { DISCORD_URL } from "#lib/constants/links.ts";
  import { TIPS_READ_UNTIL, type BossTip } from "#lib/data/boss-tips.ts";

  interface Props {
    id: string;
    tips: readonly BossTip[];
    skills: readonly {
      readonly id: string;
      readonly name: string;
      readonly effect: string;
      readonly visual_public_path: string | null;
    }[];
  }

  let { id, tips, skills }: Props = $props();

  const month = new Intl.DateTimeFormat("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const readUntil = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(TIPS_READ_UNTIL));
  // The tips decide the order, the most important ability first.
  const groups = $derived(
    [...Map.groupBy(tips, (tip) => tip.skillId)].map(([id, entries]) => ({
      skill: skills.find((skill) => skill.id === id),
      entries,
    })),
  );

  /** Splits a tip at its links, which are written as [name](/path). */
  function parts(text: string): { text: string; href?: string }[] {
    return text.split(/(\[[^\]]+\]\([^)]+\))/).map((part) => {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      return link ? { text: link[1], href: link[2] } : { text: part };
    });
  }
</script>

{#if tips.length}
  <details {id} class="rounded-md border bg-muted/30">
    <summary class="cursor-pointer p-4 font-semibold">
      <TopicIcon
        plain
        topic="dialogue"
        class="mx-1 inline size-4 align-[-0.125em] text-brand-gold"
      />
      Player Tips
      <span class="ml-1 text-sm font-normal text-muted-foreground">
        Contains spoilers
      </span>
    </summary>
    <div class="divide-y border-t">
      {#each groups as { skill, entries } (skill?.id)}
        <div
          class="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 p-4 md:grid-cols-[15rem_minmax(0,1fr)]"
        >
          {#if skill}
            <div class="flex items-start gap-3">
              <EntityIcon
                src={skill.visual_public_path
                  ? `/${skill.visual_public_path}`
                  : null}
                alt=""
                size={36}
              />
              <div class="min-w-0">
                <h3 class="leading-tight font-medium">{skill.name}</h3>
                <p class="mt-0.5 text-sm text-pretty text-muted-foreground">
                  {skill.effect}
                </p>
              </div>
            </div>
          {:else}
            <h3 class="font-medium">Before the Fight</h3>
          {/if}
          <ul class="space-y-3">
            {#each entries as tip (tip.text)}
              <li class="text-pretty">
                {#each parts(tip.text) as part, index (index)}{#if part.href}<a
                      href={part.href}
                      class="reference-link"
                    >
                      {part.text}
                    </a>{:else}{part.text}{/if}{/each}
                <span
                  class="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted-foreground"
                >
                  {#each tip.sources as source (source.url)}
                    <a href={source.url} class="hover:underline">
                      {source.place}, {month.format(
                        new Date(source.date),
                      )}&nbsp;↗
                    </a>
                  {/each}
                </span>
              </li>
            {/each}
          </ul>
        </div>
      {/each}
    </div>
    <p class="border-t p-4 text-sm text-pretty text-muted-foreground">
      Advice from players, based on their posts up to {readUntil}. Your class
      and gear can change what works.
      <a href={DISCORD_URL} class="reference-link">
        Ask or add a tip on Discord
      </a>.
    </p>
  </details>
{:else}
  <p class="text-sm text-muted-foreground">
    Stuck on this boss? <a href={DISCORD_URL} class="reference-link">
      Ask other players on Discord
    </a>.
  </p>
{/if}
