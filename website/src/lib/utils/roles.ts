/**
 * NPC role configuration for display throughout the site.
 */

import ruleData from "#lib/acquisition/rules-data.json";
import type { NPC_ROLE_BITS } from "#lib/types/map.ts";
import type { NpcRoles } from "#lib/types/npcs.ts";
import { formatNumber, formatRange } from "#lib/utils/format.ts";
import { FACTION_VENDOR_REPUTATION } from "#lib/utils/reputation.ts";

const { augment, blessing } = ruleData;

/** Role category for icon grouping */
export type RoleCategory =
  | "quest"
  | "merchant"
  | "service"
  | "special"
  | "combat"
  | "renewal"
  | "travel";

export interface RoleConfig {
  /** Database key (e.g., "is_merchant") */
  key: keyof NpcRoles;
  /** Display label */
  label: string;
  /** Name of a list or map layer of these NPCs */
  pluralLabel: string;
  /** Role category for icon selection */
  category: RoleCategory;
}

export interface RoleDescription {
  /** Description of what this role does */
  description: string;
  /** Additional details like costs or requirements */
  details?: string[];
}

/**
 * Configuration for each NPC role.
 * Order determines display order in badges.
 *
 * Categories:
 * - quest: Quest-related services
 * - merchant: Item merchants and traders
 * - service: Services (Banker, Repairs, Skill Master, etc.)
 * - special: Special services (Priestess, Augmenter)
 * - combat: Combat (Guard)
 * - renewal: Renewal Sage
 *
 * Every other place that names a role reads its label from here.
 * Source: server-scripts/Npc.cs:InteractNpc — the trade windows are titled FACTION VENDOR, ESSENCE TRADER and AUGMENTER.
 * Source: server-scripts/UIQuestTracking.cs:TurnInLine — a finished adventurer quest says "Speak with a Taskgiver".
 */
export const ROLE_CONFIG: RoleConfig[] = [
  {
    key: "is_quest_giver",
    label: "Quest Giver",
    pluralLabel: "Quest Givers",
    category: "quest",
  },
  {
    key: "is_taskgiver_adventurer",
    label: "Adventurer Taskgiver",
    pluralLabel: "Adventurer Taskgivers",
    category: "quest",
  },
  {
    key: "is_merchant",
    label: "Merchant",
    pluralLabel: "Merchants",
    category: "merchant",
  },
  {
    key: "is_merchant_adventurer",
    label: "Adventurer Merchant",
    pluralLabel: "Adventurer Merchants",
    category: "merchant",
  },
  {
    key: "is_faction_vendor",
    label: "Faction Vendor",
    pluralLabel: "Faction Vendors",
    category: "merchant",
  },
  {
    key: "is_essence_trader",
    label: "Essence Trader",
    pluralLabel: "Essence Traders",
    category: "merchant",
  },
  {
    key: "is_bank",
    label: "Banker",
    pluralLabel: "Bankers",
    category: "service",
  },
  {
    key: "can_repair_equipment",
    label: "Repairs",
    pluralLabel: "Repairs",
    category: "service",
  },
  {
    key: "is_skill_master",
    label: "Skill Master",
    pluralLabel: "Skill Masters",
    category: "service",
  },
  {
    key: "is_veteran_master",
    label: "Veteran Master",
    pluralLabel: "Veteran Masters",
    category: "service",
  },
  {
    key: "is_reset_attributes",
    label: "Attribute Reset",
    pluralLabel: "Attribute Reset NPCs",
    category: "service",
  },
  {
    key: "is_soul_binder",
    label: "Soul Binder",
    pluralLabel: "Soul Binders",
    category: "service",
  },
  {
    key: "is_barber",
    label: "Barber",
    pluralLabel: "Barbers",
    category: "service",
  },
  {
    key: "is_inkeeper",
    label: "Innkeeper",
    pluralLabel: "Innkeepers",
    category: "service",
  },
  {
    key: "is_recruiter_mercenaries",
    label: "Mercenary Recruiter",
    pluralLabel: "Mercenary Recruiters",
    category: "service",
  },
  {
    key: "is_guild_management",
    label: "Guild Manager",
    pluralLabel: "Guild Managers",
    category: "service",
  },
  {
    key: "is_priestess",
    label: "Priestess",
    pluralLabel: "Priestesses",
    category: "special",
  },
  {
    key: "is_augmenter",
    label: "Augmenter",
    pluralLabel: "Augmenters",
    category: "special",
  },
  {
    key: "is_guard",
    label: "Guard",
    pluralLabel: "Guards",
    category: "combat",
  },
  {
    key: "is_renewal_sage",
    label: "Renewal Sage",
    pluralLabel: "Renewal Sages",
    category: "renewal",
  },
  {
    key: "is_teleporter",
    label: "Teleporter",
    pluralLabel: "Teleporters",
    category: "travel",
  },
  {
    key: "is_chambers_of_chaos_keeper",
    label: "Chambers of Chaos Keeper",
    pluralLabel: "Chambers of Chaos Keepers",
    category: "travel",
  },
];

