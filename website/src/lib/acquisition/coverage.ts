import { projectItemSources } from "./projections.ts";
import type { AcquisitionModel } from "./types.ts";

export interface CatalogItem {
  id: string;
  name: string;
  item_type: string;
  augment_armor_set_name: string | null;
}

type Evidence =
  | { kind: "direct" | "indirect" | "excluded" }
  | { kind: "unknown" | "currency" | "unavailable"; explanation: string }
  | {
      kind: "contents";
      explanation: string;
      chests: { id: string; name: string }[];
    };

export type SourceNote = Extract<Evidence, { explanation: string }>;

export interface CoverageFacts {
  direct: boolean;
  indirect: boolean;
  excluded: boolean;
  currency: boolean;
  chests: { id: string; name: string }[];
  /** Requires a separately reviewed, publishable reason. Absence of a route is insufficient. */
  unavailableReason?: string;
}

export function classifySource(facts: CoverageFacts): Evidence {
  if (facts.excluded) return { kind: "excluded" };
  if (facts.direct) return { kind: "direct" };
  if (facts.indirect) return { kind: "indirect" };
  if (facts.currency)
    return {
      kind: "currency",
      explanation:
        "Gold is currency. Monsters, quests and world chests can award coins directly.",
    };
  if (facts.unavailableReason)
    return { kind: "unavailable", explanation: facts.unavailableReason };
  if (facts.chests.length)
    return {
      kind: "contents",
      explanation:
        "Listed as a possible chest reward. How to obtain the chests is still unknown.",
      chests: facts.chests,
    };
  return {
    kind: "unknown",
    explanation:
      "No way to obtain this item has been verified. It may still be available in the game.",
  };
}

// The public model already omits private entities. Apply the remaining
// presentation exclusions before returning text or links to any consumer.
export function sourceNote(
  model: AcquisitionModel,
  item: CatalogItem,
  restricted: boolean,
): SourceNote | null {
  const view = projectItemSources(model, item.id);
  const indirect =
    view.inspection.parentAwards.length > 0 ||
    view.inspection.offeredAssets.some((m) => m.rooted);
  const excluded =
    restricted ||
    (item.item_type === "augment" && Boolean(item.augment_armor_set_name));
  const chests = new Map<string, string>();
  if (!excluded && !indirect && !view.hasKnownSource) {
    for (const method of model.methodViews.values()) {
      if (method.kind !== "portable_chest" || method.rooted) continue;
      if (
        !method.outputs.some(
          (o) =>
            !o.withheld && o.item_id === item.id && o.delivery === "inventory",
        )
      )
        continue;
      const id = String(method.detail.item_id);
      const chest = model.entities.get("items")?.get(id);
      if (chest && typeof chest.name === "string") chests.set(id, chest.name);
    }
  }
  const evidence = classifySource({
    excluded,
    direct: view.hasKnownSource,
    indirect,
    currency: item.id === "gold",
    chests: [...chests]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "en")),
  });
  return "explanation" in evidence ? evidence : null;
}

export function coverageIndex(
  model: AcquisitionModel,
  items: readonly CatalogItem[],
  restricted: ReadonlySet<string>,
) {
  return items
    .flatMap((item) => {
      const note = sourceNote(model, item, restricted.has(item.id));
      if (!note || (note.kind !== "unknown" && note.kind !== "contents"))
        return [];
      return [{ id: item.id, name: item.name, note }];
    })
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id, "en"),
    );
}
