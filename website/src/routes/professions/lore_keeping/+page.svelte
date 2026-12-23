<script lang="ts">
  import CharacterLink from "#lib/components/professions/CharacterLink.svelte";
  import { detailTitle } from "#lib/seo/title.ts";
  import { disclosureRow } from "#lib/components/disclosure-row.ts";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import MonsterSources from "#lib/components/professions/MonsterSources.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import type { PageData } from "./$types";
  import Seo from "#lib/components/Seo.svelte";
  import ProfessionGuide from "#lib/components/professions/ProfessionGuide.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import { snapshot } from "$app/navigation";
  import ScrollText from "@lucide/svelte/icons/scroll-text";
  import Skull from "@lucide/svelte/icons/skull";
  import BookCopy from "@lucide/svelte/icons/book-copy";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Package from "@lucide/svelte/icons/package";
  import { SvelteSet } from "svelte/reactivity";

  let { data }: { data: PageData } = $props();
  type Book = PageData["books"][number];
  type Part = PageData["components"][string];

  const expandedBooks = new SvelteSet<string>();

  function toggleBook(bookId: string) {
    if (expandedBooks.has(bookId)) {
      expandedBooks.delete(bookId);
    } else {
      expandedBooks.add(bookId);
    }
  }

  const attributes = [
    ["strength", "STR", "Strength"],
    ["dexterity", "DEX", "Dexterity"],
    ["constitution", "CON", "Constitution"],
    ["intelligence", "INT", "Intelligence"],
    ["wisdom", "WIS", "Wisdom"],
    ["charisma", "CHA", "Charisma"],
  ] as const;
  const available = $derived(
    attributes.filter(([key]) => data.books.some((b) => b.statGains[key] > 0)),
  );
  let attribute = $state<(typeof attributes)[number][0] | "">("");
  const books = $derived(
    data.books.filter((book) => !attribute || book.statGains[attribute] > 0),
  );
  snapshot({
    id: "lore-books",
    capture: () => ({ attribute, expanded: Array.from(expandedBooks) }),
    restore: (state) => {
      attribute = state.attribute;
      expandedBooks.clear();
      for (const id of state.expanded) expandedBooks.add(id);
    },
  });
</script>

<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description="Find books, compare attribute gains and track down each missing page by monster, drop chance and map location."
  path="/professions/lore_keeping"
/>