type RoleNames = Pick<RoleConfig, "label" | "pluralLabel">;

function roleNames(key: keyof NpcRoles): RoleNames {
  const config = getRoleConfig(key);
  if (!config) throw new Error(`No names for the NPC role ${key}`);
  return config;
}

/** Names of the roles in the map's role bitmask. */
export const MAP_ROLE_NAMES: Record<keyof typeof NPC_ROLE_BITS, RoleNames> = {
  isVendor: roleNames("is_merchant"),
  isQuestGiver: roleNames("is_quest_giver"),
  canRepair: roleNames("can_repair_equipment"),
  isBank: roleNames("is_bank"),
  isInnkeeper: roleNames("is_inkeeper"),
  isSoulBinder: roleNames("is_soul_binder"),
  isSkillTrainer: roleNames("is_skill_master"),
  isVeteranTrainer: roleNames("is_veteran_master"),
  isAttributeReset: roleNames("is_reset_attributes"),
  isFactionVendor: roleNames("is_faction_vendor"),
  isEssenceTrader: roleNames("is_essence_trader"),
  isAugmenter: roleNames("is_augmenter"),
  isPriestess: roleNames("is_priestess"),
  isRenewalSage: roleNames("is_renewal_sage"),
  isAdventurerTaskgiver: roleNames("is_taskgiver_adventurer"),
  isAdventurerVendor: roleNames("is_merchant_adventurer"),
  isMercenaryRecruiter: roleNames("is_recruiter_mercenaries"),
  isGuard: roleNames("is_guard"),
  isTeleporter: roleNames("is_teleporter"),
  // Only the map names villagers. Other pages show no badge for them.
  isVillager: { label: "Villager", pluralLabel: "Villagers" },
  isGuildManagement: roleNames("is_guild_management"),
  isBarber: roleNames("is_barber"),
  isChambersOfChaosKeeper: roleNames("is_chambers_of_chaos_keeper"),
};

/**
 * Get active roles for an NPC.
 * Returns RoleConfig objects for roles where the NPC has that role enabled.
 */
export function getActiveRoles(roles: NpcRoles): RoleConfig[] {
  return ROLE_CONFIG.filter((config) => roles[config.key] === true);
}

/**
 * Get active role keys for an NPC.
 * Useful for filtering in data tables.
 */
export function getActiveRoleKeys(roles: NpcRoles): string[] {
  return ROLE_CONFIG.filter((config) => roles[config.key] === true).map(
    (config) => config.key,
  );
}

/**
 * Get role config by key.
 */
export function getRoleConfig(key: string): RoleConfig | undefined {
  return ROLE_CONFIG.find((config) => config.key === key);
}

/**
 * Get role label by key.
 */
export function getRoleLabel(key: string): string {
  return getRoleConfig(key)?.label ?? key;
}

/**
 * Normalize partial role data to a complete NpcRoles object.
 * Useful when parsing JSON that may have missing fields.
 */
export function normalizeRoles(partial: Partial<NpcRoles>): NpcRoles {
  return {
    is_merchant: partial.is_merchant ?? false,
    is_barber: partial.is_barber ?? false,
    is_quest_giver: partial.is_quest_giver ?? false,
    can_repair_equipment: partial.can_repair_equipment ?? false,
    is_bank: partial.is_bank ?? false,
    is_skill_master: partial.is_skill_master ?? false,
    is_veteran_master: partial.is_veteran_master ?? false,
    is_reset_attributes: partial.is_reset_attributes ?? false,
    is_soul_binder: partial.is_soul_binder ?? false,
    is_inkeeper: partial.is_inkeeper ?? false,
    is_taskgiver_adventurer: partial.is_taskgiver_adventurer ?? false,
    is_merchant_adventurer: partial.is_merchant_adventurer ?? false,
    is_recruiter_mercenaries: partial.is_recruiter_mercenaries ?? false,
    is_guard: partial.is_guard ?? false,
    is_faction_vendor: partial.is_faction_vendor ?? false,
    is_essence_trader: partial.is_essence_trader ?? false,
    is_priestess: partial.is_priestess ?? false,
    is_augmenter: partial.is_augmenter ?? false,
    is_guild_management: partial.is_guild_management ?? false,
    is_renewal_sage: partial.is_renewal_sage ?? false,
    is_teleporter: partial.is_teleporter ?? false,
    is_chambers_of_chaos_keeper: partial.is_chambers_of_chaos_keeper ?? false,
    is_villager: partial.is_villager ?? false,
  };
}

