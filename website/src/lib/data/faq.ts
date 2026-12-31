/**
 * The questions players ask most often, each with a short answer and links to
 * the pages that explain more. The FAQ page, site search and the sitemap read
 * them from here. Every id is a URL fragment that players share, so keep it
 * when a question's wording changes.
 */
/** An image from the game, as the domain, entity and kind of its visual_assets row. */
export type FaqImage = `${string}/${string}/${string}`;
export interface FaqEntry {
  readonly id: string;
  readonly image: FaqImage;
  readonly question: string;
  readonly answer: string;
  readonly links: readonly { readonly href: string; readonly label: string }[];
  /** Other words players use for the question, for search. */
  readonly terms: string;
}
export interface FaqTopic {
  readonly id: string;
  readonly title: string;
  /** The zone picture behind the topic's title. */
  readonly scene: FaqImage;
  /** How far down the picture the strip shown is, in percent. */
  readonly sceneY: number;
  readonly entries: readonly FaqEntry[];
}

export const FAQ: readonly FaqTopic[] = [
  {
    id: "monsters",
    title: "Monsters and Bosses",
    scene: "zone/winterforge/shot",
    sceneY: 4,
    entries: [
      {
        // Source: server-scripts/Monster.cs:UpdateServer_DEAD — a rare monster rolls its chance when the timer ends, and a failed roll starts the full timer again.
        // Source: server-scripts/Monster.cs:SetRespawnBosses — a rare boss or elite whose timer has ended waits for one more full timer when the world starts.
        id: "rare-spawn",
        image: "monster/forsaken_skeleton/portrait",
        question: "Why won't a rare monster spawn?",
        answer:
          "When its respawn timer ends, a rare monster rolls its spawn chance once. If the roll fails, the whole timer starts again. With a 40% chance and a 20-minute timer, it gets one 40% roll every 20 minutes, and failed rolls don't raise the next chance. Rare bosses and elites also stay away for one full timer each time you start your world.",
        links: [
          {
            href: "/mechanics/monster-spawns#rare-spawns",
            label: "Rare Spawns",
          },
          {
            href: "/mechanics/monster-spawns#missing-boss",
            label: "Why a Boss Is Absent",
          },
        ],
        terms: "spawn chance elite not spawning missing percent roll",
      },
      {
        // Source: server-scripts/Monster.cs:OnDeath — the respawn deadline adds the corpse time to the respawn timer.
        id: "respawn-time",
        image: "monster/ancient_cyclops/portrait",
        question: "How long does a boss take to respawn?",
        answer:
          "Between 10 minutes and 8 hours, depending on the boss. Its page shows the time. The timer starts when the corpse disappears, 5 minutes after the kill for most bosses.",
        links: [
          {
            href: "/mechanics/monster-spawns#bosses",
            label: "Respawn Times of All Bosses",
          },
        ],
        terms: "world boss elite timer respawn time",
      },
      {
        // Source: server-scripts/NetworkManagerMMO.cs:OnStartServer,UpdateServer; Database.cs:CreateServerInfo — the clock behind the timers is saved and continues from the saved value at the next start, so no time passes while the game is off.
        // Source: server-scripts/Monster.cs:SetRespawnBosses — boss and elite deadlines are saved, and a rare one that is due waits one more full timer.
        id: "timers-offline",
        image: "monster/xylevis/portrait",
        question: "Do respawn timers run while the game is closed?",
        answer:
          "No. The game saves the time a boss or elite has left, and its timer continues when you play again. The minutes are real time, not game time. On a server that stays on, timers also run while you are away. Regular monsters are back whenever you start your own world.",
        links: [
          {
            href: "/mechanics/monster-spawns#bosses",
            label: "Boss Respawn Timers",
          },
        ],
        terms: "offline logged out restart real time game time",
      },
      {
        // Source: server-scripts/Player.cs:UserCode_CmdResetDungeon__Int32__Int64 — renewal ends the respawn timers of a dungeon's dead monsters and leaves living ones alone.
        id: "renewal-sage",
        image: "npc/elowen_brightsong/primary",
        question: "What does a Renewal Sage do?",
        answer:
          "For gold, the sage ends the respawn timers of all dead monsters in a dungeon, bosses included. Everyone has to leave the dungeon first. Rare monsters still have to pass their spawn roll, and living monsters don't change.",
        links: [
          {
            href: "/mechanics/monster-spawns#renewal-sages",
            label: "Renewal Sages",
          },
        ],
        terms: "reset dungeon renew reroll rare",
      },
      {
        // Source: website/data/compendium.db portals — the portals to the fabled areas need level 40 or 50, and Grushk Bonecrusher guards the one to Fabled Troll King Grimlok.
        id: "fabled-bosses",
        image: "item/hidden_passage_key/icon",
        question: "How do I get to the fabled bosses?",
        answer:
          "Most of them are in a separate part of their dungeon, behind a portal that needs level 40 or 50. For Fabled Troll King Grimlok, get the Hidden Passage Key, kill Grushk Bonecrusher in The Lone-lands and take the portal beside him.",
        links: [
          {
            href: "/monsters?monsters.classification=fabled",
            label: "All Fabled Bosses",
          },
          { href: "/items/hidden_passage_key", label: "Hidden Passage Key" },
        ],
        terms:
          "fabled troll king grimlok catacombs trolls cave entrance access",
      },
    ],
  },
  {
    id: "mercenaries",
    title: "Mercenaries",
    scene: "zone/twilight_forest/shot",
    sceneY: 54,
    entries: [
      {
        id: "best-mercenaries",
        image: "pet/cleric_mercenary/icon",
        question: "Which mercenaries should I bring?",
        answer:
          "In the endgame, most players use a Warrior, Cleric, Druid, Wizard and Bard. You are one of the five, and your mercenaries are the other four. While you level up, a Warrior and a Cleric are enough, and the rest is up to you.",
        links: [
          {
            href: "/guides/choosing-mercenaries",
            label: "Choosing Mercenaries",
          },
        ],
        terms: "best merc party team comp composition setup solo which",
      },
      {
        // Source: server-scripts/UIMercenaries.cs:Update — the level sets how many mercenaries can be active, and the roster holds ten.
        id: "mercenary-count",
        image: "pet/warrior_mercenary/icon",
        question: "How many mercenaries can I have?",
        answer:
          "One from level 10, two from level 20, three from level 30 and four from level 40. You can hire up to 10 and choose which ones to bring. A party holds 5 members in total, mercenaries included.",
        links: [{ href: "/mercenaries#roster", label: "Hiring Mercenaries" }],
        terms: "merc mercs fourth 4th second party size limit",
      },
      {
        // Source: server-scripts/Player.cs:UserCode_CmdSetHoldPositionPets__Boolean; Pet.cs:ComeHereNow — hold, follow and come-here orders.
        id: "mercenary-orders",
        image: "skill/challenge/icon",
        question: "Can I tell mercenaries where to stand?",
        answer:
          "Yes. Come Here moves one to you, Hold Position keeps them where they are, and Follow brings them back. In defensive stance they stop attacking but still heal and buff. They dodge area attacks on their own when they can get out in time.",
        links: [{ href: "/mercenaries#commands", label: "Mercenary Orders" }],
        terms: "merc control hold position stay stance aoe",
      },
      {
        // Source: server-scripts/MercenaryEquipment.cs:AdjustSetThreshold; Player.cs:UpdateMercStatsByLevel — three set pieces give the attribute bonus, and the owner's veteran points raise mercenary stats.
        id: "mercenary-bonuses",
        image: "item/dreadguard_breastplate/icon",
        question: "Do set bonuses and veteran levels work for mercenaries?",
        answer:
          "Partly. Three pieces of a set give a mercenary the attribute bonus, but five pieces don't give the skill bonus. Each of your Veteran Levels adds 1 Attack Power, 1 Spell Power and 0.25% of base Hit Points, and also 0.25% of base Mana if the mercenary uses Mana.",
        links: [
          { href: "/mercenaries#equipment", label: "Equipping a Mercenary" },
          { href: "/mechanics/mercenary-stats", label: "Mercenary Stats" },
        ],
        terms: "merc gear armor set vet points stats",
      },
      {
        // Source: server-scripts/Pet.cs:TryUseUtilityPotion,UpdateServer — mercenaries use supplies from their own slots while the owner is in combat.
        id: "mercenary-potions",
        image: "item/supreme_potion_of_healing/icon",
        question: "Do mercenaries use potions and food?",
        answer:
          "Yes, during combat, if you put them into the mercenary's own supply slots and turn on Auto-Consume. They don't use anything from your bags. Don't give them drinks or festive food, because they use those up within minutes.",
        links: [{ href: "/mercenaries#auto-consume", label: "Auto-Consume" }],
        terms: "merc mana potion heal food feed drink beer festive",
      },
      {
        // Source: server-scripts/UIMercenaries.cs:OnRecallClicked,OnDeleteClicked — dismissal keeps a mercenary and its gear in the roster, and deletion requires empty equipment.
        id: "mercenary-dismiss",
        image: "pet/ranger_mercenary/icon",
        question: "Do I lose a mercenary when I dismiss it?",
        answer:
          "No. It goes back to your roster and keeps its gear, and you can summon it again. Only deleting removes it for good. Take off its gear and take back its supplies before you do that.",
        links: [
          { href: "/mercenaries#how-it-works", label: "How Mercenaries Work" },
        ],
        terms: "merc swap change delete keep gear roster",
      },
      {
        // Source: server-scripts/TargetHealSkill.cs:Apply; Player.cs:ResurrectMercenaryNearOwner — skills and scrolls need the corpse, a recruiter does not.
        id: "mercenary-resurrect",
        image: "item/scroll_of_resurrection/icon",
        question: "How do I resurrect a mercenary?",
        answer:
          "Use Resurrection, Rekindle or a Scroll of Resurrection within 5 minutes, while the corpse is there. After that, a recruiter can do it for gold at any time. If you die and respawn, your dead mercenaries come back too, if you can pay for all of them.",
        links: [
          {
            href: "/mercenaries#resurrection",
            label: "Resurrecting a Mercenary",
          },
          { href: "/mercenaries#recruiters", label: "Recruiters" },
        ],
        terms: "merc dead revive died tavern",
      },
    ],
  },
  {
    id: "combat",
    title: "Combat",
    scene: "zone/molten_sanctuary/shot",
    sceneY: 56,
    entries: [
      {
        // Source: server-scripts/Combat.cs:DealDamageAt,GetProbResistMagic,blockChance — armor and resists reduce 0.05% damage per point up to 90%, and block or resist rolls avoid the hit.
        id: "armor-and-resists",
        image: "skill/divine_shield/icon",
        question: "How do armor and resistances work?",
        answer:
          "Each point of Armor Class cuts physical damage by 0.05%, up to 90%. Magic, Fire, Cold, Poison and Disease Resist do the same for their own damage type, so Magic Resist doesn't help against fire. Resists also give a chance to avoid the hit completely. For physical hits, that is Block Chance.",
        links: [
          {
            href: "/mechanics/combat#resistance",
            label: "Defense by Damage Type",
          },
          { href: "/mechanics/combat#mitigation", label: "Damage Reduction" },
        ],
        terms: "ac mr fr cr pr dr armor class magic resist mitigation",
      },
      {
        // Source: server-scripts/Combat.cs:accuracy,GetProbResistMeleeDamage,GetProbResistMagic — Accuracy subtracts from the target's chance to block or resist and is capped at 100%.
        id: "accuracy",
        image: "skill/archer_shot/icon",
        question: "What does Accuracy do?",
        answer:
          "It lowers the target's chance to block or resist your hits, spells and debuffs. 10% Accuracy turns a 30% chance to block into 20%. It doesn't add damage, so it does nothing more once that chance is 0%.",
        links: [
          {
            href: "/mechanics/combat#avoidance",
            label: "Block, Miss and Resist",
          },
        ],
        terms: "hit chance miss cap resisted dispel",
      },
      {
        // Source: server-scripts/Combat.cs:blockChance — Armor Class and bonuses add up to a Block Chance of at most 80%.
        id: "block",
        image: "item/turnpike_pavise/icon",
        question: "How does blocking work, and do I need a shield?",
        answer:
          "Block Chance is the chance to avoid a physical hit completely. You don't need a shield. Every 100 Armor Class add 1%, Constitution adds a little, and a shield helps mostly through its Armor Class. Block Chance stops at 80%.",
        links: [
          {
            href: "/mechanics/combat#avoidance",
            label: "Block, Miss and Resist",
          },
        ],
        terms: "block chance shield parry cap",
      },
      {
        // Source: server-scripts/Combat.cs:haste; Player.cs:GetSkillRefractoryPeriod — Haste counts up to 80% and shortens the wait between weapon attacks.
        id: "haste",
        image: "skill/swiftness/icon",
        question: "How does haste work, and is there a cap?",
        answer:
          "Haste shortens the wait between your weapon auto attacks and counts up to 80%. It doesn't affect spells or the cooldowns of your other skills. Spells have their own Spell Casting Haste, which counts up to 50%.",
        links: [
          { href: "/mechanics/combat#haste", label: "Haste" },
          { href: "/mechanics/combat#attack-speed", label: "Attack Speed" },
        ],
        terms: "attack speed weapon delay cast speed cap",
      },
      {
        // Source: server-scripts/Skills.cs:AddOrRefreshBuff — effects of one category replace each other and others stack.
        // Source: server-scripts/Skills.cs:TryAddOrRefreshBuff; server-scripts/BardSongSkill.cs:TryApplyAuraBuff; server-scripts/PaladinAuraSkill.cs:Offer — a weaker Ward, Bard song or Paladin aura of the same kind is refused.
        id: "buff-stacking",
        image: "skill/shield_of_faith/icon",
        question: "Which buffs stack?",
        answer:
          "Buffs from different groups stack. Buffs from the same group replace each other, even when the new one is weaker, such as Divine Shield and Shield of Faith. The same goes for debuffs. Wards, Bard songs and Paladin auras are different: the stronger one stays.",
        links: [
          {
            href: "/mechanics/combat#duration-and-stacking",
            label: "Duration and Stacking",
          },
        ],
        terms: "stacking aura slow regen food potion overwrite replace debuff",
      },
    ],
  },
  {
    id: "items",
    title: "Items and Crafting",
    scene: "zone/lost_archives/shot",
    sceneY: 52,
    entries: [
      {
        id: "item-uses",
        image: "item/topaz/icon",
        question: "Is this item useful, or can I sell it?",
        answer:
          "Search for the item here. Its page lists every recipe and quest that needs it. If it lists none, you can sell it.",
        links: [{ href: "/items", label: "All Items" }],
        terms: "junk vendor trash gems meat runes worth keeping",
      },
      {
        id: "find-item",
        image: "item/treasure_map/icon",
        question: "Where do I find an item?",
        answer:
          "Search for the item here. Its page lists the monsters that drop it with their chances, and the merchants, quests, chests and gathering spots that give it.",
        links: [
          { href: "/items", label: "All Items" },
          { href: "/map", label: "Map" },
        ],
        terms: "where to get material drop farm location source",
      },
      {
        // Source: server-scripts/Player.cs:UserCode_CmdCraftItem__NetworkIdentity__Int32 — a mold is a material like any other, and crafting always gives the result.
        id: "molds",
        image: "item/blazebound_mold/icon",
        question: "How do molds work?",
        answer:
          "A mold is one of the materials for a piece of gear. Put it into a Craft Station together with the other materials. Crafting uses up the mold and always works. The mold's page shows what it makes and what else you need.",
        links: [
          {
            href: "/mechanics/crafting#crafting",
            label: "Crafting at a Station",
          },
          { href: "/recipes", label: "Recipes" },
        ],
        terms: "mold craft armor blazebound draconium combine",
      },
      {
        // Source: server-scripts/UICraftingStation.cs:Update; PlayerNpcTrading.cs:UserCode_CmdRemoveAugment__ItemSlot__Int32__Int32__Boolean — attaching happens at a station, one augment per piece, and a merchant removes it for gold.
        id: "augments",
        image: "item/amethyst_of_warding/icon",
        question: "How do augments work?",
        answer:
          "Put the augment and a piece of gear into a Craft Station. Each piece holds one augment. An Augmenter can take it out again for 5\u202F000 to 20\u202F000 gold, and you keep both.",
        links: [
          {
            href: "/mechanics/crafting#augments",
            label: "Attaching and Removing Augments",
          },
        ],
        terms: "augment stone gem socket remove apply",
      },
      {
        // Source: server-scripts/Monster.cs:OnDeath,TryGetBossFatecharm — a boss kill consumes one matching charm from the first 24 inventory slots of the player with the most threat, or else of a nearby party member. The charm raises the guaranteed equipment from one piece to two.
        id: "fatecharms",
        image: "item/catacombs_fatecharm/icon",
        question: "How do Fatecharms work?",
        answer:
          "A Fatecharm makes a boss drop at least two pieces of equipment instead of one. Each one works only for the bosses of its own dungeon. Keep it in your main inventory, not in a backpack or the bank, and the next of those bosses you kill uses it up. Five fragments make one Fatecharm.",
        links: [
          { href: "/items?items.search=Fatecharm", label: "All Fatecharms" },
        ],
        terms: "fate charm luck fragment boss extra drop bank",
      },
    ],
  },
  {
    id: "character",
    title: "Your Character",
    scene: "zone/crescent_coast/shot",
    sceneY: 40,
    entries: [
      {
        id: "next-dungeon",
        image: "monster/king_thrym/portrait",
        question: "I finished this dungeon. Where do I go next?",
        answer:
          "Until about level 40, follow the main quest. After level 50, most players go through Krom Razz, Sunken Temple, the world bosses, the Vault of the Vanished with Winterforge, Molten Sanctuary, the Temple of Valaark and Old Valorath, in that order. The guide has the usual veteran level and the keys for each.",
        links: [
          { href: "/guides/where-to-go-next", label: "Where to Go Next" },
        ],
        terms:
          "progression next boss gear up level 50 veteran vet endgame lost",
      },
      {
        // Source: server-scripts/Utils.cs:getPriceResetSkillsAttributes; Player.cs:UserCode_CmdResetAttributes — class skills and attributes share a price by level, and veteran skills need gold and a Token of Redemption.
        id: "reset",
        image: "item/token_of_redemption/icon",
        question: "How do I reset my skills, attributes or veteran skills?",
        answer:
          "The Skill Master resets your class skills and the Attribute Master your attributes, each for 100 to 3\u202F000 gold depending on your level. The Veteran Master resets veteran skills for 10\u202F000 gold and a Token of Redemption.",
        links: [
          {
            href: "/mechanics/character#skills-and-specializations",
            label: "Skills, Veteran Points, and Specializations",
          },
        ],
        terms: "respec refund stat points veteran points talent",
      },
      {
        // Source: server-scripts/Player.cs:OnDeath,UpdateServer_DEAD,UserCode_CmdGetExpFromRemains; PlayerDead.cs:OnInteract — death costs a tenth of the current level's experience and one durability per worn item, and remains return half the experience.
        id: "death",
        image: "skill/resurrection_effects/icon",
        question: "What do I lose when I die?",
        answer:
          "You lose 10% of the XP your current level needs, and each equipped item loses 1 durability. You keep your gold and items. Go back to your remains within 15 minutes to regain half of the lost XP, or accept a Resurrection to regain 75%. A Hardcore character is deleted.",
        links: [{ href: "/mechanics/death", label: "Death and Resurrection" }],
        terms: "death penalty xp loss durability corpse",
      },
      {
        // Source: server-scripts/GameManager.cs:Awake — the save is game.dat in the data folder. The Steam client's file list for the game holds only this file.
        // Source: server-scripts/FogOfWarManager.cs:SaveFogOfWar — the explored map is a file of its own per character.
        id: "save-files",
        image: "item/the_tome_of_winterforge/icon",
        question: "Where are my characters saved?",
        answer:
          "On your computer, in ancientkingdoms_Data/game.dat inside the game's folder. Steam Cloud syncs that file, so your characters follow you to another PC. Your explored map and skillbar are not synced. Close the game normally so that Steam can upload the save.",
        links: [],
        terms:
          "where is my save game file location steam cloud backup progress lost pc game.dat",
      },
      {
        // Source: server-scripts/NetworkManagerMMO.cs:OnServerCharacterSelect; Player.cs:UserCode_TargetRpcSavePlayer — the player's own save sends the character to a world and receives it back.
        // Source: server-scripts/UIHousing.cs:Start — a house bought online belongs to that server.
        id: "other-worlds",
        image: "item/travelers_pack/icon",
        question: "Can I take my character to a friend's world or a server?",
        answer:
          "Yes. Your character is saved on your computer, so you can join any world with it and keep your levels, items and gold when you go back. Only a house you buy online stays on that server.",
        links: [
          {
            href: "/mechanics/world#game-modes",
            label: "Game Modes and Hardcore",
          },
          {
            href: "/mechanics/inventory#house-chests",
            label: "House Chests and Shared Storage",
          },
        ],
        terms: "multiplayer coop co-op single player transfer progress server",
      },
      {
        // Source: server-scripts/UITarget.cs:Update; PlayerTrading.cs:CanStartTradeWith — the target frame shows the trade button for a player out of combat and enables it within 2 yd.
        // Source: server-scripts/PlayerTrading.cs:OnDragAndDrop_InventorySlot_TradingSlot — only tradable items can be offered.
        id: "trade-players",
        image: "item/gold/icon",
        question: "How do I trade with another player?",
        answer:
          "Select the other player, stand within 2 yd and click the trade button beside their target frame. The button shows only while they are out of combat. You can't trade No-Trade items.",
        links: [
          {
            href: "/mechanics/inventory",
            label: "Inventory and Storage",
          },
        ],
        terms: "trade give send item gold friend player exchange",
      },
    ],
  },
];
