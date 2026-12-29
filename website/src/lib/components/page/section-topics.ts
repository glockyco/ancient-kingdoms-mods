import type { Component } from "svelte";
import BookOpen from "@lucide/svelte/icons/book-open";
import CalendarDays from "@lucide/svelte/icons/calendar-days";
import Cog from "@lucide/svelte/icons/cog";
import Compass from "@lucide/svelte/icons/compass";
import Dices from "@lucide/svelte/icons/dices";
import Gem from "@lucide/svelte/icons/gem";
import Hammer from "@lucide/svelte/icons/hammer";
import KeyRound from "@lucide/svelte/icons/key-round";
import MapPin from "@lucide/svelte/icons/map-pin";
import MessageCircle from "@lucide/svelte/icons/message-circle";
import PawPrint from "@lucide/svelte/icons/paw-print";
import Scroll from "@lucide/svelte/icons/scroll";
import ScrollText from "@lucide/svelte/icons/scroll-text";
import Shield from "@lucide/svelte/icons/shield";
import ShoppingBag from "@lucide/svelte/icons/shopping-bag";
import Skull from "@lucide/svelte/icons/skull";
import Swords from "@lucide/svelte/icons/swords";
import Target from "@lucide/svelte/icons/target";
import TrendingDown from "@lucide/svelte/icons/trending-down";
import TrendingUp from "@lucide/svelte/icons/trending-up";
import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
import Users from "@lucide/svelte/icons/users";
import Zap from "@lucide/svelte/icons/zap";

/**
 * The icon of each topic a section can have. A topic looks the same on every page, so a
 * reader finds the loot of a monster and the rewards of a quest by the same gem.
 */
export const SECTION_TOPICS = {
  /** Where something is */
  place: { icon: MapPin, color: "text-emerald-500" },
  /** How to get something */
  source: { icon: Compass, color: "text-emerald-500" },
  /** What someone sells */
  shop: { icon: ShoppingBag, color: "text-green-500" },
  /** Items and rewards */
  loot: { icon: Gem, color: "text-amber-500" },
  /** What something needs or unlocks */
  requirement: { icon: KeyRound, color: "text-yellow-500" },
  /** Recipes and what an item is used for */
  craft: { icon: Hammer, color: "text-orange-500" },
  /** Quests */
  quest: { icon: Scroll, color: "text-orange-500" },
  /** What a quest asks for */
  objective: { icon: Target, color: "text-red-500" },
  /** The basic facts */
  details: { icon: ScrollText, color: "text-sky-500" },
  /** Skills and effects */
  skill: { icon: Zap, color: "text-purple-500" },
  /** Chances */
  odds: { icon: Dices, color: "text-purple-500" },
  /** Fighting */
  combat: { icon: Swords, color: "text-red-500" },
  /** Monsters */
  monster: { icon: Skull, color: "text-red-500" },
  /** Traps */
  trap: { icon: TriangleAlert, color: "text-rose-500" },
  /** NPCs and characters */
  people: { icon: Users, color: "text-blue-500" },
  /** Pets and mercenaries */
  pet: { icon: PawPrint, color: "text-teal-500" },
  /** What is worn */
  equipment: { icon: Shield, color: "text-blue-500" },
  /** Values that rise */
  gain: { icon: TrendingUp, color: "text-emerald-500" },
  /** Values that fall */
  lose: { icon: TrendingDown, color: "text-red-500" },
  /** Events */
  event: { icon: CalendarDays, color: "text-amber-500" },
  /** What someone says */
  text: { icon: MessageCircle, color: "text-cyan-500" },
  /** Background story */
  lore: { icon: BookOpen, color: "text-cyan-500" },
  /** How something works */
  mechanics: { icon: Cog, color: "text-slate-500" },
} satisfies Record<string, { icon: Component; color: string }>;

export type SectionTopic = keyof typeof SECTION_TOPICS;
