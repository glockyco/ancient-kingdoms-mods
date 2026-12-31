import MiniSearch, { type AsPlainObject, type Query } from "minisearch";
import type { EntityId } from "#lib/entities/registry.ts";
import { isAdjacentSwap, nameKey, singular, tokenize } from "./normalize";
import { SYNONYMS } from "./synonyms";

/**
 * One search index and one ranking for the palette and the map search.
 * The build serializes the index; the browser and the tests load the same
 * payload through `loadSearchIndex`.
 */

/** A section is one entry of a mechanics page's contents, opened by its anchor. */
export type SearchKind = EntityId | "page" | "section" | "list";

/** Where a search runs: the site palette, or the map, which keeps placements. */
export type SearchScope = "palette" | "map";

/** What a result row needs; stored once per document in the payload. */
export interface SearchDoc {
  readonly kind: SearchKind;
  readonly id: string;
  readonly name: string;
  readonly href: string;
  /** The result type shown on the row, for example "Item" or "NPC list". */
  readonly label: string;
  /** A classification the row must show, for example "Notable". */
  readonly detail: string | null;
  readonly image: string | null;
}

/** A document with the text the index searches. */
export interface IndexedDoc extends SearchDoc {
  /** Other names of the same thing, such as the towns of a zone. */
  readonly aliases: string;
  readonly keywords: string;
  readonly content: string;
}

export interface SearchPayload {
  readonly docs: readonly SearchDoc[];
  readonly index: AsPlainObject;
}

export interface RankedResult {
  readonly doc: SearchDoc;
  readonly score: number;
}

/** Map-only families: internal names or no page of their own. */
export const PLACEMENT_KINDS: ReadonlySet<SearchKind> = new Set<SearchKind>([
  "chest",
  "trap",
  "portal",
  "crafting_station",
  "alchemy_table",
  "scribing_table",
  "house",
  "market_stall",
  "treasure",
]);

/**
 * Ranking weight per result kind; recipes repeat the names of their items. A
 * section ranks below an entity or guide article of the same name, which is
 * the canonical result for that name.
 */
const KIND_WEIGHT: Partial<Record<SearchKind, number>> = {
  zone: 1.3,
  class: 1.3,
  profession: 1.3,
  page: 1.3,
  list: 1.3,
  section: 0.9,
  recipe: 0.6,
};

/**
 * Sections of one page that a result list may show. A word shared by many
 * headings of one page, such as "XP", would otherwise fill the list with that
 * page; its contents list leads to the rest.
 */
const SECTIONS_PER_PAGE = 2;

const FIELDS = ["name", "aliases", "keywords", "content"];

const INDEX_OPTIONS = {
  fields: FIELDS,
  tokenize,
  // Index the singular beside each plural, so either form finds the other.
  processTerm: (term: string) => {
    const base = singular(term);
    return base === term ? term : [term, base];
  },
  searchOptions: {
    // Query words arrive already tokenized and expanded by `queryFor`.
    processTerm: (term: string) => term,
    boost: { name: 6, aliases: 4, keywords: 2, content: 0.4 },
    weights: { fuzzy: 0.15, prefix: 0.4 },
    maxFuzzy: 2,
  },
};

/** Edits a query word tolerates: none below 4 letters, 2 from 8 letters. */
function editsFor(term: string): number | false {
  if (term.length >= 8) return 2;
  if (term.length >= 4) return 1;
  return false;
}

/** Hyphenated words of a name in one piece, so "lonelands" finds The Lone-lands. */
function joinedWords(name: string): string {
  return (name.match(/[^\s-]+(?:-[^\s-]+)+/g) ?? [])
    .map((word) => word.replaceAll("-", ""))
    .join(" ");
}

export function createSearchPayload(
  docs: readonly IndexedDoc[],
): SearchPayload {
  const index = new MiniSearch(INDEX_OPTIONS);
  index.addAll(
    docs.map((doc, position) => ({
      id: position,
      name: `${doc.name} ${joinedWords(doc.name)}`.trim(),
      aliases: doc.aliases,
      keywords: doc.keywords,
      content: doc.content,
    })),
  );
  return {
    docs: docs.map(({ kind, id, name, href, label, detail, image }) => ({
      kind,
      id,
      name,
      href,
      label,
      detail,
      image,
    })),
    index: index.toJSON(),
  };
}

export interface LoadedSearchIndex {
  readonly index: MiniSearch;
  readonly docs: readonly SearchDoc[];
  readonly keys: readonly string[];
  /** The words of all names, with a space around each. */
  readonly nameWords: string;
}

export function loadSearchIndex(payload: SearchPayload): LoadedSearchIndex {
  const keys = payload.docs.map((doc) => nameKey(doc.name));
  return {
    index: MiniSearch.loadJS(payload.index, INDEX_OPTIONS),
    docs: payload.docs,
    keys,
    nameWords: ` ${keys.join(" ")} `,
  };
}

