import { formatNumber } from "#lib/utils/format.ts";
import { projectItemSources } from "./projections.ts";
import type { AcquisitionModel } from "./types.ts";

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
