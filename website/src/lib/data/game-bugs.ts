interface Build {
  version: string;
  build: number;
}
export interface GameBug {
  title: string;
  summary: string;
  /** Warn before an action that can cost progress, storage or concealment. */
  risk?: boolean;
  shortLabel?: string;
  note?: string;
  affected: string;
  workaround?: string;
  steps: readonly string[];
  expected: string;
  cause: string;
  images: readonly (readonly [file: string, caption: string])[];
  observed: Build;
  reproducedAgain?: Build;
  review: Build & {
    evidence: "source" | "export" | "source and export";
    status: "supported" | "unresolved";
  };
}

const reviewBuild = { version: "0.10.8.0", build: 27581459 };
const source = {
  ...reviewBuild,
  evidence: "source",
  status: "supported",
} as const;
const exported = {
  ...reviewBuild,
  evidence: "export",
  status: "supported",
} as const;
const both = {
  ...reviewBuild,
  evidence: "source and export",
  status: "supported",
} as const;
const build25863605 = { version: "0.9.35.1", build: 25863605 };
const build25548782 = { version: "0.9.34.0", build: 25548782 };
const combat = { version: "0.9.35.5", build: 25927597 };
const itemText = { version: "0.9.37.2", build: 26187479 };

export const gameBugs = {
  "veteran-points": {
    title: "Veteran point resets",
    note: "The Veteran Master refunds only 1 point per rank. You lose 1 point for every rank that cost 2.",
    risk: true,
    summary:
      "If you spend 2 points on one rank at Veteran Level 60, you drop to 59. Resetting your veteran skills gives you back only 1 of those 2 points.",
    affected:
      "Bards learning Virtuosity, Verse of Beguilement or Final Cadence.",
    workaround: "Skip the paid reset if you've learned a two-point rank.",
    steps: [
      "On a test Bard with 60 veteran points, spend 50 on one-point ranks. Check that the character sheet still shows VT 60.",
      "Learn Virtuosity and then Verse of Beguilement. The sheet dropped to VT 59 and then VT 58. The experience needed for the next point fell by 20,000 each time.",
      "A paid reset on that character returned only 58 points. A second cycle with one two-point rank left 57. Use a disposable character for this test.",
    ],
    expected:
      "Allocating ranks preserves earned progression and resetting returns every point spent.",
    cause:
      "PlayerSkills.GetTotalVeteranPoints and ResetVeteranSkillPoints count ranks. The upgrade command charges each rank's full point cost.",
    observed: build25863605,
    review: both,
    images: [
      ["veteran-two-point-before", "The one-point ranks leave VT at 60."],
      [
        "veteran-two-point-after",
        "After Virtuosity the character sheet shows VT 59.",
      ],
      [
        "veteran-two-point-reset-loss",
        "After two reset cycles all ranks are clear and 57 points remain.",
      ],
    ],
  },
  backpack: {
    title: "Backpack storage",
    risk: true,
    summary:
      "If you have only one backpack equipped, dragging it into its own first storage slot hides the bag and locks you out of it.",
    affected: "Players with one equipped backpack.",
    workaround: "Move the bag to your main inventory before swapping it.",
    steps: [
      "On a disposable character, equip a Worn Backpack in the first bag slot. Leave its four storage slots empty.",
      "Drag the bag to the second storage slot. The game refuses the move.",
      "Dropping it onto the first slot hid the bag in both tests on 0.10.7.4. Available storage fell from four slots to zero. The screenshots below show the original test on 0.9.34.0.",
    ],
    expected: "Every slot supplied by the bag rejects this move.",
    cause:
      "PlayerInventory.OnDragAndDrop_InventorySlot_InventorySlot checks destinations above index 24. The first storage slot is index 24.",
    observed: build25548782,
    reproducedAgain: { version: "0.10.7.4", build: 27455029 },
    review: source,
    images: [
      ["backpack-bag-0-equipped", "One equipped bag provides four slots."],
      ["backpack-bag-1-slot25-refused", "The second slot rejects the move."],
      [
        "backpack-bag-2-slot24-accepted",
        "After the first-slot move neither window shows the bag.",
      ],
    ],
  },
  "dungeon-potions": {
    title: "Invisibility in dungeons",
    risk: true,
    summary:
      "Trying to drink a potion that's forbidden in a dungeon breaks invisibility, even though you keep the potion.",
    affected: "Invisible players using a potion that the dungeon refuses.",
    workaround: "Wait until you leave the dungeon to drink it.",
    steps: [
      "At level 30 or above, enter Sunken Temple with a Scroll of Invisibility and an Elixir of the Wildstride.",
      "Read the scroll and try to drink the elixir within five seconds. In both tests the character became visible. The elixir remained in inventory and its ten-second recharge started.",
    ],
    expected: "Refusing the potion leaves invisibility and recharge unchanged.",
    cause:
      "PotionItem.Use calls UsableItem.Use before checking the dungeon restriction. The base method removes invisibility.",
    observed: build25863605,
    review: source,
    images: [
      [
        "dungeon-potion-refusal",
        "The dungeon refusal appears while the character is visible.",
      ],
    ],
  },
  resurrection: {
    title: "Mana after Resurrection",
    summary:
      "Resurrection restores Mana equal to 20% of your maximum Health, up to your Mana cap.",
    affected: "Mana users whose maximum Health differs from maximum Mana.",
    steps: [
      "Record a character's maximum Health and Mana. Die to a monster and release your spirit.",
      "Have another player use Resurrection or a Scroll of Resurrection on your remains.",
      "Accept and check Mana before regeneration. In two trials a Druid with 1,060 Health and 880 Mana returned with 212 Mana.",
    ],
    expected: "Restoring 20% of maximum Mana would give that Druid 176 Mana.",
    cause:
      "Player's CmdResurrect handler uses maximum Health for both resources. EnergyResource.current caps the result at the resource maximum.",
    observed: build25863605,
    review: source,
    images: [],
  },
  "cleric-healing": {
    title: "Light of the Heavens",
    summary:
      "Your Cleric mercenary can cast Light of the Heavens and heal the other mercenaries without healing you.",
    affected: "Players relying on Light of the Heavens for their own Health.",
    workaround: "Keep a separate heal ready for yourself.",
    steps: [
      "Hire a Cleric and two other mercenaries. Give the Cleric enough Mana to cast Light of the Heavens.",
      "Keep everyone close together and injured, with the mercenaries below 60% Health. Watch the party bars when the Cleric casts.",
      "Repeat after cooldown. In both trials each mercenary gained 2,750 Health and the player gained none.",
    ],
    expected:
      "The description promises healing for all nearby allies, including the player.",
    cause:
      "AreaHealSkill.Apply uses the ordinary area filter for this spell. The mercenary and its companions share the Pet type. A player matches neither that type nor the owned-pet check.",
    observed: combat,
    review: both,
    images: [
      [
        "light-of-heavens-before",
        "The player and nearby mercenaries are injured.",
      ],
      ["light-of-heavens-after", "The party bars after the two casts."],
    ],
  },
  "mercenary-energy": {
    title: "Mercenary Rage",
    summary:
      "Warrior and Rogue mercenaries gain no extra Rage capacity from higher resource quality or veteran points.",
    affected: "Players comparing Rage-based mercenaries.",
    workaround: "Compare maximum Rage directly when hiring.",
    steps: [
      "Hire two Warriors of the same level with different resource quality. Remove their equipment and compare maximum Rage.",
      "Repeat with two unequipped Clerics and compare Mana. The measured Warriors both had 670 Rage despite multipliers of 0.9781 and 1.0235. The Clerics' Mana differed.",
    ],
    expected:
      "Resource quality and veteran increases affect maximum Rage as they do maximum Mana.",
    cause:
      "The game calls Rage Energy internally. Player.LevelUpMercenaries increases multiplierEnergy. Energy.max adds component bonuses without reading that multiplier.",
    observed: { version: "0.9.31.0", build: 24925347 },
    review: source,
    images: [],
  },
  shadowstrike: {
    title: "Shadowstrike damage",
    summary:
      "Shadowstrike counts only part of the offhand attack power shown on your character sheet.",
    affected: "Rogues comparing offhand weapons for Shadowstrike.",
    workaround:
      "Use the calculated damage on the skill page when comparing weapons.",
    steps: [
      "Learn Detect Traps and rank-one Shadowstrike. Equip a Silver Dagger in the main hand and face a training Dummy from the front.",
      "Note attack power and use Shadowstrike. Add a second Silver Dagger and repeat from the same position after cooldown.",
      "The sheet rose from 69 to 120 attack power. The second hit used 190 damage before mitigation, below the 240 suggested by the 200% tooltip.",
    ],
    expected:
      "The advertised percentage applies to the full attack power shown.",
    cause:
      "TargetDamageSkill.ApplyDamage removes part of the offhand bonus before applying the skill percentage.",
    observed: combat,
    review: source,
    images: [
      [
        "shadowstrike-empty-offhand-before",
        "One dagger gives 69 attack power.",
      ],
      [
        "shadowstrike-equipped-offhand-after",
        "Two daggers give 120 attack power with the same tooltip.",
      ],
    ],
  },
  "fisherman-slots": {
    title: "Fisherman's Hat and Trousers",
    summary:
      'The Fisherman\'s Hat goes on your head and the trousers go on your legs, even though both tooltips say "Chest".',
    affected: "Players choosing fishing costumes.",
    steps: [
      "Inspect Fisherman's Hat and Fisherman's Trousers in Inventory.",
      "Unlock both, then equip, remove and equip them again in the Wardrobe.",
      "Compare the equipped slots with another copy of each item in Inventory.",
    ],
    expected: "The inventory tooltips say Head and Legs respectively.",
    cause:
      "The inventory tooltip templates read by ScriptableItem.ToolTip contain the wrong slot label. UIWardrobe.Update uses the actual slots.",
    observed: itemText,
    review: exported,
    images: [
      [
        "fishermans-hat-inventory-before",
        "The hat says Chest before unlocking.",
      ],
      ["fishermans-trousers-inventory-before", "The trousers also say Chest."],
      ["fishermans-wardrobe-equipped-second", "The equipped hat shows Head."],
      [
        "fishermans-wardrobe-trousers-correct-slot",
        "The equipped trousers show Legs.",
      ],
      ["fishermans-hat-inventory-after", "A second hat still says Chest."],
      [
        "fishermans-trousers-inventory-after",
        "A second pair still says Chest.",
      ],
      ["witch-hat-correct-slot", "Witch Hat shows Head in Inventory."],
      [
        "fishermans-garb-correct-slot",
        "Fisherman's Garb correctly shows Chest.",
      ],
    ],
  },
  "guide-timing": {
    title: "Cast time and cooldown",
    summary:
      "Slam takes 0.5 seconds to cast and has a 45-second cooldown. The Adventurer's Guide prints both times without a space.",
    affected: "Readers of skill pages with both timers.",
    steps: [
      "Open the Adventurer's Guide and select Classes, Warrior, then Class skills.",
      'Select Slam and read the line below its resource cost. The recorded line reads "0.5s cast45s cooldown".',
    ],
    expected: "A visible gap separates cast time from cooldown.",
    cause:
      "ScriptableSkill.NormalizeCooldownColumn replaces spacing with a positioning tag. GameWikiContent.SkillBody strips that tag without inserting a space.",
    observed: build25548782,
    review: both,
    images: [
      [
        "wiki-skill-cast-and-cooldown-joined",
        "Slam's joined timing text in the in-game guide.",
      ],
    ],
  },
  "pickaxe-spelling": {
    shortLabel: "Tooltip typo",
    title: "Beryllium Pickaxe description",
    summary: 'The English tooltip reads "intrincate" instead of "intricate".',
    affected: "Players inspecting a Beryllium Pickaxe.",
    steps: [
      "Inspect a Beryllium Pickaxe in Inventory.",
      "Close and reopen Inventory and inspect the description again.",
    ],
    expected: 'The description uses the spelling "intricate".',
    cause:
      "The English text supplied to ScriptableItem.ToolTip contains the extra letter.",
    observed: itemText,
    review: exported,
    images: [
      [
        "beryllium-pickaxe-description-before",
        "The first inspection shows the extra letter.",
      ],
      [
        "beryllium-pickaxe-description-after",
        "The spelling persists after reopening Inventory.",
      ],
    ],
  },
} as const satisfies Record<string, GameBug>;
export type GameBugId = keyof typeof gameBugs;