/**
 * The typed words with neighbours joined where a name writes them as one word,
 * so "winter forge" finds Winterforge. The last word may be unfinished. Parts
 * below 3 letters stay apart, because a single letter such as the "s" of
 * "ancient s" starts the next word.
 */
function joinNeighbours(
  words: readonly string[],
  nameWords: string,
): readonly string[] {
  const joined: string[] = [];
  words.forEach((word, position) => {
    const compound = `${joined.at(-1) ?? ""}${word}`;
    const end = position === words.length - 1 ? "" : " ";
    if (
      position > 0 &&
      word.length >= 3 &&
      words[position - 1].length >= 3 &&
      nameWords.includes(` ${compound}${end}`)
    ) {
      joined[joined.length - 1] = compound;
    } else {
      joined.push(word);
    }
  });
  return joined;
}

/**
 * Every typed word must match; each word matches any of its forms. Only the
 * last typed word matches as a prefix, because it may be unfinished. A synonym
 * is a whole word, so it matches without prefix or edits.
 */
function queryFor(words: readonly string[], combineWith: "AND" | "OR"): Query {
  return {
    combineWith,
    queries: words.map((word, position) => {
      const typed: Query = {
        combineWith: "OR",
        queries: [...new Set([word, singular(word)])],
        prefix: position === words.length - 1,
        fuzzy: editsFor,
      };
      const synonyms = SYNONYMS[word];
      if (!synonyms) return typed;
      return {
        combineWith: "OR",
        queries: [
          typed,
          {
            combineWith: "OR",
            queries: [...synonyms],
            prefix: false,
            fuzzy: false,
          },
        ],
      };
    }),
  };
}

export function rankSearch(
  loaded: LoadedSearchIndex,
  text: string,
  { scope, limit }: { scope: SearchScope; limit: number },
): RankedResult[] {
  const words = tokenize(text);
  if (words.length === 0) return [];
  const { index, docs, keys, nameWords } = loaded;
  const joined = joinNeighbours(words, nameWords);
  const spellings = joined.length < words.length ? [words, joined] : [words];
  const inScope = (position: number) =>
    scope === "map" || !PLACEMENT_KINDS.has(docs[position].kind);
  const options = {
    filter: (result: { id: number }) => inScope(result.id),
    boostDocument: (position: number) => KIND_WEIGHT[docs[position].kind] ?? 1,
  };
  const search = (combineWith: "AND" | "OR") =>
    index.search(
      {
        combineWith: "OR",
        queries: spellings.map((spelling) => queryFor(spelling, combineWith)),
      },
      options,
    );

  let hits = search("AND");
  if (hits.length === 0 && words.length > 1) hits = search("OR");

  const queryKey = words.join(" ");
  const joinedKey = joined.join(" ");
  const isExact = (hit: { id: number }) =>
    keys[hit.id] === queryKey || keys[hit.id] === joinedKey;
  // A name that equals the query ranks first. MiniSearch counts a swap of two
  // adjacent letters as two edits, so a full name one swap away from the query
  // is found here instead of by fuzzy matching.
  const exact = hits.filter(isExact);
  const swapped =
    exact.length === 0 && queryKey.length >= 5
      ? keys.flatMap((key, position) =>
          inScope(position) && isAdjacentSwap(queryKey, key)
            ? [{ id: position, score: Number.POSITIVE_INFINITY }]
            : [],
        )
      : [];
  const ordered = [
    ...exact,
    ...swapped,
    ...hits.filter((hit) => !isExact(hit)),
  ];

  // The palette shows one row per destination. Map placements share the map
  // overview as their destination, so the map keeps one row per entity.
  const seen = new Set<string>();
  const sectionsShown = new Map<string, number>();
  const results: RankedResult[] = [];
  const add = (hit: { id: number; score: number }) => {
    const doc = docs[hit.id];
    const key = scope === "map" ? `${doc.kind}:${doc.id}` : doc.href;
    if (results.length === limit || seen.has(key)) return;
    if (doc.kind === "section") {
      const page = doc.href.split("#")[0];
      const shown = sectionsShown.get(page) ?? 0;
      if (shown === SECTIONS_PER_PAGE) return;
      sectionsShown.set(page, shown + 1);
    }
    seen.add(key);
    results.push({ doc, score: hit.score });
  };

  // A section ranks below its own page when the page matches the query too,
  // as a heading ranks below its page, unless the section's name is the query.
  const pageHits = new Map(
    hits
      .filter((hit) => docs[hit.id].kind === "page")
      .map((hit) => [docs[hit.id].href, hit]),
  );
  for (const hit of ordered) {
    const doc = docs[hit.id];
    if (doc.kind === "section" && !isExact(hit)) {
      const pageHit = pageHits.get(doc.href.split("#")[0]);
      if (pageHit) add(pageHit);
    }
    add(hit);
    if (results.length === limit) break;
  }
  return results;
}
