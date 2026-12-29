import type {
  AcquisitionRows,
  DataRow,
  PredicatePayload,
  RequirementExpression,
  RequirementRoot,
  Subject,
  SkillLearningDefinition,
} from "./types";
import { dataError } from "./queries";
export function skillLearningAtRank(
  skill: SkillLearningDefinition,
  rank: number,
): { requiredLevel: number; pointCost: number } {
  if (
    !Number.isSafeInteger(skill.maxRank) ||
    skill.maxRank < 1 ||
    !Number.isInteger(rank) ||
    rank < 1 ||
    rank > skill.maxRank
  )
    throw new RangeError(`Invalid learning rank ${rank}`);
  for (const curve of [skill.levelRequirement, skill.skillPointCost])
    if (
      !Number.isFinite(curve.base_value) ||
      !Number.isFinite(curve.bonus_per_level)
    )
      dataError("skill learning", "invalid rank curve");
  return {
    requiredLevel:
      skill.levelRequirement.base_value +
      skill.levelRequirement.bonus_per_level * (rank - 1),
    pointCost:
      skill.skillPointCost.base_value +
      skill.skillPointCost.bonus_per_level * (rank - 1),
  };
}
export function predicate(
  payload: PredicatePayload,
  subject: Subject = "player",
): RequirementExpression {
  return { kind: "predicate", predicate: { ...payload, subject } };
}
export function combine(
  kind: "all" | "any",
  operands: readonly RequirementExpression[],
): RequirementExpression {
  if (!operands.length) dataError("requirements", `empty ${kind}`);
  return operands.length === 1 ? operands[0] : { kind, operands };
}
export function composeRequirements(
  rows: AcquisitionRows,
): ReadonlyMap<string, readonly RequirementRoot[]> {
  const result = new Map<string, RequirementRoot[]>();
  const facts = rows.facts;
  const factIndexes = new Map<string, Map<unknown, DataRow[]>>();
  function matching(table: string, column: string, id: string): DataRow[] {
    const key = `${table}:${column}`;
    let groups = factIndexes.get(key);
    if (!groups) {
      groups = new Map();
      for (const row of facts[table] ?? []) {
        const group = groups.get(row[column]) ?? [];
        group.push(row);
        groups.set(row[column], group);
      }
      factIndexes.set(key, groups);
    }
    return groups.get(id) ?? [];
  }
  function add(
    key: string,
    phase: RequirementRoot["phase"],
    parts: RequirementExpression[],
    subject: Subject = "player",
    enforcement: RequirementRoot["enforcement"] = "both",
  ) {
    if (parts.length) {
      const roots = result.get(key) ?? [];
      roots.push({
        phase,
        subject,
        enforcement,
        expression: combine("all", parts),
      });
      result.set(key, roots);
    }
  }
  const withheld = () =>
    predicate({ kind: "withheld", reason: "unpublished_target" });
  function threshold(
    parts: RequirementExpression[],
    row: DataRow,
    field: string,
    metric:
      | "level"
      | "equipped_item_level"
      | "spent_skill_points"
      | "spent_veteran_points"
      | "total_veteran_points",
  ) {
    const amount = row[field];
    if (typeof amount === "number" && amount > 0)
      parts.push(
        predicate({
          kind: "metric_at_least",
          metric,
          amount,
          unit:
            metric === "level"
              ? "levels"
              : metric === "equipped_item_level"
                ? "item levels"
                : "points",
        }),
      );
  }
  for (const item of rows.entities.items ?? []) {
    const equip =
      !!item.slot ||
      ["weapon", "armor", "shield", "accessory"].includes(
        String(item.item_type),
      );
    const subject: Subject = equip ? "wearer" : "player";
    const parts: RequirementExpression[] = [];
    if (Number(item.level_required) > 0)
      parts.push(
        predicate(
          {
            kind: "metric_at_least",
            metric: "level",
            amount: Number(item.level_required),
            unit: "levels",
          },
          subject,
        ),
      );
    const classes = matching("item_class_requirements", "item_id", item.id)
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
      .map((row) =>
        // A class the creator does not offer yet has no published identity.
        row.withheld || row.unoffered_class_name
          ? predicate(
              { kind: "withheld", reason: "unpublished_target" },
              subject,
            )
          : predicate(
              {
                kind: "identity_is",
                identityKind: "class",
                id: String(row.class_id),
              },
              subject,
            ),
      );
    if (classes.length) parts.push(combine("any", classes));
    add(`item:${item.id}`, equip ? "equip" : "use", parts, subject);
  }
  for (const skill of rows.entities.skills ?? []) {
    let classes: unknown = skill.player_classes;
    if (typeof classes === "string") {
      try {
        classes = JSON.parse(classes);
      } catch {
        dataError(skill.id, "invalid player class membership");
      }
    }
    if (classes === null || classes === undefined) continue;
    if (
      !Array.isArray(classes) ||
      classes.some((value) => typeof value !== "string")
    )
      dataError(skill.id, "invalid player class membership");
    if (!classes.length) continue;
    const maxRank = Number(skill.max_level ?? 1);
    if (!Number.isSafeInteger(maxRank) || maxRank < 0)
      dataError(skill.id, "invalid maximum learning rank");
    // Skill starts at its default rank. CanUpgrade requires a higher base rank within maxLevel.
    const firstLearningRank = skill.learn_default ? 2 : 1;
    if (firstLearningRank > maxRank) continue;
    const parts: RequirementExpression[] = [];
    parts.push(
      combine(
        "any",
        classes.map((id) =>
          predicate({
            kind: "identity_is",
            identityKind: "class",
            id: String(id),
          }),
        ),
      ),
    );
    threshold(
      parts,
      skill,
      "required_spent_points",
      skill.is_veteran ? "spent_veteran_points" : "spent_skill_points",
    );
    const curve = (
      raw: unknown,
      fallback: number,
    ): { base_value: number; bonus_per_level: number } => {
      let value = raw;
      if (typeof value === "string") {
        try {
          value = JSON.parse(value);
        } catch {
          dataError(skill.id, "invalid learning curve JSON");
        }
      }
      if (value === null || value === undefined)
        return { base_value: fallback, bonus_per_level: 0 };
      if (
        typeof value !== "object" ||
        !("base_value" in value) ||
        !("bonus_per_level" in value) ||
        typeof value.base_value !== "number" ||
        typeof value.bonus_per_level !== "number" ||
        !Number.isFinite(value.base_value) ||
        !Number.isFinite(value.bonus_per_level)
      )
        dataError(skill.id, "invalid learning curve");
      return {
        base_value: value.base_value,
        bonus_per_level: value.bonus_per_level,
      };
    };
    const level = curve(
      skill.level_requirement,
      Number(skill.level_required ?? 0),
    );
    const cost = curve(
      skill.skill_point_cost,
      Number(skill.required_skill_points ?? 1),
    );
    const rank = skillLearningAtRank(
      { maxRank, levelRequirement: level, skillPointCost: cost },
      firstLearningRank,
    );
    if (rank.requiredLevel > 0)
      parts.push(
        predicate({
          kind: "metric_at_least",
          metric: "level",
          amount: rank.requiredLevel,
          unit: "levels",
        }),
      );
    if (rank.pointCost > 0)
      parts.push(
        predicate({
          kind: "metric_at_least",
          metric: skill.is_veteran
            ? "available_veteran_points"
            : "available_skill_points",
          amount: rank.pointCost,
          unit: "points",
        }),
      );
    for (const predecessor of matching(
      "skill_predecessors",
      "skill_id",
      skill.id,
    ).sort((a, b) => Number(a.ordinal) - Number(b.ordinal)))
      parts.push(
        predecessor.withheld
          ? withheld()
          : predicate({
              kind: "skill_base_rank",
              skillId: String(predecessor.predecessor_skill_id),
              rank: Number(predecessor.rank),
            }),
      );
    if (Number(skill.tier ?? 0) > 0)
      parts.push(
        predicate({
          kind: "skill_tier_choice",
          skillId: skill.id,
          tier: Number(skill.tier),
          defaultRank: skill.learn_default ? 1 : 0,
        }),
      );
    add(`skill:${skill.id}`, "learn", parts);
  }
  for (const quest of rows.entities.quests ?? []) {
    const parts: RequirementExpression[] = [];
    // Source: server-scripts/PlayerQuests.cs:CanAcceptInternal — accepting a quest needs its required level.
    // Source: server-scripts/Utils.cs:GetDailyAdventurerQuest — the daily adventurer offer also needs the recommended level and total veteran points. Other quests only recommend them.
    const offerLevel =
      quest.is_adventurer_quest &&
      Number(quest.level_recommended) > Number(quest.level_required);
    threshold(
      parts,
      quest,
      offerLevel ? "level_recommended" : "level_required",
      "level",
    );
    if (quest.is_adventurer_quest)
      threshold(
        parts,
        quest,
        "veteran_level_recommended",
        "total_veteran_points",
      );
    for (const [table, kind] of [
      ["quest_class_requirements", "class"],
      ["quest_race_requirements", "race"],
    ] as const) {
      const alternatives = matching(table, "quest_id", quest.id)
        .sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
        .map((row) =>
          row.withheld
            ? withheld()
            : predicate({
                kind: "identity_is",
                identityKind: kind,
                id: String(row[`${kind}_id`]),
              }),
        );
      if (alternatives.length) parts.push(combine("any", alternatives));
    }
    const predecessors = matching("quest_predecessors", "quest_id", quest.id)
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
      .map((row) =>
        row.withheld
          ? withheld()
          : predicate({
              kind: "quest_state",
              questId: String(row.predecessor_quest_id),
              state: "completed",
            }),
      );
    if (predecessors.length) parts.push(combine("any", predecessors));
    for (const faction of matching(
      "quest_faction_requirements",
      "quest_id",
      quest.id,
    ))
      parts.push(
        faction.withheld
          ? withheld()
          : predicate({
              kind: "faction_at_least",
              factionId: String(faction.faction_id),
              standing: Number(faction.standing),
            }),
      );
    parts.push(
      predicate({
        kind: "quest_state",
        questId: quest.id,
        state: "not_active",
      }),
    );
    // Source: server-scripts/PlayerQuests.cs:CanAcceptInternal.
    if (!quest.is_adventurer_quest && !quest.is_repeatable)
      parts.push(
        predicate({
          kind: "quest_state",
          questId: quest.id,
          state: "not_completed",
        }),
      );
    if (quest.is_adventurer_quest)
      parts.push(
        predicate({
          kind: "quest_cycle",
          questId: quest.id,
          cycle: "currently_offered",
        }),
      );
    if (quest.is_adventurer_quest || quest.is_repeatable)
      parts.push(
        predicate({
          kind: "quest_cycle",
          questId: quest.id,
          cycle: quest.is_adventurer_quest ? "daily_24h" : "repeat_8h",
        }),
      );
    add(`quest:${quest.id}`, "accept", parts);
    const objectives: RequirementExpression[] = [];
    // Source: server-scripts/EpicGatherQuest.cs:MeetsAdditionalRequirements - every required book must have been read and every profession threshold must be met.
    for (const book of matching(
      "quest_book_requirements",
      "quest_id",
      quest.id,
    ))
      objectives.push(
        book.withheld
          ? withheld()
          : predicate({ kind: "book_read", itemId: String(book.item_id) }),
      );
    for (const profession of matching(
      "quest_profession_requirements",
      "quest_id",
      quest.id,
    ))
      objectives.push(
        predicate({
          kind: "profession_percent",
          professionId: String(profession.profession_id) as
            | "alchemy"
            | "cooking"
            | "herbalism"
            | "mining"
            | "fishing"
            | "hunter",
          minimumPercent: Number(profession.minimum_percent),
        }),
      );
    for (const objective of matching(
      "quest_objectives",
      "quest_id",
      quest.id,
    ).sort((a, b) => Number(a.ordinal) - Number(b.ordinal))) {
      if (objective.role === "tracking_location") continue;
      if (objective.withheld) {
        objectives.push(withheld());
        continue;
      }
      const role = String(objective.role);
      const amount = Number(objective.amount ?? 1);
      if (
        role === "inventory_primary" ||
        role === "inventory_secondary" ||
        role === "equipped"
      ) {
        const child = matching("quest_objective_items", "id", objective.id)[0];
        if (!child?.item_id) {
          objectives.push(withheld());
          continue;
        }
        const itemId = String(child.item_id);
        if (role === "equipped")
          objectives.push(
            predicate({
              kind: "item_count",
              itemId,
              location: "equipment",
              amount,
            }),
          );
        else {
          const branches = [
            predicate({
              kind: "item_count",
              itemId,
              location: "inventory",
              amount,
            }),
            predicate({
              kind: "item_count",
              itemId,
              location: "keyring",
              amount: 1,
            }),
          ];
          if (role === "inventory_secondary")
            branches.push(
              predicate({
                kind: "item_count",
                itemId,
                location: "equipment",
                amount: 1,
              }),
            );
          objectives.push(combine("any", branches));
        }
      } else {
        const counters: Record<
          string,
          "kill" | "gather" | "brew" | "location"
        > = {
          kill_counter: "kill",
          gather_counter: "gather",
          brew_counter: "brew",
          location_visit: "location",
        };
        const counterKind = counters[role];
        if (!counterKind)
          dataError(objective.id, `unsupported objective role ${role}`);
        objectives.push(
          predicate({
            kind: "quest_progress",
            questId: quest.id,
            objectiveId: objective.id,
            counterKind,
            amount: counterKind === "location" ? 1 : amount,
          }),
        );
      }
    }
    add(`quest:${quest.id}`, "fulfill", objectives);
    add(`quest:${quest.id}`, "complete", [
      predicate({ kind: "quest_state", questId: quest.id, state: "active" }),
      ...objectives,
    ]);
  }
  for (const portal of rows.entities.portals ?? []) {
    const parts: RequirementExpression[] = [];
    threshold(parts, portal, "level_required", "level");
    threshold(parts, portal, "item_level_required", "equipped_item_level");
    if (portal.required_item_withheld) parts.push(withheld());
    else if (typeof portal.required_item_id === "string") {
      const own = combine("any", [
        predicate({
          kind: "item_count",
          itemId: portal.required_item_id,
          location: "inventory",
          amount: 1,
        }),
        predicate({
          kind: "item_count",
          itemId: portal.required_item_id,
          location: "keyring",
          amount: 1,
        }),
      ]);
      parts.push(
        portal.requires_everyone_key
          ? own
          : combine("any", [
              own,
              predicate(
                {
                  kind: "party_key",
                  itemId: portal.required_item_id,
                  onlineOnly: true,
                },
                "permitted_party",
              ),
            ]),
      );
    }
    if (portal.need_monster_dead_withheld) parts.push(withheld());
    else if (typeof portal.need_monster_dead_spawn_id === "string")
      parts.push(
        predicate(
          {
            kind: "current_monster_dead",
            monsterSpawnId: portal.need_monster_dead_spawn_id,
          },
          "current_world",
        ),
      );
    add(`portal:${portal.id}`, "enter", parts);
  }
  for (const resource of rows.entities.gathering_resources ?? []) {
    const parts: RequirementExpression[] = [];
    const profession = resource.is_mineral
      ? "mining"
      : resource.is_fishing_spot
        ? "fishing"
        : resource.is_plant
          ? "herbalism"
          : null;
    if (profession)
      parts.push(
        predicate({
          kind: "profession_floor",
          profession,
          tier: Number(resource.level ?? 0),
        }),
      );
    if (resource.tool_required_withheld) parts.push(withheld());
    if (resource.is_mineral || resource.is_fishing_spot)
      parts.push(
        predicate({
          kind: "usable_tool",
          category: resource.is_mineral ? "Pickaxe" : "Fishing Rod",
          requiresDurability: true,
        }),
      );
    add(`resource:${resource.id}`, "attempt", parts);
  }
  for (const trigger of rows.entities.summon_triggers ?? []) {
    const parts: RequirementExpression[] = [];
    for (const guard of matching(
      "summon_trigger_placeholders",
      "trigger_id",
      trigger.id,
    ).sort(
      (a, b) => Number(a.placeholder_order) - Number(b.placeholder_order),
    )) {
      parts.push(
        guard.withheld
          ? predicate(
              { kind: "withheld", reason: "unpublished_target" },
              "current_world",
            )
          : predicate(
              {
                kind: "current_monster_dead",
                monsterSpawnId: String(guard.spawn_id),
              },
              "current_world",
            ),
      );
    }
    parts.push(
      predicate(
        { kind: "event_ready", triggerId: trigger.id },
        "current_world",
      ),
    );
    add(`summon_trigger:${trigger.id}`, "activate", parts, "current_world");
  }
  return result;
}
