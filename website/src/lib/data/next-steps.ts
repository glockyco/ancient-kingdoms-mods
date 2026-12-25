/**
 * The order in which experienced players take on dungeons and bosses from level
 * 30 to the endgame. The game's data has no such order. It comes from the posts
 * named in the add-next-steps-guide proposal, checked for game 0.10.8.0 on
 * 2026-12-25. Names, pictures, keys and resistances come from the database.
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
  /** Items that open a door or summon a boss. */
  readonly keys: readonly string[];
  /** Zones whose air harms everyone below a resistance. */
  readonly hazards: readonly string[];
}

export const NEXT_STEPS: readonly NextStep[] = [
  {
    id: "level-30",
    title: "The First Big Dungeons",
    level: "Level 30 to 40",
    scene: "lizardmens_den",
    sceneY: 40,
    text: "Pick the dungeon whose monsters are close to your level. In the Lizardmen's Den, the right side is easier than the left.",
    stops: [
      { ref: "zones/black_ice_deep", note: "The easiest of the three" },
      { ref: "zones/lizardmens_den", note: "Start on the right side" },
      { ref: "zones/trolls_cave", note: "Good from the mid-30s to 40" },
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
    text: "Twisted Haunt gives good experience and gear for everyone. Skarr's Lair gives less experience, but its last boss drops artifacts that damage dealers keep for a long time.",
    stops: [
      { ref: "zones/the_twisted_haunt", note: "Experience and gear" },
      { ref: "monsters/skreek_venomclaw", note: "Artifacts, late 40s" },
    ],
    keys: ["ornate_key"],
    hazards: [],
  },
  {
    id: "krom-razz",
    title: "Krom Razz",
    level: "Veteran level 0 to 10",
    scene: "krom_razz",
    sceneY: 40,
    text: "Gear up yourself and all your mercenaries here. Leave the last boss for later if he is too hard. The first two fabled bosses are easy and drop upgrades.",
    stops: [
      { ref: "zones/krom_razz", note: "Gear for the whole party" },
      { ref: "monsters/fabled_archivist_phaendar", note: "Easy fabled boss" },
      { ref: "monsters/fabled_ancient_spirit", note: "Easy fabled boss" },
    ],
    keys: ["demon_stone"],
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
    keys: ["waterstone_of_the_ancients"],
    hazards: [],
  },
  {
    id: "winterforge",
    title: "Vault of the Vanished and Winterforge",
    level: "Veteran level 50 to 100",
    scene: "winterforge",
    sceneY: 4,
    text: "Work through both side by side. Groups of monsters are dangerous in both, so pull few at a time. Winterforge has the better armor sets, and many players stay for a long time.",
    stops: [
      { ref: "monsters/north_gates_guardian", note: "Winterforge" },
      { ref: "monsters/king_thrym", note: "Winterforge" },
      { ref: "monsters/morwyn_bloodmoon", note: "Vault, before Hrimsorr" },
      { ref: "monsters/vaeltharos", note: "Last in the Vault" },
      {
        ref: "monsters/hrimsorr_the_glacial_seer",
        note: "Hard on mercenaries",
      },
    ],
    keys: ["small_rusty_key", "frosty_key", "crimson_sigil_key"],
    hazards: [],
  },
  {
    id: "molten-sanctuary",
    title: "Molten Sanctuary",
    level: "Veteran level 100 and up",
    scene: "molten_sanctuary",
    sceneY: 30,
    text: "You need gear from Winterforge first. Craft earrings, rings and amulets with Fire Resist to get in. The armor from here also has the Magic Resist you need for the Temple of Valaark.",
    stops: [
      { ref: "zones/molten_sanctuary", note: "Gear for everyone" },
      { ref: "monsters/avatar_of_fire", note: "Save him for last" },
    ],
    keys: [],
    hazards: ["molten_sanctuary"],
  },
  {
    id: "temple-of-valaark",
    title: "Temple of Valaark",
    level: "After Molten Sanctuary",
    scene: "temple_of_valaark",
    sceneY: 40,
    text: "Start with the south wing. The north wing has a key of its own, and everyone in the party needs it. Avatar of War is about as hard as the temple, and each try costs a Glowing Spine of War, so wait until you are ready.",
    stops: [
      { ref: "zones/temple_of_valaark", note: "South wing first" },
      { ref: "monsters/avatar_of_war", note: "In Winterforge" },
    ],
    keys: ["draconic_key", "key_to_the_north_wing", "glowing_spine_of_war"],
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
    keys: ["key_to_old_valorath"],
    hazards: [],
  },
];
