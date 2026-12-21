import {
  BASELINE_ASSUMPTIONS,
  calculateMethodProbabilities,
  professionAttempt,
} from "./rules";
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
export function inventoryChance(
  values: readonly ProbabilityResult[],
  itemId: string,
  event: ProbabilityResult["event"],
) {
  const matches = values.filter(
    (r) =>
      r.event === event &&
      r.target.kind === "item" &&
      r.target.itemId === itemId &&
      r.target.delivery === "inventory",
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
      qualified: boolean;
      attempt: number | null;
      reward: number | null;
    }
  | { kind: "fixed"; attempt: number | null }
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
  const compute = (assumptions: ProbabilityAssumptions) =>
    calculateMethodProbabilities(model.rows, row, method.detail, {
      assumptions,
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
        inventoryChance(start, id, event),
        inventoryChance(end, id, event),
      ),
    });
  }
  const toolQuality = kind === "mining" ? 0 : null;
  const values = compute({
    ...BASELINE_ASSUMPTIONS,
    professionFraction: 0,
    toolQuality,
  });
  if (kind === "mining" || kind === "herbalism") {
    const { qualified } = professionAttempt(kind, tier, 0, toolQuality);
    return (id) => ({
      kind,
      qualified,
      attempt: inventoryChance(values, id, "attempt"),
      reward: inventoryChance(values, id, "successful_gather"),
    });
  }
  return (id) => ({
    kind: "fixed",
    attempt: inventoryChance(values, id, "attempt"),
  });
}