/**
 * Static descriptions for each role.
 * Used on the NPC detail page Services section.
 * Note: is_renewal_sage has dynamic description based on NPC data, handled separately.
 */
export const ROLE_DESCRIPTIONS: Partial<
  Record<keyof NpcRoles, RoleDescription>
> = {
  // Source: server-scripts/Npc.cs:InteractNpc — madMageTowerEntry offers confirmation before CmdEnterMadMageTower.
  is_chambers_of_chaos_keeper: {
    description: "Offers entry to the Chambers of Chaos.",
  },
  is_taskgiver_adventurer: {
    description: "Offers adventurer quests with a daily cooldown.",
    details: ["You must reach level 40."],
  },
  // Source: server-scripts/Npc.cs:InteractNpc; UIFactions.cs:adaptTextFaction — the 15,000 raw requirement appears as Friendly 14,000 / 20,000.
  is_faction_vendor: {
    description: "Sells items exclusive to its faction.",
    details: [
      `You need at least ${formatNumber(FACTION_VENDOR_REPUTATION)} reputation with this faction (Friendly ${formatNumber(14000)} / ${formatNumber(20000)} in the faction panel).`,
    ],
  },
  // Source: server-scripts/Npc.cs:InteractNpc; server-scripts/UINpcTrading.cs:Update — the trading window offers only equipment with durability above zero.
  is_essence_trader: {
    description:
      'Trade Magic-quality or better equipment for <a href="/items/primal_essence" class="reference-link">Primal Essence</a>.',
    details: ["Broken equipment cannot be traded."],
  },
  // Source: server-scripts/UIBank.cs:GetPriceNewTab; server-scripts/Player.cs:numberBankTabsUnlocked — tab costs use the unlocked count, which starts at one.
  is_bank: {
    description: "Gives you access to your bank.",
    details: [
      "Each tab has 30 slots. You start with 1 tab and can unlock 9 more.",
      `Tabs cost 200, ${formatNumber(1000)}, ${formatNumber(2000)}, ${formatNumber(5000)}, ${formatNumber(10000)}, ${formatNumber(15000)}, ${formatNumber(20000)}, ${formatNumber(50000)}, then ${formatNumber(100000)} gold.`,
    ],
  },
  is_skill_master: {
    description: "Resets your class skill points.",
    details: [
      `The reset costs 100 gold at levels ${formatRange(1, 9)}, 250 at ${formatRange(10, 19)}, 500 at ${formatRange(20, 29)}, ${formatNumber(1000)} at ${formatRange(30, 39)}, or ${formatNumber(3000)} at 40+.`,
    ],
  },
  is_veteran_master: {
    description: "Resets your veteran skill points.",
    details: [
      `The reset costs ${formatNumber(10000)} gold and a <a href="/items/token_of_redemption" class="reference-link">Token of Redemption</a>.`,
    ],
  },
  // Source: server-scripts/Player.cs:ResetAssignedAttributes,UserCode_CmdResetAttributes — reset clears the current specialization allocation and refuses curses or debuffs.
  is_reset_attributes: {
    description: "Resets attribute points for your current specialization.",
    details: [
      `The reset costs 100 gold at levels ${formatRange(1, 9)}, 250 at ${formatRange(10, 19)}, 500 at ${formatRange(20, 29)}, ${formatNumber(1000)} at ${formatRange(30, 39)}, or ${formatNumber(3000)} at 40+.`,
      "A curse or debuff prevents the reset.",
    ],
  },
  // Source: server-scripts/Player.cs:UserCode_CmdBindPlayer — stores the player's current position and zone.
  is_soul_binder: {
    description: "Sets your bind point to your current position.",
  },
  // Source: server-scripts/Npc.cs:InteractNpc — the innkeeper offers a drink for 25 gold.
  is_inkeeper: {
    description: "Serves you a random drink from its stock for 25 gold.",
  },
  // Source: server-scripts/Npc.cs:BarberPrice — BarberPrice is 100 gold.
  is_barber: {
    description: "Changes your character's appearance.",
    details: ["The change costs 100 gold."],
  },
  // Source: server-scripts/Npc.cs:InteractNpc — the mercenary recruiter opens at level 10.
  // Source: server-scripts/UIMercenaries.cs:Update,GetAllowed — active mercenary limits follow level thresholds 20, 30, and 40.
  // Source: server-scripts/UIMercenaries.cs:MaxStoredMercenaries,ButtonSummonMercenary — the roster holds ten mercenaries.
  is_recruiter_mercenaries: {
    description: "You can hire and manage up to 10 mercenaries here.",
    details: [
      "You must reach level 10 to hire mercenaries.",
      `You can have 1 active mercenary at levels ${formatRange(10, 19)}, 2 at ${formatRange(20, 29)}, 3 at ${formatRange(30, 39)}, and 4 at 40+.`,
    ],
  },
  // Source: server-scripts/Npc.cs:InteractNpc — isPriestess charges 75 gold for each Cursed Rune.
  is_priestess: {
    description: `Converts <a href="/items/cursed_rune" class="reference-link">Cursed Runes</a> in your inventory into <a href="/items/blessed_rune" class="reference-link">Blessed Runes</a> for ${formatNumber(blessing.goldPerRune)} gold each.`,
  },
  // Source: server-scripts/UINpcTrading.cs:Update — quality 2 (magic) = 10,000 gold, quality 3 (epic) = 15,000 gold, quality 4 (legendary) = 20,000 gold, else 5,000 gold
  is_augmenter: {
    description: "Removes augments from equipment and returns them to you.",
    details: [
      `Removal costs ${formatNumber(augment.recoveryGoldByQuality[2])} gold for a Magic augment, ${formatNumber(augment.recoveryGoldByQuality[3])} for an Epic augment, ${formatNumber(augment.recoveryGoldByQuality[4])} for a Legendary augment, and ${formatNumber(augment.defaultRecoveryGold)} for any other augment.`,
      "Wear the equipment or bring it in your inventory.",
    ],
  },
  is_guild_management: {
    description: "Creates guilds and manages memberships.",
    details: [
      `A new guild costs ${formatNumber(10000)} gold.`,
      "A guild can have 10 members.",
    ],
  },
  // Source: server-scripts/Npc.cs:OnAggro,CanAttack — nearby guards assist against attackable players, pets and aggressive monsters.
  is_guard: {
    description:
      "Protects the area and helps NPCs within 30 yd fight players, pets and aggressive monsters.",
  },
  // is_renewal_sage: handled dynamically in NPC detail page
  // is_teleporter: handled dynamically in NPC detail page (destination varies)
  // A role whose name says it all, such as a merchant, has no entry. Its badge links to the rules.
};

