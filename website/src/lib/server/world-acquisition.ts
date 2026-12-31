import type { MethodView } from "#lib/acquisition/types.ts";
import { evaluateOutputQuantity } from "#lib/acquisition/rules.ts";

export type PrimaryRewardFields = ReturnType<typeof primaryRewardFields>;
export type ChestRewardFields = ReturnType<typeof chestRewardFields>;

export function primaryRewardFields(
  methods: readonly MethodView[],
  items: Readonly<Record<string, { name: string }>>,
) {
  const delivered = (delivery: "inventory" | "quest_progress") =>
    methods.flatMap((method) =>
      method.outputs.filter(
        (output) =>
          output.resource_kind === "item" &&
          output.item_id &&
          !output.withheld &&
          output.yield_rule !== "pool" &&
          output.delivery === delivery,
      ),
    );
  const carried = delivered("inventory");
  const outputs = carried.length ? carried : delivered("quest_progress");
  const identities = new Set(outputs.map((output) => output.item_id));
  const itemId = identities.size === 1 ? outputs[0].item_id : null;
  const quantities = outputs.map((output) => evaluateOutputQuantity(output));
  return {
    item_reward_id: itemId,
    item_reward_name: itemId ? (items[itemId]?.name ?? itemId) : null,
    item_reward_amount: itemId
      ? Math.max(
          ...quantities.map((quantity) =>
            quantity.kind === "exact"
              ? quantity.value
              : quantity.kind === "range"
                ? (quantity.max ?? quantity.min)
                : 1,
          ),
        )
      : 0,
    /** The item only counts for a quest that needs it and never enters the inventory. */
    item_reward_quest_only: itemId !== null && carried.length === 0,
  };
}

export function chestRewardFields(
  methods: readonly MethodView[],
  items: Readonly<Record<string, { name: string }>>,
) {
  const primary = primaryRewardFields(methods, items);
  const keyIds = new Set(
    methods.map((method) =>
      typeof method.detail.key_item_id === "string"
        ? method.detail.key_item_id
        : null,
    ),
  );
  const keyId = keyIds.size === 1 ? [...keyIds][0] : null;
  const gold = methods.flatMap((method) =>
    method.outputs
      .filter((output) => output.resource_kind === "gold")
      .map((output) => evaluateOutputQuantity(output)),
  );
  const lower = gold.map((quantity) =>
    quantity.kind === "exact"
      ? quantity.value
      : quantity.kind === "range"
        ? quantity.min
        : 0,
  );
  const upper = gold.map((quantity) =>
    quantity.kind === "exact"
      ? quantity.value
      : quantity.kind === "range"
        ? (quantity.max ?? quantity.min)
        : 0,
  );
  const chances = new Set(methods.map((method) => method.detail.outer_success));
  if (chances.size > 1) throw new Error("Conflicting chest opening chances");
  const chance = [...chances][0];
  return {
    ...primary,
    key_required_id: keyId,
    key_required_name: keyId ? (items[keyId]?.name ?? keyId) : null,
    gold_min: lower.length ? Math.min(...lower) : 0,
    gold_max: upper.length ? Math.max(...upper) : 0,
    chest_reward_probability: typeof chance === "number" ? chance : 1,
  };
}
