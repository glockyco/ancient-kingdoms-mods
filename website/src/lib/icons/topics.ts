import {
  Anvil,
  Archive,
  Award,
  Backpack,
  BellRing,
  Bookmark,
  BookOpen,
  BrickWall,
  CalendarDays,
  Castle,
  ChefHat,
  ChessRook,
  ChevronsUp,
  CircleDot,
  Cog,
  Coins,
  Combine,
  Compass,
  Crosshair,
  Crown,
  Dices,
  DoorOpen,
  FaceAngry,
  Feather,
  Fish,
  Flag,
  Flame,
  FlaskConical,
  Footprints,
  Gem,
  Ghost,
  Globe,
  GraduationCap,
  Hammer,
  HandHelping,
  Handshake,
  HeartCrack,
  HeartPlus,
  Hourglass,
  House,
  Info,
  KeyRound,
  Landmark,
  Leaf,
  Lightbulb,
  Lock,
  Map as MapGlyph,
  MapPin,
  Medal,
  MessageCircle,
  Music,
  Package,
  PawPrint,
  PersonStanding,
  Pickaxe,
  Puzzle,
  RefreshCw,
  Scan,
  Scroll,
  Search,
  Shield,
  Shirt,
  Shovel,
  Signpost,
  Skull,
  Snowflake,
  Sparkles,
  Star,
  Store,
  Swords,
  Target,
  Trees,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Trophy,
  type IconNode,
  User,
  Users,
  Wrench,
  Zap,
} from "lucide";

/**
 * The site's symbols. Each topic has one symbol and one color, and no symbol stands for two
 * topics, so a reader who knows the crown from the map finds the boss of an altar by it.
 * They suit the game's medieval setting, so no trucks, office buildings or stopwatches.
 * Pages name a topic and never import one of these symbols themselves, which
 * `scripts/check-design-system.mjs` enforces. Icon nodes work on the server, in workers and
 * on the map, where Svelte components do not.
 */