export interface RoleRules {
  /** Compendium section that explains the rules behind this service */
  href: string;
  label: string;
}

/**
 * Where the compendium explains each service an NPC offers. The NPC detail
 * page links these from its Services section.
 */
export const ROLE_RULES: Partial<Record<keyof NpcRoles, RoleRules>> = {
  is_quest_giver: { href: "/quests#how-quests-work", label: "How Quests Work" },
  is_taskgiver_adventurer: {
    href: "/professions/adventuring#how-it-works",
    label: "How Assignments Work",
  },
  is_chambers_of_chaos_keeper: {
    href: "/mechanics/chambers-of-chaos",
    label: "Chambers of Chaos",
  },
  is_merchant: {
    href: "/mechanics/inventory#merchants",
    label: "Buying, Selling, and Buyback",
  },
  is_merchant_adventurer: {
    href: "/professions/adventuring#adventurer-vendor-unlocks",
    label: "Adventurer Merchant Rewards",
  },
  is_faction_vendor: {
    href: "/mechanics/reputation#unlocks",
    label: "What Reputation Unlocks",
  },
  is_bank: {
    href: "/mechanics/inventory#bank",
    label: "Bank Storage and Tab Costs",
  },
  can_repair_equipment: {
    href: "/mechanics/inventory#durability-and-repair",
    label: "Durability and Repair",
  },
  is_skill_master: {
    href: "/mechanics/character#skills-and-specializations",
    label: "Skills and Specializations",
  },
  is_veteran_master: {
    href: "/mechanics/character#skills-and-specializations",
    label: "Skills and Specializations",
  },
  is_reset_attributes: {
    href: "/mechanics/character#attributes",
    label: "What Each Attribute Does",
  },
  is_soul_binder: {
    href: "/mechanics/world#binding-and-travel",
    label: "Binding and Travel",
  },
  is_barber: {
    href: "/mechanics/housing#appearance",
    label: "Barbers and Appearance",
  },
  is_inkeeper: {
    href: "/mechanics/inventory#consumables",
    label: "Food, Drink, and Buffs",
  },
  is_recruiter_mercenaries: {
    href: "/mercenaries#roster",
    label: "Hiring and Managing Mercenaries",
  },
  is_guild_management: {
    href: "/mechanics/guilds#membership",
    label: "Guild Membership",
  },
  is_augmenter: {
    href: "/mechanics/crafting#augments",
    label: "Attaching and Removing Augments",
  },
  is_renewal_sage: {
    href: "/mechanics/monster-spawns#renewal-sages",
    label: "Renewing Dungeon Monsters",
  },
  is_teleporter: {
    href: "/mechanics/world#binding-and-travel",
    label: "Binding and Travel",
  },
};
