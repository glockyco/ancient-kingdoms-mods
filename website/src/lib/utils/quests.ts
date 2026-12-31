import type { Topic } from "#lib/icons/topics.ts";
/**
 * Quest type and flag configuration for display throughout the site.
 */

// Source: server-scripts/ScriptableQuest.cs:RecommendedLevelLabel — the quest text appends the veteran level when it is positive.
export function formatRecommendedLevel(
  level: number,
  veteranLevel: number,
): string {
  return veteranLevel <= 0 ? String(level) : `${level} (VT ${veteranLevel})`;
}

type RecommendedLevels = {
  level_recommended: number;
  veteran_level_recommended: number;
};

// Source: server-scripts/UIQuests.cs:RefreshQuests — the quest log sorts by recommended level, then recommended veteran level.
export function compareRecommendedLevels(
  a: RecommendedLevels,
  b: RecommendedLevels,
): number {
  return (
    a.level_recommended - b.level_recommended ||
    a.veteran_level_recommended - b.veteran_level_recommended
  );
}

/** Quest display type (derived from quest_type in denormalization) */
export type QuestDisplayType =
  | "Kill"
  | "Gather"
  | "Deliver"
  | "Have"
  | "Find"
  | "Talk"
  | "Discover"
  | "Equip"
  | "Brew";

/** Quest flag type */
export type QuestFlag = "main" | "epic" | "daily" | "repeatable";

export interface QuestTypeConfig {
  /** Display type value */
  type: QuestDisplayType;
  topic: Topic;
}

export interface QuestFlagConfig {
  /** Flag key */
  key: QuestFlag;
  /** Display label */
  label: string;
  topic: Topic;
}

/**
 * Configuration for each quest display type.
 * Icons are rendered in components using Lucide icons.
 */
export const QUEST_TYPE_CONFIG: Record<QuestDisplayType, QuestTypeConfig> = {
  Kill: { type: "Kill", topic: "monster" },
  Gather: { type: "Gather", topic: "gathering" },
  Deliver: { type: "Deliver", topic: "deliver" },
  Have: { type: "Have", topic: "inventory" },
  Find: { type: "Find", topic: "find" },
  Talk: { type: "Talk", topic: "dialogue" },
  Discover: { type: "Discover", topic: "explore" },
  Equip: { type: "Equip", topic: "equipment" },
  Brew: { type: "Brew", topic: "alchemy" },
};

/** The verb before the completing NPC, for the types whose own objective is to reach that NPC. */
export const NPC_VISIT_VERBS: Partial<Record<string, string>> = {
  Find: "Find",
  Talk: "Talk to",
};

/**
 * Configuration for each quest flag.
 * Order determines display order in badges.
 */
export const QUEST_FLAG_CONFIG: QuestFlagConfig[] = [
  { key: "main", label: "Main", topic: "mainQuest" },
  { key: "epic", label: "Epic", topic: "epicQuest" },
  { key: "daily", label: "Adventurer", topic: "adventurer" },
  { key: "repeatable", label: "Repeatable", topic: "repeat" },
];

/**
 * Get the type config for a display type.
 */
export function getQuestTypeConfig(
  displayType: string,
): QuestTypeConfig | undefined {
  return QUEST_TYPE_CONFIG[displayType as QuestDisplayType];
}

/**
 * Get active quest flags from quest data.
 */
export function getActiveQuestFlags(quest: {
  is_main_quest: boolean;
  is_epic_quest: boolean;
  is_adventurer_quest: boolean;
  is_repeatable: boolean;
}): QuestFlagConfig[] {
  const flags: QuestFlagConfig[] = [];
  if (quest.is_main_quest) {
    const config = QUEST_FLAG_CONFIG.find((f) => f.key === "main");
    if (config) flags.push(config);
  }
  if (quest.is_epic_quest) {
    const config = QUEST_FLAG_CONFIG.find((f) => f.key === "epic");
    if (config) flags.push(config);
  }
  if (quest.is_adventurer_quest) {
    const config = QUEST_FLAG_CONFIG.find((f) => f.key === "daily");
    if (config) flags.push(config);
  }
  if (quest.is_repeatable) {
    const config = QUEST_FLAG_CONFIG.find((f) => f.key === "repeatable");
    if (config) flags.push(config);
  }
  return flags;
}

/**
 * Replace class rewards that every class receives with one shared reward. A
 * quest that gives each class the same item is giving that item to anyone,
 * so listing it once per class only repeats it.
 */
export function shareRewardsGivenToEveryClass<T>(
  rewards: readonly T[],
  classNames: readonly string[],
  reward: {
    /** Identifies the same reward across class slots, such as item and amount. */
    key: (reward: T) => string;
    /** The class a slot is for, or null for a shared reward. */
    className: (reward: T) => string | null;
    /** The reward as a shared one. */
    shared: (reward: T) => T;
  },
): T[] {
  const classesByKey = new Map<string, Set<string>>();
  for (const item of rewards) {
    const className = reward.className(item);
    if (className === null) continue;
    const key = reward.key(item);
    classesByKey.set(key, (classesByKey.get(key) ?? new Set()).add(className));
  }
  const everyClass = new Set(
    [...classesByKey]
      .filter(([, classes]) => classNames.every((name) => classes.has(name)))
      .map(([key]) => key),
  );
  const emitted = new Set<string>();
  return rewards.flatMap((item) => {
    const key = reward.key(item);
    if (reward.className(item) === null || !everyClass.has(key)) return [item];
    if (emitted.has(key)) return [];
    emitted.add(key);
    return [reward.shared(item)];
  });
}
