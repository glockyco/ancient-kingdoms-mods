import { BASELINE_ASSUMPTIONS, calculateMethodProbabilities } from "./rules";
import type {
  AcquisitionModel,
  MethodView,
  ProbabilityResult,
  ProbabilityAssumptions,
} from "./types";
import {
  fishingSpotSuccessChance,
  lowestCatchableSkillPercent,
} from "#lib/utils/fishing.ts";
import { minimumSkill } from "#lib/utils/gathering-odds.ts";

export function castScenarios(
  tier: number,
  requiredQuality: number,
  bestQuality: number,
): [ProbabilityAssumptions, ProbabilityAssumptions] {
  let quality = requiredQuality;
  let skill = lowestCatchableSkillPercent(quality, tier);
  if (
    fishingSpotSuccessChance({
      rodQuality: quality,
      fishingPercent: skill,
      spotTier: tier,
    }) === 0
  ) {
    quality = bestQuality;
    skill = lowestCatchableSkillPercent(quality, tier);
  }
  return [
    {
      ...BASELINE_ASSUMPTIONS,
      professionFraction: skill / 100,
      toolQuality: quality,
    },
    {
      ...BASELINE_ASSUMPTIONS,
      professionFraction: 1,
      toolQuality: bestQuality,
      costumePieces: 3,
    },
  ];
}

// Inventory awards and quest progress can name the same item. Never take
// the larger probability or substitute an outcome from another event.
export function deliveryChance(
  values: readonly ProbabilityResult[],
  itemId: string,
  event: ProbabilityResult["event"],
  delivery: "inventory" | "quest_progress" = "inventory",
) {
  const matches = values.filter(
    (r) =>
      r.event === event &&
      r.target.kind === "item" &&
      r.target.itemId === itemId &&
      r.target.delivery === delivery,
  );
  return matches.length === 1 ? matches[0].probability : null;
}

export function chanceRange(a: number | null, b: number | null) {
  return a === null || b === null
    ? { min: null, max: null }
    : { min: Math.min(a, b), max: Math.max(a, b) };
}

export type GatheringOdds =
  | {
      kind: "mining" | "herbalism";
      /** The skill percentage the game asks for with a Common tool. */
      minimumSkill: number;
      attempt: number | null;
      reward: number | null;
    }
  | {
      kind: "fixed";
      attempt: number | null;
      /** The item only counts for a quest that needs it. */
      questOnly: boolean;
    }
  | { kind: "radiant" | "fishing"; min: number | null; max: number | null };

// Match the resource calculator's initial settings. Compute once per
// gathering method, including all of its secondary rewards.
export function gatheringReference(
  model: AcquisitionModel,
  method: MethodView,
  bestRodQuality?: number,
): (itemId: string) => GatheringOdds {
  const row = model.methods.get(method.methodId);
  const resource = model.entities
    .get("gathering_resources")
    ?.get(String(method.detail.resource_id));
  if (!row || row.kind !== "gather" || !resource)
    throw new Error("Missing gathering method or resource " + method.methodId);
  const tier = Number(resource.level);
  const compute = (
    assumptions: ProbabilityAssumptions,
    neededQuestItemIds?: ReadonlySet<string>,
  ) =>
    calculateMethodProbabilities(model.rows, row, method.detail, {
      assumptions,
      neededQuestItemIds,
    });
  const kind = method.ruleId;
  if (kind === "fishing" || kind === "radiant") {
    const tool = model.entities
      .get("items")
      ?.get(String(resource.tool_required_id));
    if (kind === "fishing" && bestRodQuality === undefined)
      throw new Error("Missing fishing rod scenario");
    const [low, high] =
      kind === "fishing"
        ? castScenarios(tier, Number(tool?.quality ?? 0), bestRodQuality!)
        : [
            { ...BASELINE_ASSUMPTIONS, professionFraction: 0 },
            { ...BASELINE_ASSUMPTIONS, professionFraction: 1 },
          ];
    const start = compute(low),
      end = compute(high);
    const event = kind === "fishing" ? "cast" : "attempt";
    return (id) => ({
      kind,
      ...chanceRange(
        deliveryChance(start, id, event),
        deliveryChance(end, id, event),
      ),
    });
  }
  const assumptions = {
    ...BASELINE_ASSUMPTIONS,
    professionFraction: 0,
    toolQuality: kind === "mining" ? 0 : null,
  };
  const values = compute(assumptions);
  if (kind === "mining" || kind === "herbalism") {
    const skill = minimumSkill(kind, tier);
    return (id) => ({
      kind,
      minimumSkill: skill,
      attempt: deliveryChance(values, id, "attempt"),
      reward: deliveryChance(values, id, "successful_gather"),
    });
  }
  // Source: server-scripts/GatherItem.cs:OnInteractServer — an item with isOnlyQuestItem adds to the progress of a quest that needs it and never enters the inventory.
  const questItems = new Set(
    method.outputs.flatMap((output) =>
      output.delivery === "quest_progress" && output.item_id
        ? [output.item_id]
        : [],
    ),
  );
  const questValues = questItems.size
    ? compute({ ...assumptions, questNeed: "specified" }, questItems)
    : [];
  return (id) => {
    const questOnly = questItems.has(id);
    return {
      kind: "fixed",
      attempt: questOnly
        ? deliveryChance(questValues, id, "attempt", "quest_progress")
        : deliveryChance(values, id, "attempt"),
      questOnly,
    };
  };
}
