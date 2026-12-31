/**
 * The order in which experienced players take on dungeons and bosses from level
 * 1 to the endgame. The game's data has no such order. It comes from Discord
 * posts of 2026, mainly by Dune (April to July), Faith (May and June), Axel
 * (August and October) and the developer MarcTRS (1 September). A step names a
 * level range only where at least two experienced players do. Names, pictures,
 * keys and resistances come from the database.
 */
/** A page of the site, as its route and id, such as `monsters/thalassor`. */
export type StopRef = `${"zones" | "monsters"}/${string}`;
export interface NextStep {
  readonly id: string;
  readonly title: string;
  readonly level: string;
  /** The zone whose picture heads the step. */
  readonly scene: string;
  /** How far down the picture the strip shown is, in percent. */
  readonly sceneY: number;
  readonly text: string;
  /** Where to go, in the order the places usually become doable. */
  readonly stops: readonly { readonly ref: StopRef; readonly note: string }[];
  /** The cities whose main quests start here, each with its first quest and dungeon. */
  readonly cities?: readonly {
    readonly name: string;
    readonly quest: string;
    readonly zone: string;
  }[];
  /** The main quests that lead through the step, in order. */
  readonly quests: readonly string[];
  /** Items that open a door or summon a boss. */
  readonly keys: readonly { readonly id: string; readonly note: string }[];
  /** Zones whose air harms everyone below a resistance. */
  readonly hazards: readonly string[];
}

