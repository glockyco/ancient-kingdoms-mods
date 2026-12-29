import { formatNumber } from "#lib/utils/format.ts";
import { projectItemSources } from "./projections.ts";
import { CODE_DEFINED_RULES } from "./rules.ts";
import type { AcquisitionModel, MethodView } from "./types.ts";

/** Sources that no monster, NPC or place provides, as sentences for the reader. */
export function acquisitionNotes(
  model: AcquisitionModel,
  itemId: string,
  classCount: number,
): string[] {
  const notes: string[] = [];
  const { methods } = projectItemSources(model, itemId);
  const starters = new Set(
    methods
      .filter((method) => method.kind === "creation")
      .map((method) => String(method.detail.class_id)),
  );
  if (starters.size === classCount && starters.size > 0) {
    notes.push("Every new character starts with this item.");
  } else if (starters.size > 0) {
    const names = [...starters]
      .map((id) => String(model.entities.get("classes")?.get(id)?.name ?? id))
      .sort();
    notes.push(`New ${names.join(", ")} characters start with this item.`);
  }
  // Source: server-scripts/Experience.cs:current — past the last veteran point a filled bar gives the item, if the inventory has room.
  if (methods.some((method) => method.kind === "cap_xp")) {
    notes.push(
      `After you have earned all ${formatNumber(CODE_DEFINED_RULES.capXp.minimumTotalVeteranPoints)} veteran points, each filled experience bar gives you this item if your inventory has space.`,
    );
  }
  for (const method of methods) {
    if (method.kind !== "housing") continue;
    const price = method.costGroups
      .flatMap((group) => group.inputs)
      .find((input) => input.resource_kind === "gold");
    if (!price) throw new Error(`Missing furniture price ${method.methodId}`);
    notes.push(
      `Buy and place this furniture through the house panel for ${formatNumber(price.amount)} gold while at a house owned by your account.`,
    );
  }
  return notes;
}

/** Services that hand an item over, which its page describes in a table. */
export function serviceNotes(
  model: AcquisitionModel,
  methods: readonly MethodView[],
): string[] {
  const notes = new Set<string>();
  for (const method of methods) {
    if (method.kind === "essence") {
      notes.add(
        "Essence traders give it for equipment of Magic quality or higher.",
      );
    } else if (method.kind === "blessing") {
      const inputs = method.costGroups.flatMap((group) => group.inputs);
      const gold = inputs.find((input) => input.resource_kind === "gold");
      const baseId = inputs.find(
        (input) => input.resource_kind === "item",
      )?.item_id;
      const base = baseId && model.entities.get("items")?.get(baseId);
      if (!gold || !base)
        throw new Error(`Missing blessing cost ${method.methodId}`);
      notes.add(
        `A Priestess blesses a ${base.name} for ${formatNumber(gold.amount)} gold.`,
      );
    }
  }
  return [...notes];
}