{#snippet item(row: Book | Part)}
  <ItemLink
    itemId={row.id}
    itemName={row.name}
    tooltipHtml={row.tooltip_html}
    imageAvailable={row.visual_public_path}
    quality={row.quality}
    variant="reference"
    fallback={Package}
  />
{/snippet}
{#snippet locations(row: Book | Part)}
  {#if row.hasMap}<MapLink
      entityType="item"
      entityId={row.id}
      name={row.name}
      compact
    />{/if}
{/snippet}
{#snippet origins(row: Book | Part, showName = true)}
  {#each row.quests as quest (quest.quest_id)}
    <p>
      {quest.source_type === "provided" ? "Accept" : "Complete"}
      <a class="reference-link" href="/quests/{quest.quest_id}">
        {quest.quest_name}
      </a>
    </p>
  {/each}
  {#if row.monsters.length}<MonsterSources
      {showName}
      portraits={data.monsterPortraits}
      sources={row.monsters}
    />{/if}
{/snippet}
{#snippet sourceSummary(book: Book)}
  {#each book.merges as merge, i (i)}
    <span class="flex items-center gap-1.5">
      <BookCopy aria-hidden="true" class="size-4 shrink-0" />
      Combine {merge.component_item_ids.length} pieces
    </span>
  {/each}
  {#each book.quests as quest (quest.quest_id)}
    <span class="flex items-center gap-1.5">
      <ScrollText aria-hidden="true" class="size-4 shrink-0" />
      <a class="reference-link" href="/quests/{quest.quest_id}">
        {quest.source_type === "provided" ? "Quest start" : "Quest reward"}
      </a>
    </span>
  {/each}
  {#if book.monsters.length}
    {@const first = book.monsters[0]}
    <span class="flex items-center gap-1.5">
      {#if book.monsters.length === 1}
        <CharacterLink
          domain="monster"
          id={first.monster_id}
          name={first.monster_name}
          portraits={data.monsterPortraits}
        />
      {:else}
        <Skull aria-hidden="true" class="size-4 shrink-0" />
        {book.monsters.length} monster drops
      {/if}
    </span>
  {/if}
{/snippet}
{#snippet info(book: Book)}
  <div
    class="space-y-3 border-t bg-background/50 px-3 py-3 text-sm sm:px-5 lg:pl-14"
  >
    {@render origins(book, book.monsters.length !== 1)}
    {#each book.merges as merge, i (i)}
      <h3 class="font-semibold">
        {i ? "Or combine" : "Combine"} all {merge.component_item_ids.length} pieces
      </h3>
      <div class="divide-y border-y">
        {#each merge.component_item_ids as id (id)}
          {@const part = data.components[id]}
          <div class="grid items-start gap-x-4 py-2 md:grid-cols-[2fr_3fr]">
            <div
              class="flex min-h-11 items-center justify-between gap-3 md:pr-4"
            >
              {@render item(part)}{@render locations(part)}
            </div>
            {#if part.monsters.length > 4}
              <details>
                <summary class="cursor-pointer py-3 text-muted-foreground">
                  {part.monsters.length} monster drops
                </summary>
                {@render origins(part)}
              </details>
            {:else}
              {@render origins(part)}
            {/if}
          </div>
        {/each}
      </div>
    {/each}
    <details>
      <summary class="cursor-pointer py-2 font-medium">
        Read {book.name}
      </summary>
      <p class="max-w-prose whitespace-pre-wrap leading-relaxed">
        {book.book_text}
      </p>
    </details>
  </div>
{/snippet}
<ProfessionGuide name={data.profession.name}>
  <!-- Source: server-scripts/Player.cs:6915-6967 — the first reading adds a unique book to the character, records it in the house library and awards its attributes. -->
  <ProfessionHeader
    profession={data.profession}
    icon={BookOpen}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[]}
  >
    Read books to permanently raise your attributes. Your characters share a
    library, but each must read all {data.profession.tracking_denominator} books for
    100% Lore Keeping.
  </ProfessionHeader>

  <section id="books">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-xl font-semibold">
        Books <span class="text-base font-normal text-muted-foreground">
          ({books.length})
        </span>
      </h2>
      <select
        aria-label="Filter books by attribute"
        class="js-only min-h-11 rounded-md border bg-background px-3 text-sm"
        bind:value={attribute}
      >
        <option value="">All attributes</option>
        {#each available as [key, , name] (key)}
          <option value={key}>{name}</option>
        {/each}
      </select>
    </div>
    <ul class="divide-y rounded-xl border bg-muted/20 text-sm">
      {#each books as book (book.id)}
        {@const isExpanded = expandedBooks.has(book.id)}
        <li>
          <div
            use:disclosureRow
            class="book-row cursor-pointer rounded-lg hover:bg-muted/30"
          >
            <button
              type="button"
              class="js-only grid size-11 place-items-center rounded hover:bg-muted"
              data-disclosure
              onclick={() => toggleBook(book.id)}
              aria-label="{book.name} details"
              aria-expanded={isExpanded}
            >
              {#if isExpanded}<ChevronDown class="size-4" />{:else}<ChevronRight
                  class="size-4"
                />{/if}
            </button>
            <div class="title min-w-0">{@render item(book)}</div>
            <div
              class="gains flex flex-wrap gap-x-2 gap-y-1 lg:gap-x-3 tabular-nums text-emerald-800 dark:text-emerald-300"
            >
              {#each available as [key, abbreviation] (key)}
                {#if book.statGains[key] > 0}
                  <span class="whitespace-nowrap">
                    +{book.statGains[key]}
                    {abbreviation}
                  </span>
                {/if}
              {/each}
            </div>
            <div class="source min-w-0 text-muted-foreground">
              {@render sourceSummary(book)}
            </div>
            {#if book.hasMap}<div class="location justify-self-end">
                {@render locations(book)}
              </div>{/if}
          </div>
          {#if isExpanded}{@render info(book)}{/if}
          <noscript>
            <details class="px-3 pb-2">
              <summary>Sources and text</summary>{@render info(book)}
            </details>
          </noscript>
        </li>
      {/each}
    </ul>
  </section>
</ProfessionGuide>

<style>
  .book-row {
    display: grid;
    grid-template-columns: 2.75rem minmax(0, 1fr) auto;
    grid-template-areas: "toggle title title" ". gains gains" ". source location";
    align-items: center;
    row-gap: 0.25rem;
    padding: 0.5rem 0.75rem 0.75rem 0;
  }
  .book-row button {
    grid-area: toggle;
  }
  @media (max-width: 47.999rem) {
    .book-row {
      padding-block: 0.25rem 0.5rem;
    }
    .source {
      padding-block: 0.25rem;
    }
  }
  .title {
    grid-area: title;
  }
  .gains {
    grid-area: gains;
  }
  .source {
    grid-area: source;
  }
  .location {
    grid-area: location;
    padding-left: 0.5rem;
  }
  @media (min-width: 48rem) {
    .book-row {
      grid-template-columns: 2.75rem minmax(0, 1.4fr) minmax(0, 1fr) 5rem;
      grid-template-areas: "toggle title source location" "toggle gains source location";
      padding: 0.75rem 1rem 0.75rem 0;
    }
    .title,
    .gains {
      padding-right: 1rem;
    }
    .gains {
      padding-left: 2.25rem;
    }
  }
  @media (min-width: 64rem) {
    .book-row {
      grid-template-columns:
        2.75rem minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 1fr)
        5rem;
      grid-template-areas: "toggle title gains source location";
      padding-block: 0.5rem;
    }
    .gains {
      padding-left: 0;
    }
  }
</style>
