import { statName } from "#lib/stats.ts";
import type { PageSection } from "#lib/components/page-sections.ts";
import { COMBAT_CHAPTERS } from "#lib/data/combat-outline.ts";
import type { MechanicsHref } from "#lib/data/mechanics.ts";
import { SEASONS } from "#lib/data/seasonal-events.ts";
import type { Topic } from "#lib/icons/topics.ts";

/** A section of a mechanics page. Its label is also the heading on the page. */
export interface MechanicsSection extends PageSection {
  /** The symbol of the heading. A part of another section has none. */
  readonly topic?: Topic;
}

/**
 * The contents of each mechanics page, in page order. A page renders its
 * contents list from here, and site search returns every entry as a result of
 * its own, so a section added to a page's contents is searchable too. A page
 * without a contents list has none. The combat page's contents are its
 * chapters, each followed by its topics.
 */
export const MECHANICS_SECTIONS: Record<
  MechanicsHref,
  readonly MechanicsSection[]
> = {
  "/mechanics/adventurers": [
    { id: "where", label: "Where They Appear", topic: "place" },
    { id: "activities", label: "What They Do", topic: "adventurer" },
    { id: "fighting", label: "Fighting Beside Them", topic: "combat" },
    { id: "talking", label: "Talking to Them", topic: "dialogue" },
    { id: "merchants", label: "Wandering Merchants", topic: "shop" },
  ],
  "/mechanics/character": [
    { id: "attributes", label: "The Six Attributes", topic: "character" },
    {
      id: "resources",
      label: `${statName("health")}, ${statName("mana")}, ${statName("rage")}, and Songs`,
      topic: "healing",
    },
    {
      id: "skills-and-specializations",
      label: "Skills, Veteran Points, and Specializations",
      topic: "skill",
    },
    { id: "macros", label: "Skillbar Macros", topic: "mechanics" },
  ],
  "/mechanics/experience": [
    { id: "levels", label: "Levels", topic: "gain" },
    { id: "level-rewards", label: "Level Rewards", topic: "item" },
    { id: "veteran-points", label: "Veteran Points", topic: "notable" },
    { id: "kill-xp", label: "Kill XP", topic: "monster" },
    { id: "death-xp", label: "Death XP", topic: "death" },
    { id: "scroll-xp", label: "Scroll XP", topic: "scribing" },
    { id: "gathering-xp", label: "Gathering XP", topic: "gathering" },
    { id: "alchemy-xp", label: "Alchemy XP", topic: "alchemy" },
    { id: "scribing-xp", label: "Scribing XP", topic: "scribing" },
    { id: "cooking-xp", label: "Cooking XP", topic: "cooking" },
    { id: "crafting-xp", label: "Crafting XP", topic: "craft" },
    { id: "augment-xp", label: "Augment XP", topic: "upgrade" },
    { id: "quest-xp", label: "Quest XP", topic: "quest" },
    { id: "zone-discovery-xp", label: "Zone Discovery XP", topic: "explore" },
  ],
  "/mechanics/housing": [
    { id: "return-home", label: "Return Home", topic: "house" },
    {
      id: "furniture",
      label: "Furniture and Home Workstations",
      topic: "craft",
    },
    { id: "appearance", label: "Barbers and Appearance", topic: "character" },
  ],
  "/mechanics/combat": COMBAT_CHAPTERS.flatMap((chapter) => [
    { id: chapter.id, label: chapter.title },
    ...chapter.topics.map((topic) => ({ id: topic.id, label: topic.title })),
  ]),
  "/mechanics/death": [],
  // The virtues are tabs, and the guide's articles lead to each one.
  "/mechanics/virtues": [],
  "/mechanics/monster-spawns": [
    { id: "cycle", label: "The Respawn Cycle", topic: "repeat" },
    {
      id: "empty-zones",
      label: "What Happens When Everyone Leaves?",
      topic: "party",
    },
    { id: "bosses", label: "Boss Respawn Timers", topic: "boss" },
    { id: "missing-boss", label: "Why a Boss Is Absent", topic: "find" },
    { id: "rare-spawns", label: "Rare Spawns", topic: "chance" },
    { id: "renewal-sages", label: "Renewal Sages", topic: "repeat" },
    { id: "spawn-windows", label: "Day and Night Spawns", topic: "time" },
    { id: "summons", label: "Kill-Triggered Summons", topic: "monster" },
    { id: "leashing", label: "Chase Limits and Resets", topic: "threat" },
    {
      id: "other-spawns",
      label: "Other Ways Monsters Appear",
      topic: "monster",
    },
  ],
  "/mercenaries#how-it-works": [],
  "/mechanics/mercenary-stats": [],
  "/mechanics/bard": [
    { id: "songs", label: "Bard Songs and Moving Auras", topic: "music" },
    { id: "cadence", label: "Final Cadence", topic: "music" },
    {
      id: "charm",
      label: "Bard Charm: Verse of Beguilement",
      topic: "control",
    },
  ],
  "/mechanics/party": [
    { id: "party", label: "Party", topic: "party" },
    { id: "shared-rewards", label: "Shared Rewards", topic: "item" },
    { id: "loot-rolls", label: "Need, Greed, and Pass", topic: "chance" },
    { id: "chat-and-follow", label: "Chat and Follow", topic: "dialogue" },
  ],
  "/mechanics/guilds": [
    { id: "membership", label: "Guild Membership", topic: "guild" },
    { id: "guild-points", label: "Guild Points", topic: "gain" },
  ],
  "/mechanics/reputation": [
    { id: "factions", label: "The Six Factions", topic: "faction" },
    { id: "ladder", label: "The Nine Tiers", topic: "details" },
    { id: "monsters", label: "Killing Monsters", topic: "monster" },
    { id: "npcs", label: "Killing NPCs", topic: "npc" },
    { id: "quests", label: "Completing Quests", topic: "quest" },
    { id: "invasions", label: "Defending Cities", topic: "combat" },
    { id: "chests", label: "Looting Faction Chests", topic: "chest" },
    { id: "pets", label: "Petting Animals", topic: "pet" },
    { id: "unlocks", label: "What Reputation Unlocks", topic: "requirement" },
    { id: "decay", label: "Decay and Limits", topic: "lose" },
  ],
  "/mechanics/world": [
    { id: "game-modes", label: "Game Modes and Hardcore", topic: "details" },
    { id: "exploration", label: "Exploration and Maps", topic: "explore" },
    { id: "map-notes", label: "Personal Map Notes", topic: "map" },
    { id: "binding-and-travel", label: "Binding and Travel", topic: "world" },
    { id: "portals", label: "Portals and Entry Requirements", topic: "portal" },
    { id: "seasonal-events", label: "Seasonal Events", topic: "event" },
  ],
  "/mechanics/regional-events": [
    { id: "availability", label: "When Events Happen", topic: "time" },
    { id: "activities", label: "What to Do", topic: "objective" },
    { id: "regions", label: "Events by Region", topic: "place" },
    { id: "rewards", label: "Goals and Rewards", topic: "item" },
    { id: "prosperity", label: "Prosperity", topic: "gain" },
    { id: "invasions", label: "City Invasions", topic: "combat" },
  ],
  "/mechanics/milldenn-market": [
    { id: "how", label: "How It Works", topic: "mechanics" },
    { id: "rare-finds", label: "Rare Finds" },
    { id: "shelves", label: "Shelves" },
  ],
  "/mechanics/chambers-of-chaos": [
    { id: "enter", label: "Enter" },
    { id: "time-limit", label: "Time Limit" },
    { id: "chambers", label: "Chambers" },
    { id: "scaling", label: "What You Face" },
    { id: "reward", label: "Your Reward" },
    { id: "catalyst", label: "Spend It" },
    { id: "failure", label: "If It Goes Wrong" },
    { id: "monsters", label: "Who Is Inside" },
  ],
  "/mechanics/seasonal-events": [
    { id: "dates", label: "Dates", topic: "event" },
    { id: "double-xp", label: "Double XP" },
    { id: "currencies", label: "Currencies" },
    { id: "seasonal-shop", label: "Seasonal Shop" },
    { id: "halloween", label: SEASONS.halloween.name },
    { id: "winter-festival", label: SEASONS.christmas.name },
  ],
  "/mechanics/inventory": [
    {
      id: "overview",
      shortLabel: "Capacity",
      label: "Storage Capacity",
      topic: "inventory",
    },
    { id: "backpacks", label: "Backpacks", topic: "equipment" },
    {
      id: "bank",
      shortLabel: "Bank",
      label: "Bank Tabs and Gold",
      topic: "bank",
    },
    {
      id: "house-chests",
      shortLabel: "House Chests",
      label: "House Chests and Shared Storage",
      topic: "house",
    },
    {
      id: "item-movement",
      shortLabel: "Stacks",
      label: "Item Movement and Stacks",
      topic: "item",
    },
    {
      id: "merchants",
      shortLabel: "Merchants",
      label: "Merchants, Buyback, and Repairs",
      topic: "shop",
    },
    { id: "loot", shortLabel: "Loot", label: "Loot Pickup", topic: "chest" },
    {
      id: "equipment-templates",
      shortLabel: "Templates",
      label: "Equipment Templates",
      topic: "character",
    },
    {
      id: "durability-and-repair",
      shortLabel: "Repairs",
      label: "Equipment Durability and Repair",
      topic: "service",
    },
    {
      id: "armor-sets",
      shortLabel: "Armor Sets",
      label: "Armor Sets",
      topic: "defense",
    },
    {
      id: "consumables",
      shortLabel: "Consumables",
      label: "Consumables and Item Types",
      topic: "alchemy",
    },
  ],
  "/mechanics/crafting": [
    { id: "crafting", label: "Crafting at a Station", topic: "craft" },
    {
      id: "augments",
      label: "Attaching and Removing Augments",
      topic: "service",
    },
    { id: "arrows", label: "Upgrading Arrows", topic: "upgrade" },
  ],
};

export function mechanicsSection(
  href: MechanicsHref,
  id: string,
): MechanicsSection {
  const section = MECHANICS_SECTIONS[href].find((entry) => entry.id === id);
  if (!section)
    throw new Error(`No section "${id}" in the contents of ${href}`);
  return section;
}
