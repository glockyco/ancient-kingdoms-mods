import type {
  AcquisitionModel,
  AcquisitionQuery,
  MethodView,
} from "#lib/acquisition/types.ts";
import type { MonsterDrop } from "#lib/types/monsters.ts";

import {
  BASELINE_ASSUMPTIONS,
  calculateMethodProbabilities,
} from "#lib/acquisition/rules.ts";
import {
  formatAltarRequirement,
  type AltarThresholds,
} from "#lib/calculation/altar.ts";
import { monsterFatecharm } from "#lib/utils/fatecharm.ts";
import { redactedLabel } from "#lib/utils/redacted.ts";

function dropItems(method: MethodView) {
  const itemIds = new Set(
    method.probabilityResults.flatMap((result) =>
      result.target.kind === "item" ? [result.target.itemId] : [],
    ),
  );
  for (const output of method.outputs)
    if (output.item_id) itemIds.add(output.item_id);
  return itemIds;
}

export async function contextualMonsterDrops(
  query: AcquisitionQuery,
  methods: readonly MethodView[],
  model: AcquisitionModel,
) {
  const itemsByMethod = new Map(
    methods.map((method) => [method, dropItems(method)]),
  );
  const ids = [
    ...new Set([...itemsByMethod.values()].flatMap((items) => [...items])),
  ];
  const items = new Map<
    string,
    {
      name: string;
      quality: number;
      tooltip_html: string | null;
      is_bestiary_drop: number;
      public_path: string | null;
    }
  >();
  for (let offset = 0; offset < ids.length; offset += 500) {
    const batch = ids.slice(offset, offset + 500);
    const rows = await query(
      `SELECT i.id, i.name, i.quality, i.tooltip_html, i.is_bestiary_drop, va.public_path
        FROM items i LEFT JOIN visual_assets va
        ON va.domain = 'item' AND va.entity_id = i.id AND va.kind = 'icon'
        WHERE i.id IN (${batch.map(() => "?").join(",")})`,
      batch,
    );
    for (const row of rows)
      items.set(String(row.id), {
        name: row.name as string,
        quality: row.quality as number,
        tooltip_html: row.tooltip_html as string | null,
        is_bestiary_drop: row.is_bestiary_drop as number,
        public_path: row.public_path as string | null,
      });
  }
  const requirements = new Map<
    string,
    AltarThresholds & { max_level: number }
  >();

  const drops: Array<
    MonsterDrop & { method_id: string; chance_event: string }
  > = [];
  for (const method of methods) {
    const hasFatecharm = monsterFatecharm(model, method) !== null;
    // The in-game bestiary lists a monster's own drop entries; items resolved
    // through a distribution wrapper such as Random Map are not among them.
    const ownPoolIds = [
      ...model.rows.methodPools
        .filter((binding) => binding.method_id === method.methodId)
        .map((binding) => String(binding.pool_id)),
      ...(typeof method.detail.loot_pool_id === "string"
        ? [method.detail.loot_pool_id]
        : []),
    ];
    const directItemIds = new Set(
      ownPoolIds.flatMap((poolId) =>
        (model.entriesByPool.get(poolId) ?? []).flatMap((entry) =>
          entry.resolution === "direct" && entry.item_id ? [entry.item_id] : [],
        ),
      ),
    );
    const itemIds = itemsByMethod.get(method)!;
    for (const itemId of itemIds) {
      const conditional = method.outputs.find(
        (output) => output.item_id === itemId && output.condition_slot !== null,
      );
      const result = method.probabilityResults.find(
        (result) =>
          result.target.kind === "item" && result.target.itemId === itemId,
      );
      const row = model.methods.get(method.methodId);
      if (!row)
        throw new Error(`Missing acquisition method ${method.methodId}`);
      const neededQuestItemIds = new Set([itemId]);
      const scenario = {
        assumptions: {
          ...BASELINE_ASSUMPTIONS,
          scenario: "entered" as const,
          questNeed: "specified" as const,
        },
        neededQuestItemIds,
        itemIds: new Set([itemId]),
      };
      const chance =
        calculateMethodProbabilities(
          model.rows,
          row,
          method.detail,
          scenario,
        ).find(
          (value) =>
            value.target.kind === "item" && value.target.itemId === itemId,
        )?.probability ?? null;
      const boosted = hasFatecharm
        ? calculateMethodProbabilities(model.rows, row, method.detail, {
            ...scenario,
            assumptions: { ...scenario.assumptions, fatecharm: true },
          }).find(
            (value) =>
              value.target.kind === "item" && value.target.itemId === itemId,
          )?.probability
        : null;
      const item = items.get(itemId);
      if (!item) throw new Error(`Missing acquisition item ${itemId}`);
      const locations = [
        ...new Set(
          method.providers.map((provider) => {
            const zone = provider.location?.zoneId
              ? model.entities.get("zones")?.get(provider.location.zoneId)
              : null;
            return `${provider.name}${zone ? ` in ${String(zone.name)}` : ""}`;
          }),
        ),
      ].join(", ");
      const wave =
        typeof method.detail.wave_number === "number"
          ? `, wave ${method.detail.wave_number + 1}`
          : "";
      let tierNote: string | null = null;
      if (conditional && typeof method.detail.altar_id === "string") {
        const tier = (["common", "magic", "epic", "legendary"] as const)[
          conditional.condition_slot!
        ];
        if (!tier)
          throw new Error(`Invalid altar reward condition ${conditional.id}`);
        const id = method.detail.altar_id;
        let altar = requirements.get(id);
        if (!altar) {
          const [row] = await query(
            `SELECT magic_reward_threshold, epic_reward_threshold, legendary_reward_threshold, max_level
            FROM altars CROSS JOIN progression_rules WHERE altars.id = ? AND progression_rules.id = 1`,
            [id],
          );
          if (!row)
            throw new Error(
              `Missing altar reward requirements ${method.methodId}`,
            );
          altar = {
            magic_reward_threshold: row.magic_reward_threshold as number | null,
            epic_reward_threshold: row.epic_reward_threshold as number | null,
            legendary_reward_threshold: row.legendary_reward_threshold as
              number | null,
            max_level: row.max_level as number,
          };
          requirements.set(id, altar);
        }
        tierNote = formatAltarRequirement(tier, altar, altar.max_level);
      }
      drops.push({
        item_id: itemId,
        item_name: item.name,
        quality: item.quality,
        tooltip_html: item.tooltip_html,
        visual_public_path: item.public_path,
        note: `${locations || method.ruleId}${wave} (${(result?.event ?? "eligible_kill").replaceAll("_", " ")})${tierNote ? `: ${tierNote}` : ""}`,
        is_bestiary:
          Boolean(item.is_bestiary_drop) && directItemIds.has(itemId),
        rate: chance,
        ...(chance === null ? {} : { per_kill_chance: chance }),
        ...(boosted == null ? {} : { per_kill_chance_with_fatecharm: boosted }),
        chance_event: result?.event ?? "eligible_kill",
        method_id: method.methodId,
        ...(typeof method.detail.altar_id === "string"
          ? { altar_id: method.detail.altar_id }
          : {}),
      });
    }
    // A redacted drop keeps its row and its chance, without its item.
    const row = model.methods.get(method.methodId);
    if (!row) throw new Error(`Missing acquisition method ${method.methodId}`);
    const scenario = {
      assumptions: {
        ...BASELINE_ASSUMPTIONS,
        scenario: "entered" as const,
        questNeed: "specified" as const,
      },
      neededQuestItemIds: new Set<string>(),
    };
    const boostedResults = hasFatecharm
      ? calculateMethodProbabilities(model.rows, row, method.detail, {
          ...scenario,
          assumptions: { ...scenario.assumptions, fatecharm: true },
        })
      : [];
    for (const result of calculateMethodProbabilities(
      model.rows,
      row,
      method.detail,
      scenario,
    )) {
      if (result.target.kind !== "withheld_item") continue;
      const boosted = boostedResults.find(
        (value) => value.outcomeKey === result.outcomeKey,
      )?.probability;
      drops.push({
        item_id: `redacted:${method.methodId}:${result.target.ordinal}`,
        item_name: redactedLabel("item"),
        redacted: true,
        quality: 0,
        tooltip_html: null,
        visual_public_path: null,
        note: `${method.ruleId} (${result.event.replaceAll("_", " ")})`,
        is_bestiary: false,
        rate: result.probability,
        ...(result.probability === null
          ? {}
          : { per_kill_chance: result.probability }),
        ...(boosted == null ? {} : { per_kill_chance_with_fatecharm: boosted }),
        chance_event: result.event,
        method_id: method.methodId,
      });
    }
  }
  return drops;
}
