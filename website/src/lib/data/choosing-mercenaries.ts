/**
 * Which mercenaries experienced players bring. The game's data has no such
 * advice. It comes from Discord posts of October and November 2026, mainly by
 * tmaysn, Dino, Siens and s4credshell. Leaving out the Druid is not suggested,
 * because one player recommends it and several tried it and failed. Names and
 * pictures come from the database.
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

/** Whom to hire while leveling, with the level that allows each one. */
export const FIRST_FOUR: readonly {
  readonly level: number;
  readonly mercs: readonly MercenaryClass[];
  readonly title: string;
  readonly text: string;
}[] = [
  {
    level: 10,
    mercs: ["warrior"],
    title: "Warrior",
    text: "Keeps enemies off you.",
  },
  {
    level: 20,
    mercs: ["cleric"],
    title: "Cleric",
    text: "Keeps the Warrior alive.",
  },
  {
    level: 30,
    mercs: ["rogue", "ranger", "wizard", "bard"],
    title: "Any Damage Dealer",
    text: "Take the one you have gear for.",
  },
  {
    level: 40,
    mercs: ["druid"],
    title: "Druid",
    text: "Helps your healer. Hire it sooner if Mana runs out.",
  },
];

/** The party that endgame players settled on since the Bard was added. */
export const ENDGAME_PARTY: readonly MercenaryClass[] = [
  "warrior",
  "cleric",
  "druid",
  "wizard",
  "bard",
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
    text: "Keeps enemies off the rest of the party. It needs a shield to use Resolute Bulwark.",
    gear: "Constitution, AC and a shield",
    skills: ["challenge", "battle_shout", "resolute_bulwark"],
  },
  {
    // Source: server-scripts/Wisdom.cs:GetHealBonus — Wisdom raises healing.
    merc: "cleric",
    role: "Main healer",
    text: "Heals the whole party, raises Hit Points and AC, and removes poison and disease.",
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
    text: "Heals over time, gives Mana back, and removes fire and cold effects.",
    gear: "Wisdom",
    skills: ["swift_bloom", "manaflow", "puritys_touch"],
  },
  {
    // Source: server-scripts/Intelligence.cs:GetMagicDamageBonus,GetIntBonusMagicResistDebuff; Dexterity.cs:GetAccuracyBonus — Intelligence raises Spell Power and debuffs.
    merc: "wizard",
    role: "Magic damage",
    text: "Weakens the target and protects the party from the elements. Runs out of Mana without a Druid.",
    gear: "Intelligence, then Accuracy",
    skills: ["spellshatter", "weakness", "circle_of_protection"],
  },
  {
    // Source: server-scripts/BardMercenarySkills.cs:RefreshAura; TrapDetection.cs:Update — a Bard mercenary's songs use its Charisma, and Rogue and Bard mercenaries handle traps.
    merc: "bard",
    role: "Damage and songs",
    text: "Its songs raise everyone's damage, Haste and, from level 40, Accuracy. It also handles traps.",
    gear: "Charisma, Hit Points and resistances",
    skills: [
      "mercenary_grand_symphony",
      "mercenary_march_of_celerity",
      "mercenary_anthem_of_focus",
    ],
  },
  {
    // Source: server-scripts/TargetProjectileSkill.cs:Apply; Strength.cs:GetStrBonusDefenseDebuff — a Ranger mercenary's bow adds 150% of Dexterity to Attack Power, and Strength strengthens Hunter's Sigil.
    merc: "ranger",
    role: "Bow damage",
    text: "Shoots from a distance, so it survives hard bosses. It lowers the target's AC and, from level 40, removes fire and cold effects.",
    gear: "Dexterity, then Strength",
    skills: ["hunters_sigil", "stunshot", "mercenary_purifying_winds"],
  },
  {
    // Source: server-scripts/TargetDamageSkill.cs:ApplyDamage — a Rogue mercenary's poison attacks add 250% of Dexterity to Attack Power.
    merc: "rogue",
    role: "Dagger damage",
    text: "Strong at low levels and handles traps, but dies often in the late dungeons.",
    gear: "Strength, Dexterity and Accuracy",
    skills: ["poisoned_strike", "strong_stab", "crippling_strike"],
  },
  {
    merc: "necromancer",
    role: "Damage over time",
    text: "Curses one target and summons a skeleton. A Wizard or Ranger helps the party more.",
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
