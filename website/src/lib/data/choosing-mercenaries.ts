/**
 * Which mercenaries experienced players bring. The game's data has no such
 * advice. It comes from the posts named in the add-mercenary-guide proposal,
 * checked for game 0.10.8.0 on 2026-12-25. Names and pictures come from the
 * database.
 */
export type MercenaryClass =
  | "warrior"
  | "cleric"
  | "druid"
  | "wizard"
  | "ranger"
  | "bard"
  | "rogue"
  | "necromancer";

/** The order in which to hire, with the level that allows each one. */
export const FIRST_FOUR: readonly {
  readonly level: number;
  readonly merc: MercenaryClass;
  readonly text: string;
}[] = [
  {
    level: 10,
    merc: "warrior",
    text: "Keeps enemies off you.",
  },
  {
    level: 20,
    merc: "cleric",
    text: "Keeps the Warrior alive.",
  },
  {
    level: 30,
    merc: "druid",
    text: "Heals too and gives Mana back.",
  },
  {
    level: 40,
    merc: "wizard",
    text: "Adds damage. A Ranger or Bard works too.",
  },
];

export const PARTIES: readonly {
  readonly id: string;
  readonly you: readonly MercenaryClass[];
  readonly title: string;
  readonly mercs: readonly MercenaryClass[];
  readonly text: string;
}[] = [
  {
    id: "damage",
    you: ["ranger", "rogue", "wizard", "necromancer", "bard"],
    title: "You Deal Damage",
    mercs: ["warrior", "cleric", "druid", "bard"],
    text: "The Bard's songs make your own attacks stronger. If you play a Bard, take a Wizard or Ranger instead.",
  },
  {
    id: "tank",
    you: ["warrior"],
    title: "You Tank",
    mercs: ["cleric", "druid", "wizard", "ranger"],
    text: "You don't need a second Warrior, so you have room for two damage dealers. A Bard can replace either of them.",
  },
  {
    id: "cleric",
    you: ["cleric"],
    title: "You Heal as a Cleric",
    mercs: ["warrior", "druid", "wizard", "bard"],
    text: "The Druid helps you heal and gives Mana back to you and the Wizard.",
  },
  {
    id: "druid",
    you: ["druid"],
    title: "You Heal as a Druid",
    mercs: ["warrior", "wizard", "ranger", "bard"],
    text: "With healing gear you can heal the party alone and bring three damage dealers. Until then, swap one of them for a Cleric.",
  },
];

export const MERCENARIES: readonly {
  readonly merc: MercenaryClass;
  readonly role: string;
  readonly text: string;
  /** What to look for on its gear, most useful first. */
  readonly gear: string;
  readonly skills: readonly string[];
}[] = [
  {
    // Source: server-scripts/Constitution.cs:GetHealthBonus — Constitution gives Hit Points.
    merc: "warrior",
    role: "Tank",
    text: "Bring one unless you tank yourself. Give it a shield, because Resolute Bulwark doesn't work without one.",
    gear: "Constitution, AC and a shield",
    skills: ["challenge", "battle_shout", "resolute_bulwark"],
  },
  {
    // Source: server-scripts/Wisdom.cs:GetHealBonus — Wisdom raises healing.
    merc: "cleric",
    role: "Main healer",
    text: "Heals one ally or the whole party, raises Hit Points and AC, and removes poison and disease.",
    gear: "Wisdom",
    skills: [
      "light_of_the_heavens",
      "blessing_of_vitality",
      "radiant_cleansing",
    ],
  },
  {
    // Source: server-scripts/Wisdom.cs:GetHealingPerSecondBuffBonus — Wisdom raises healing over time.
    merc: "druid",
    role: "Second healer",
    text: "Heals over time, gives Mana back and removes fire and cold effects. Most players keep it until the whole party has gear from the Temple of Valaark.",
    gear: "Wisdom",
    skills: ["swift_bloom", "manaflow", "puritys_touch"],
  },
  {
    // Source: server-scripts/Intelligence.cs:GetMagicDamageBonus,GetIntBonusMagicResistDebuff; Dexterity.cs:GetAccuracyBonus — Intelligence raises Spell Power and debuffs.
    merc: "wizard",
    role: "Magic damage",
    text: "Lowers the target's Magic Resist and attack speed, and protects the party from the elements.",
    gear: "Intelligence, then Accuracy if its spells miss",
    skills: ["spellshatter", "weakness", "circle_of_protection"],
  },
  {
    // Source: server-scripts/TargetProjectileSkill.cs:Apply; Strength.cs:GetStrBonusDefenseDebuff — a Ranger mercenary's bow adds 150% of Dexterity to Attack Power, and Strength strengthens Hunter's Sigil.
    merc: "ranger",
    role: "Bow damage",
    text: "Shoots from a distance, so it survives hard bosses better than a Rogue. It also lowers the target's AC.",
    gear: "Dexterity, then Strength for a stronger Hunter's Sigil",
    skills: ["hunters_sigil", "stunshot", "final_vigil"],
  },
  {
    // Source: server-scripts/BardMercenarySkills.cs:RefreshAura — a Bard mercenary's songs use its Charisma.
    merc: "bard",
    role: "Damage and songs",
    text: "Its songs raise the whole party's damage, Haste and, from level 40, Accuracy. It fights up close, so it needs Hit Points and resistances in the endgame.",
    gear: "Charisma for stronger songs",
    skills: [
      "mercenary_grand_symphony",
      "mercenary_march_of_celerity",
      "mercenary_anthem_of_focus",
    ],
  },
  {
    // Source: server-scripts/TargetDamageSkill.cs:ApplyDamage — a Rogue mercenary's poison attacks add 250% of Dexterity to Attack Power.
    merc: "rogue",
    role: "Dagger damage",
    text: "Strong at low levels and lowers the target's physical damage. It dies often against late bosses, so most players switch to a Ranger or Bard.",
    gear: "Strength and Dexterity, later Accuracy",
    skills: ["poisoned_strike", "strong_stab", "crippling_strike"],
  },
  {
    merc: "necromancer",
    role: "Damage over time",
    text: "Curses and poisons one target and summons a skeleton. Few players bring one, because a Wizard or Ranger helps the party more.",
    gear: "Intelligence",
    skills: [
      "mercenary_wasting_plague",
      "mercenary_drain_soul",
      "mercenary_summon_undead",
    ],
  },
];

/** How to fight one group at a time. */
export const PULL_STEPS: readonly string[] = [
  "Stop where you want to fight, away from other enemies.",
  "Set your mercenaries to defensive stance and Hold Position.",
  "Hit the enemy once and run back to your party.",
  "Switch to aggressive stance and cancel Hold Position.",
];