export const TOPICS = {
  /** Items, loot and rewards */
  item: {
    icon: Gem,
    tone: "text-amber-700 dark:text-amber-500",
    badge: "bg-amber-500/10",
  },
  /** Monsters */
  monster: {
    icon: Skull,
    tone: "text-red-600 dark:text-red-500",
    badge: "bg-red-500/10",
  },
  /** Bosses */
  boss: {
    icon: Crown,
    tone: "text-cyan-600 dark:text-cyan-500",
    badge: "bg-cyan-500/10",
  },
  /** Elites */
  elite: {
    icon: Shield,
    tone: "text-purple-600 dark:text-purple-400",
    badge: "bg-purple-500/10",
  },
  /** Fabled monsters */
  fabled: {
    icon: Star,
    tone: "text-emerald-600 dark:text-emerald-500",
    badge: "bg-emerald-500/10",
  },
  /** Hunts */
  hunt: {
    icon: Crosshair,
    tone: "text-yellow-700 dark:text-yellow-500",
    badge: "bg-yellow-500/10",
  },
  /** NPCs */
  npc: {
    icon: User,
    tone: "text-blue-600 dark:text-blue-400",
    badge: "bg-blue-500/10",
  },
  /** Notable NPCs */
  notable: {
    icon: Award,
    tone: "text-amber-700 dark:text-amber-500",
    badge: "bg-amber-500/10",
  },
  /** Zones, spawns and places on the map */
  place: {
    icon: MapPin,
    tone: "text-emerald-600 dark:text-emerald-500",
    badge: "bg-emerald-500/10",
  },
  /** Quests */
  quest: {
    icon: Scroll,
    tone: "text-orange-600 dark:text-orange-500",
    badge: "bg-orange-500/10",
  },
  /** What a quest asks for */
  objective: {
    icon: Target,
    tone: "text-red-600 dark:text-red-500",
    badge: "bg-red-500/10",
  },
  /** Skills and effects */
  skill: {
    icon: Zap,
    tone: "text-purple-600 dark:text-purple-400",
    badge: "bg-purple-500/10",
  },
  /** Classes */
  class: {
    icon: GraduationCap,
    tone: "text-indigo-600 dark:text-indigo-400",
    badge: "bg-indigo-500/10",
  },
  /** Mercenaries */
  mercenary: {
    icon: Handshake,
    tone: "text-teal-600 dark:text-teal-500",
    badge: "bg-teal-500/10",
  },
  /** Summons and pets */
  pet: {
    icon: PawPrint,
    tone: "text-cyan-600 dark:text-cyan-500",
    badge: "bg-cyan-500/10",
  },
  /** Factions */
  faction: {
    icon: Flag,
    tone: "text-indigo-600 dark:text-indigo-400",
    badge: "bg-indigo-500/10",
  },
  /** Professions */
  profession: {
    icon: Anvil,
    tone: "text-yellow-700 dark:text-yellow-500",
    badge: "bg-yellow-500/10",
  },
  /** Achievements */
  achievement: {
    icon: Trophy,
    tone: "text-amber-700 dark:text-amber-500",
    badge: "bg-amber-500/10",
  },
  /** Altars */
  altar: {
    icon: Flame,
    tone: "text-orange-600 dark:text-orange-500",
    badge: "bg-orange-500/10",
  },
  /** Chests */
  chest: {
    icon: Archive,
    tone: "text-sky-600 dark:text-sky-500",
    badge: "bg-sky-500/10",
  },
  /** Traps */
  trap: {
    icon: TriangleAlert,
    tone: "text-rose-600 dark:text-rose-500",
    badge: "bg-rose-500/10",
  },
  /** Portals */
  portal: {
    icon: CircleDot,
    tone: "text-green-600 dark:text-green-500",
    badge: "bg-green-500/10",
  },
  /** Virtue shrines */
  shrine: {
    icon: Landmark,
    tone: "text-pink-600 dark:text-pink-500",
    badge: "bg-pink-500/10",
  },
  /** Houses */
  house: {
    icon: House,
    tone: "text-amber-700 dark:text-amber-500",
    badge: "bg-amber-500/10",
  },
  /** Buried treasure */
  treasure: {
    icon: Shovel,
    tone: "text-teal-600 dark:text-teal-500",
    badge: "bg-teal-500/10",
  },
  /** Vendors and markets */
  shop: {
    icon: Store,
    tone: "text-green-600 dark:text-green-500",
    badge: "bg-green-500/10",
  },
  /** Crafting and recipes */
  craft: {
    icon: Hammer,
    tone: "text-orange-600 dark:text-orange-500",
    badge: "bg-orange-500/10",
  },
  /** Alchemy */
  alchemy: {
    icon: FlaskConical,
    tone: "text-purple-600 dark:text-purple-400",
    badge: "bg-purple-500/10",
  },
  /** Cooking */
  cooking: {
    icon: ChefHat,
    tone: "text-orange-600 dark:text-orange-500",
    badge: "bg-orange-500/10",
  },
  /** Scribing and scrolls */
  scribing: {
    icon: Feather,
    tone: "text-violet-600 dark:text-violet-400",
    badge: "bg-violet-500/10",
  },
  /** Gathering and plants */
  gathering: {
    icon: Leaf,
    tone: "text-lime-700 dark:text-lime-500",
    badge: "bg-lime-500/10",
  },
  /** Minerals */
  mining: {
    icon: Pickaxe,
    tone: "text-slate-600 dark:text-slate-400",
    badge: "bg-slate-500/10",
  },
  /** Radiant Sparks */
  spark: {
    icon: Sparkles,
    tone: "text-purple-600 dark:text-purple-400",
    badge: "bg-purple-500/10",
  },
  /** Fishing */
  fishing: {
    icon: Fish,
    tone: "text-cyan-600 dark:text-cyan-500",
    badge: "bg-cyan-500/10",
  },
  /** Packs */
  pack: {
    icon: Package,
    tone: "text-cyan-600 dark:text-cyan-500",
    badge: "bg-cyan-500/10",
  },
  /** Combining items */
  merge: {
    icon: Combine,
    tone: "text-indigo-600 dark:text-indigo-400",
    badge: "bg-indigo-500/10",
  },
  /** NPC services */
  service: {
    icon: Wrench,
    tone: "text-blue-600 dark:text-blue-400",
    badge: "bg-blue-500/10",
  },
  /** The basic facts */
  details: {
    icon: Info,
    tone: "text-sky-600 dark:text-sky-500",
    badge: "bg-sky-500/10",
  },
  /** How to get something */
  source: {
    icon: Signpost,
    tone: "text-emerald-600 dark:text-emerald-500",
    badge: "bg-emerald-500/10",
  },
  /** What something is for */
  use: {
    icon: Lightbulb,
    tone: "text-amber-700 dark:text-amber-500",
    badge: "bg-amber-500/10",
  },
  /** Keys, requirements and unlocks */
  requirement: {
    icon: KeyRound,
    tone: "text-yellow-700 dark:text-yellow-500",
    badge: "bg-yellow-500/10",
  },
  /** Armor, weapons and slots */
  equipment: {
    icon: Shirt,
    tone: "text-violet-600 dark:text-violet-400",
    badge: "bg-violet-500/10",
  },
  /** Fighting and combat stats */
  combat: {
    icon: Swords,
    tone: "text-red-600 dark:text-red-500",
    badge: "bg-red-500/10",
  },
  /** Chances and random rolls */
  chance: {
    icon: Dices,
    tone: "text-purple-600 dark:text-purple-400",
    badge: "bg-purple-500/10",
  },
  /** Values that rise */
  gain: {
    icon: TrendingUp,
    tone: "text-emerald-600 dark:text-emerald-500",
    badge: "bg-emerald-500/10",
  },
  /** Values that fall */
  lose: {
    icon: TrendingDown,
    tone: "text-red-600 dark:text-red-500",
    badge: "bg-red-500/10",
  },
  /** Regional events and invasions */
  regionalEvent: {
    icon: BellRing,
    tone: "text-orange-600 dark:text-orange-500",
    badge: "bg-orange-500/10",
  },
  /** Seasonal events and shops */
  event: {
    icon: CalendarDays,
    tone: "text-amber-700 dark:text-amber-500",
    badge: "bg-amber-500/10",
  },
  /** What someone says */
  dialogue: {
    icon: MessageCircle,
    tone: "text-cyan-600 dark:text-cyan-500",
    badge: "bg-cyan-500/10",
  },
  /** Lore and books */
  lore: {
    icon: BookOpen,
    tone: "text-cyan-600 dark:text-cyan-500",
    badge: "bg-cyan-500/10",
  },
  /** How something works */
  mechanics: {
    icon: Cog,
    tone: "text-slate-600 dark:text-slate-400",
    badge: "bg-slate-500/10",
  },
  /** The Pocket Compendium mod */
  mod: {
    icon: Puzzle,
    tone: "text-amber-700 dark:text-amber-500",
    badge: "bg-amber-500/10",
  },
  /** Exploring and travel */
  explore: {
    icon: Compass,
    tone: "text-blue-600 dark:text-blue-400",
    badge: "bg-blue-500/10",
  },
  /** Open zones */
  overworld: {
    icon: Trees,
    tone: "text-green-600 dark:text-green-500",
    badge: "bg-green-500/10",
  },
  /** Dungeons */
  dungeon: {
    icon: Castle,
    tone: "text-purple-600 dark:text-purple-400",
    badge: "bg-purple-500/10",
  },
  /** The interactive map */
  map: {
    icon: MapGlyph,
    tone: "text-emerald-600 dark:text-emerald-500",
    badge: "bg-emerald-500/10",
  },
  /** Halloween */
  halloween: {
    icon: Ghost,
    tone: "text-orange-600 dark:text-orange-500",
    badge: "bg-orange-500/10",
  },
  /** Winter Festival */
  christmas: {
    icon: Snowflake,
    tone: "text-sky-600 dark:text-sky-500",
    badge: "bg-sky-500/10",
  },
  /** Main quests */
  mainQuest: {
    icon: Bookmark,
    tone: "text-yellow-700 dark:text-yellow-500",
    badge: "bg-yellow-500/10",
  },
  /** Epic quests */
  epicQuest: {
    icon: Medal,
    tone: "text-purple-600 dark:text-purple-400",
    badge: "bg-purple-500/10",
  },
  /** Adventurers and their daily quests */
  adventurer: {
    icon: Footprints,
    tone: "text-orange-600 dark:text-orange-500",
    badge: "bg-orange-500/10",
  },
  /** Repeating and renewal */
  repeat: {
    icon: RefreshCw,
    tone: "text-teal-600 dark:text-teal-500",
    badge: "bg-teal-500/10",
  },
  /** Quests to find something */
  find: {
    icon: Search,
    tone: "text-blue-600 dark:text-blue-400",
    badge: "bg-blue-500/10",
  },
  /** Quests to deliver something */
  deliver: {
    icon: HandHelping,
    tone: "text-amber-700 dark:text-amber-500",
    badge: "bg-amber-500/10",
  },
  /** Inventory and carried items */
  inventory: {
    icon: Backpack,
    tone: "text-slate-600 dark:text-slate-400",
    badge: "bg-slate-500/10",
  },
  /** Bank */
  bank: {
    icon: Coins,
    tone: "text-blue-600 dark:text-blue-400",
    badge: "bg-blue-500/10",
  },
  /** Augment upgrades */
  upgrade: {
    icon: ChevronsUp,
    tone: "text-indigo-600 dark:text-indigo-400",
    badge: "bg-indigo-500/10",
  },
  /** Your character */
  character: {
    icon: PersonStanding,
    tone: "text-blue-600 dark:text-blue-400",
    badge: "bg-blue-500/10",
  },
  /** Parties */
  party: {
    icon: Users,
    tone: "text-blue-600 dark:text-blue-400",
    badge: "bg-blue-500/10",
  },
  /** Guilds */
  guild: {
    icon: ChessRook,
    tone: "text-indigo-600 dark:text-indigo-400",
    badge: "bg-indigo-500/10",
  },
  /** The world */
  world: {
    icon: Globe,
    tone: "text-emerald-600 dark:text-emerald-500",
    badge: "bg-emerald-500/10",
  },
  /** Chambers of Chaos */
  chambers: {
    icon: DoorOpen,
    tone: "text-amber-700 dark:text-amber-500",
    badge: "bg-amber-500/10",
  },
  /** Bard songs */
  music: {
    icon: Music,
    tone: "text-pink-600 dark:text-pink-500",
    badge: "bg-pink-500/10",
  },
  /** Death */
  death: {
    icon: HeartCrack,
    tone: "text-rose-600 dark:text-rose-500",
    badge: "bg-rose-500/10",
  },
  /** Healing */
  healing: {
    icon: HeartPlus,
    tone: "text-emerald-600 dark:text-emerald-500",
    badge: "bg-emerald-500/10",
  },
  /** Defense */
  defense: {
    icon: BrickWall,
    tone: "text-slate-600 dark:text-slate-400",
    badge: "bg-slate-500/10",
  },
  /** Targeting */
  targeting: {
    icon: Scan,
    tone: "text-yellow-700 dark:text-yellow-500",
    badge: "bg-yellow-500/10",
  },
  /** Crowd control */
  control: {
    icon: Lock,
    tone: "text-rose-600 dark:text-rose-500",
    badge: "bg-rose-500/10",
  },
  /** Time and speed */
  time: {
    icon: Hourglass,
    tone: "text-sky-600 dark:text-sky-500",
    badge: "bg-sky-500/10",
  },
  /** Threat */
  threat: {
    icon: FaceAngry,
    tone: "text-orange-600 dark:text-orange-500",
    badge: "bg-orange-500/10",
  },
} as const satisfies Record<
  string,
  { icon: IconNode; tone: string; badge: string }
>;

export type Topic = keyof typeof TOPICS;
