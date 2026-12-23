<script lang="ts">
  import { detailTitle } from "#lib/seo/title.ts";
  import { disclosureRow } from "#lib/components/disclosure-row.ts";
  import ProfessionHeader from "#lib/components/professions/ProfessionHeader.svelte";
  import MonsterSources from "#lib/components/professions/MonsterSources.svelte";
  import MapLink from "#lib/components/MapLink.svelte";
  import type { PageData } from "./$types";
  import Seo from "#lib/components/Seo.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import ItemLink from "#lib/components/ItemLink.svelte";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Package from "@lucide/svelte/icons/package";
  import { SvelteSet } from "svelte/reactivity";

  let { data }: { data: PageData } = $props();
  type Book = PageData["books"][number];
  type Part = PageData["components"][string];

  let expandedBooks = new SvelteSet<string>();

  function toggleBook(bookId: string) {
    if (expandedBooks.has(bookId)) {
      expandedBooks.delete(bookId);
    } else {
      expandedBooks.add(bookId);
    }
  }

  function formatStatGains(
    stats: (typeof data.books)[0]["statGains"],
  ): string[] {
    const gains: string[] = [];
    if (stats.strength > 0) gains.push(`+${stats.strength} STR`);
    if (stats.dexterity > 0) gains.push(`+${stats.dexterity} DEX`);
    if (stats.constitution > 0) gains.push(`+${stats.constitution} CON`);
    if (stats.intelligence > 0) gains.push(`+${stats.intelligence} INT`);
    if (stats.wisdom > 0) gains.push(`+${stats.wisdom} WIS`);
    if (stats.charisma > 0) gains.push(`+${stats.charisma} CHA`);
    return gains;
  }
</script>

<Seo
  title={detailTitle(data.profession.name, { family: "Profession" })}
  description="Find books, compare attribute gains and track down each missing page by monster, drop chance and map location."
  path="/professions/lore_keeping"
/>

<div class="container mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Professions", href: "/professions" },
      { label: data.profession.name },
    ]}
  />

  <!-- Source: server-scripts/Player.cs:6915-6967 — the first reading adds a unique book to the character, records it in the house library and awards its attributes. -->
  <ProfessionHeader
    profession={data.profession}
    icon={BookOpen}
    iconClass="text-amber-700 dark:text-amber-300"
    iconBackgroundClass="bg-muted"
    sections={[]}
  >
    Read {data.profession.tracking_denominator} different books on one character to
    reach 100%. Each book grants its listed attributes once. The house library records
    the title for your account.
  </ProfessionHeader>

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
  {#snippet origins(row: Book | Part)}
    {#each row.quests as quest (quest.quest_id)}
      <p>
        {quest.source_type === "provided" ? "Accept" : "Complete"}
        <a class="reference-link" href="/quests/{quest.quest_id}">
          {quest.quest_name}
        </a>
      </p>
    {/each}
    {#if row.monsters.length}<MonsterSources sources={row.monsters} />{/if}
  {/snippet}
  {#snippet info(book: Book)}
    <div class="space-y-4 rounded-lg border bg-muted/20 p-4 text-sm">
      {@render origins(book)}
      {#each book.merges as merge, i (i)}
        <h3 class="font-semibold">
          {i ? "Or combine" : "Combine"} all {merge.component_item_ids.length} pieces
        </h3>
        <div class="divide-y">
          {#each merge.component_item_ids as id (id)}
            {@const part = data.components[id]}
            <div class="py-3">
              <div class="flex items-center justify-between gap-3">
                {@render item(part)}{@render locations(part)}
              </div>
              {#if part.monsters.length > 4}<details>
                  <summary class="py-3 cursor-pointer text-muted-foreground">
                    {part.monsters.length} monster drops
                  </summary>{@render origins(part)}
                </details>
              {:else}{@render origins(part)}{/if}
            </div>
          {/each}
        </div>
      {/each}
      <details>
        <summary class="cursor-pointer py-3 font-medium">
          Read {book.name}
        </summary>
        <p class="max-w-prose whitespace-pre-wrap leading-relaxed">
          {book.book_text}
        </p>
      </details>
    </div>
  {/snippet}
  <section id="books">
    <h2 class="mb-4 text-xl font-semibold">Books and attribute gains</h2>
    <ul class="divide-y border-y">
      {#each data.books as book (book.id)}
        {@const isExpanded = expandedBooks.has(book.id)}
        <li class="py-2">
          <div
            use:disclosureRow
            class="flex cursor-pointer items-center gap-2 rounded-md py-1 hover:bg-muted/30"
          >
            <button
              type="button"
              class="js-only grid size-11 shrink-0 place-items-center rounded hover:bg-muted"
              data-disclosure
              onclick={() => toggleBook(book.id)}
              aria-label="{book.name} details"
              aria-expanded={isExpanded}
            >
              {#if isExpanded}<ChevronDown class="size-4" />{:else}<ChevronRight
                  class="size-4"
                />{/if}
            </button>
            <div
              class="grid min-w-0 flex-1 items-center gap-1 text-sm sm:grid-cols-2 sm:gap-4"
            >
              <div>{@render item(book)}</div>
              <span class="text-emerald-800 dark:text-emerald-300">
                {formatStatGains(book.statGains).join(" · ")}
              </span>
            </div>
            {@render locations(book)}
          </div>
          {#if isExpanded}{@render info(book)}{/if}
          <noscript>
            <details>
              <summary>Sources and text</summary>{@render info(book)}
            </details>
          </noscript>
        </li>{/each}
    </ul>
  </section>
</div>
