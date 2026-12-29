/**
 * Reputation a quest hand-in grants with its giver's faction. Adventurer
 * quests grant nothing, so they have no giver faction to credit.
 *
 * Source: server-scripts/PlayerQuests.cs:TryCompleteQuest — CmdComplete adds
 * recommendedLevel * 20 to the start NPC's faction unless adventurerQuest.
 */
export function questReputationGain(levelRecommended: number): number {
  return levelRecommended * 20;
}

/**
 * Reputation that opens a faction vendor's shop.
 * Source: server-scripts/Npc.cs:InteractNpc — a value below 15000.0 is turned away.
 */
export const FACTION_VENDOR_REPUTATION = 15000;

export interface ReputationTier {
  id: number;
  name: string;
  min_value: number | null;
  max_value: number | null;
  is_hostile: boolean;
}

/**
 * Tier a reputation value falls in. Bounds are inclusive-low, exclusive-high,
 * matching the game's cascading comparisons; NULL is unbounded.
 *
 * Source: server-scripts/UIFactions.cs:adaptTextFaction — adaptTextFaction's thresholds.
 */
export function reputationTierName(
  tiers: ReputationTier[],
  value: number,
): string {
  const tier = tiers.find(
    (t) =>
      (t.min_value === null || value >= t.min_value) &&
      (t.max_value === null || value < t.max_value),
  );
  return tier?.name ?? "Unknown";
}
