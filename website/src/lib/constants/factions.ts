import Eclipse from "@lucide/svelte/icons/eclipse";
import ShieldHalf from "@lucide/svelte/icons/shield-half";
import MoonStar from "@lucide/svelte/icons/moon-star";
import Mountain from "@lucide/svelte/icons/mountain";
import Scale from "@lucide/svelte/icons/scale";
import Sprout from "@lucide/svelte/icons/sprout";
import Sun from "@lucide/svelte/icons/sun";
import type { Component } from "svelte";

export interface FactionAccent {
  icon: Component;
  /** Icon colour class. */
  color: string;
  /** Badge background class for the overview card. */
  bg: string;
}

/**
 * Emblem and colour per faction id. The game exports no faction artwork. An emblem is the
 * faction's own sign, so it is no topic's symbol.
 */
export const FACTION_ACCENTS: Record<string, FactionAccent> = {
  elven_kingdom: {
    icon: Sprout,
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
  },
  children_of_illithor: {
    icon: Mountain,
    color: "text-amber-500",
    bg: "bg-amber-500/10",
  },
  army_of_order: { icon: Scale, color: "text-blue-500", bg: "bg-blue-500/10" },
  the_forsaken: {
    icon: Eclipse,
    color: "text-slate-400",
    bg: "bg-slate-400/10",
  },
  dark_alliance: { icon: MoonStar, color: "text-red-500", bg: "bg-red-500/10" },
  ancient_gods: {
    icon: Sun,
    color: "text-purple-500",
    bg: "bg-purple-500/10",
  },
};

export const FACTION_ACCENT_FALLBACK: FactionAccent = {
  icon: ShieldHalf,
  color: "text-muted-foreground",
  bg: "bg-muted",
};