export const NEXT_STEPS: readonly NextStep[] = [
  {
    id: "level-1",
    title: "Your Home City",
    level: "Level 1 to 15",
    scene: "crescent_coast",
    sceneY: 50,
    text: "Follow the main quest, which leads you to your city's first dungeon. The other three cities have main quests of their own. Their rewards are much like yours, so do them if you want to explore or need a few more levels. Hire a mercenary at level 10.",
    cities: [
      { name: "Milldenn", quest: "1_sailing_the_seas", zone: "lost_archives" },
      {
        name: "Alaenanore Village",
        quest: "1_pack_of_rats",
        zone: "the_forgotten_catacombs",
      },
      {
        name: "Bonebreach",
        quest: "1_noises_at_night",
        zone: "crypt_of_decay",
      },
      {
        name: "Thogh Maldur",
        quest: "1_shortage_of_supplies",
        zone: "abandoned_mines",
      },
    ],
    stops: [],
    quests: [],
    keys: [],
    hazards: [],
  },
  {
    id: "level-15",
    title: "Despair and the Lizardmen",
    level: "Level 15 to 25",
    scene: "despair",
    sceneY: 50,
    text: "The main quests of all four cities meet here in the Lone-Lands. In the Lizardmen's Den, the right side is easier than the left. Bring two mercenaries for High Priestess Kaex.",
    stops: [
      { ref: "zones/despair", note: "Leave the depths for later" },
      { ref: "zones/lizardmens_den", note: "Start on the right side" },
      { ref: "monsters/high_priestess_kaex", note: "Main quest boss" },
    ],
    quests: [
      "12_brothers_in_arms",
      "13_the_summoning_chamber",
      "16_first_brood",
    ],
    keys: [],
    hazards: [],
  },
  {
    id: "level-30",
    title: "Black Ice Deep and Trolls Cave",
    level: "Level 25 to 40",
    scene: "black_ice_deep",
    sceneY: 45,
    text: "Stay with the main quest. It sends you to Black Ice Deep for the materials of a chest and leg piece, a big upgrade that you craft around level 30. Then go to Trolls Cave until about level 40.",
    stops: [
      { ref: "zones/black_ice_deep", note: "Crafted armor and good gold" },
      { ref: "zones/trolls_cave", note: "From the mid-30s" },
    ],
    quests: [
      "17_black_ice_deep",
      "24_chronicles_of_the_lost_crown",
      "25_rekindling_the_royal_radiance",
    ],
    keys: [],
    hazards: [],
  },
  {
    id: "level-40",
    title: "The Road to 50",
    level: "Level 40 to 50",
    scene: "the_twisted_haunt",
    sceneY: 40,
    text: "The main quest shows you how to get into the Twisted Haunt, but you must be Honored with the Elven Kingdom first. If you aren't, do quests in the Twilight Forest or kill bosses in the Lizardmen's Den and the Forgotten Catacombs. Skarr's Lair gives less experience, but its last boss drops artifacts that damage dealers keep for a long time.",
    stops: [
      { ref: "zones/the_twisted_haunt", note: "Experience and gear" },
      { ref: "monsters/skreek_venomclaw", note: "Artifacts, late 40s" },
    ],
    quests: [
      "29_trial_of_the_ancients",
      "30_twisted_haunt",
      "31_shards_of_the_elements",
    ],
    keys: [{ id: "ornate_key", note: "Opens the Twisted Haunt" }],
    hazards: [],
  },
  {
    id: "krom-razz",
    title: "Krom Razz",
    level: "Veteran level 0 to 10",
    scene: "krom_razz",
    sceneY: 40,
    text: "From here on, the main quest gets ahead of you, so take your time. Gear up yourself and all your mercenaries, and leave the last boss for later if he is too hard. The first two fabled bosses are easy and drop upgrades.",
    stops: [
      { ref: "zones/krom_razz", note: "Gear for the whole party" },
      { ref: "monsters/fabled_archivist_phaendar", note: "Easy fabled boss" },
      { ref: "monsters/fabled_ancient_spirit", note: "Easy fabled boss" },
    ],
    quests: [
      "34_the_scroll_of_divine_restoration",
      "35_echoes_of_the_demon_wing",
    ],
    keys: [{ id: "demon_stone", note: "Krom Razz, to Zarothak" }],
    hazards: [],
  },
  {
    id: "sunken-temple",
    title: "Sunken Temple and the First World Bosses",
    level: "Veteran level 10 to 20",
    scene: "sunken_temple",
    sceneY: 40,
    text: "Clear the temple up to Thalassor. Most players can't beat him yet. Kill the three easier world bosses whenever they are up.",
    stops: [
      { ref: "zones/sunken_temple", note: "Everything before Thalassor" },
      { ref: "monsters/ancient_cyclops", note: "The easiest world boss" },
      { ref: "monsters/pyroth", note: "After Ancient Cyclops" },
      { ref: "monsters/nyxarion", note: "After Pyroth" },
    ],
    quests: [],
    keys: [],
    hazards: [],
  },
  {
    id: "avatars",
    title: "Thalassor, Avatars and Fabled Bosses",
    level: "Veteran level 20 to 50",
    scene: "the_forgotten_catacombs",
    sceneY: 40,
    text: "Many bosses open up at once, so rotate between them. Avatar of Water is a big step up from Thalassor. Spirit of the Forest and Urzak are the two hard world bosses. The first boss of the Vault and of Winterforge also fall around now.",
    stops: [
      { ref: "monsters/thalassor", note: "Usually from 20" },
      { ref: "monsters/fabled_captain_aerendyl", note: "The catacombs" },
      { ref: "monsters/avatar_of_water", note: "Usually 30 to 50" },
      { ref: "monsters/sszaryx", note: "The Scaled Sanctum" },
      { ref: "monsters/spirit_of_the_forest", note: "Hard world boss" },
      { ref: "monsters/urzak_the_untamed", note: "The hardest world boss" },
      { ref: "monsters/druvina_mournscale", note: "First in the Vault" },
      { ref: "monsters/captain_kragek", note: "First in Winterforge" },
    ],
    quests: ["37_tears_of_eratiath"],
    keys: [
      { id: "waterstone_of_the_ancients", note: "Summons Avatar of Water" },
    ],
    hazards: [],
  },
  {
    id: "winterforge",
    title: "Vault of the Vanished and Winterforge",
    level: "Veteran level 50 to 100",
    scene: "winterforge",
    sceneY: 4,
    text: "Work through both side by side. Groups of monsters are dangerous in both, so pull few at a time. Both also have dangerous traps, which a Rogue or Bard disarms. A mercenary does it on its own. King Thrym is easier than Morwyn Bloodmoon, and many players farm Winterforge until far past level 100.",
    stops: [
      { ref: "monsters/north_gates_guardian", note: "Winterforge" },
      { ref: "monsters/king_thrym", note: "Winterforge" },
      { ref: "monsters/morwyn_bloodmoon", note: "Vault, before Vaeltharos" },
      { ref: "monsters/vaeltharos", note: "Last in the Vault" },
      {
        ref: "monsters/hrimsorr_the_glacial_seer",
        note: "Usually the last in Winterforge",
      },
    ],
    quests: ["38_whispers_of_the_vanished", "39_the_dragons_veil"],
    keys: [
      { id: "frosty_key", note: "Vault, to the first floor" },
      { id: "small_rusty_key", note: "Vault, to the second floor" },
      { id: "crimson_sigil_key", note: "Vault, to Vaeltharos" },
    ],
    hazards: [],
  },
  {
    id: "molten-sanctuary",
    title: "Molten Sanctuary",
    level: "Veteran level 100 and up",
    scene: "molten_sanctuary",
    sceneY: 30,
    text: "You need gear from Winterforge first. Craft earrings, rings and amulets with Fire Resist to get in. Your tank needs more than the entrance asks for, closer to 1\u202F000 for the bosses. The armor from here also has the Magic Resist you need for the Temple of Valaark.",
    stops: [
      { ref: "zones/molten_sanctuary", note: "Gear for everyone" },
      { ref: "monsters/avatar_of_fire", note: "Save him for last" },
    ],
    quests: [],
    keys: [],
    hazards: ["molten_sanctuary"],
  },
  {
    id: "temple-of-valaark",
    title: "Temple of Valaark",
    level: "After Molten Sanctuary",
    scene: "temple_of_valaark",
    sceneY: 40,
    text: "Start with the south wing. The north wing has a key of its own, and everyone in the party needs it. Its quest requires the full Draconium armor and Revered with the Ancient Gods. Sunken Temple and Molten Sanctuary lower that reputation, and monsters in the temple raise it. Avatar of War is about as hard as the temple, and each try costs a Glowing Spine of War, so wait until you are ready.",
    stops: [
      { ref: "zones/temple_of_valaark", note: "South wing first" },
      { ref: "monsters/avatar_of_war", note: "In Winterforge" },
    ],
    quests: [],
    keys: [
      { id: "draconic_key", note: "One for everyone in the party" },
      { id: "key_to_the_north_wing", note: "One for everyone in the party" },
      { id: "glowing_spine_of_war", note: "Summons Avatar of War" },
    ],
    hazards: ["temple_of_valaark"],
  },
  {
    id: "old-valorath",
    title: "Old Valorath",
    level: "After the Temple of Valaark",
    scene: "old_valorath",
    sceneY: 40,
    text: "The hardest dungeon in the game. Collect the gear from the Temple of Valaark for the whole party first. The last two bosses are very long fights.",
    stops: [
      { ref: "zones/old_valorath", note: "Poison and Disease Resist help" },
      { ref: "monsters/corrupted_valaark", note: "Long fight" },
      { ref: "monsters/avatar_of_hate", note: "The final boss" },
    ],
    quests: [],
    keys: [{ id: "key_to_old_valorath", note: "Opens Old Valorath" }],
    hazards: [],
  },
];
