/**
 * What players advise against single bosses, with the posts it comes from. Every tip was checked
 * against the game data and the decompiled server code. Leave out advice that only one player
 * gave and the game data doesn't support, and tricks that the developers want to remove.
 */
export interface TipSource {
  readonly place: "Discord" | "Steam";
  readonly date: string;
  readonly url: string;
}

export interface BossTip {
  /** The ability that the tip answers. Null for advice about the pull or the preparation. */
  readonly skillId: string | null;
  /** Links are written as [name](/path). */
  readonly text: string;
  readonly sources: readonly TipSource[];
}

/** The day up to which the posts were read. Boss pages show it, so change it only after reading them. */
export const TIPS_READ_UNTIL = "2026-12-31";

const HELP = "1328122588005662801";
const TAVERN = "901387548516044801";
const WARRIOR = "1326606973256335493";
const FEEDBACK = "1295091566356205609";

const discord = (
  date: string,
  channel: string,
  message: string,
): TipSource => ({
  place: "Discord",
  date,
  url: `https://discord.com/channels/901387547110944808/${channel}/${message}`,
});

const THALASSOR_ON_STEAM: TipSource = {
  place: "Steam",
  date: "2026-08-25",
  url: "https://steamcommunity.com/app/2241380/discussions/1/583932134340959343/",
};

const HRIMSORR_ON_STEAM: TipSource = {
  place: "Steam",
  date: "2026-12-04",
  url: "https://steamcommunity.com/app/2241380/discussions/1/570430417668234465/",
};

export const BOSS_TIPS: Readonly<Record<string, readonly BossTip[]>> = {
  morwyn_bloodmoon: [
    {
      skillId: "essence_leech",
      text: "Pull her to the statue at the top of the room and keep it between her and your healers, so the drain can't reach them.",
      sources: [
        discord("2026-05-31", HELP, "1510601826850967733"),
        discord("2026-06-22", TAVERN, "1518666916082745447"),
      ],
    },
    {
      skillId: "essence_leech",
      text: "If it hits your party, use [Battlefield Restoration](/skills/battlefield_restoration) as soon as it ends. A [Moonstone](/items/moonstone) removes it from yourself.",
      sources: [
        discord("2026-06-22", TAVERN, "1518665508369727488"),
        discord("2026-06-30", TAVERN, "1521330844499972217"),
        discord("2026-07-16", TAVERN, "1527320104621182976"),
      ],
    },
    {
      skillId: "crimson_pact",
      text: "Order your mercenaries to kill the Bloodfiends one at a time. A Druid can [root](/skills/root) them instead.",
      sources: [
        discord("2026-06-22", TAVERN, "1518665508369727488"),
        discord("2026-06-22", TAVERN, "1518636317271916744"),
      ],
    },
  ],
  hrimsorr_the_glacial_seer: [
    {
      skillId: null,
      text: "Clear his platform first. When you pull him, kill the two Snow Giant Mages beside him before you turn to him.",
      sources: [
        discord("2026-06-16", TAVERN, "1516517500685254797"),
        discord("2026-06-17", TAVERN, "1516618314082816161"),
        discord("2026-11-10", TAVERN, "1569544771100348552"),
      ],
    },
    {
      skillId: "ice_shards",
      text: "Keep everyone but the tank out of his front or behind an obstacle. A single mercenary beside the tank can take most of the shards and die.",
      sources: [
        discord("2026-08-10", TAVERN, "1536218024497913887"),
        discord("2026-11-10", TAVERN, "1569543121703014442"),
      ],
    },
    {
      skillId: "glacial_requiem",
      text: "The Frost Liches he summons fear your tank. [Call of the Heroes](/skills/call_of_the_heroes) ends the fear on a mercenary. If you tank yourself, [Runeshield](/skills/runeshield) or [Vyrithar's Veil](/items/vyrithars_veil) blocks it, and so does a Warrior's [Fearless Stance](/skills/fearless_stance).",
      sources: [
        discord("2026-12-21", WARRIOR, "1584376968844025929"),
        discord("2026-03-16", TAVERN, "1482910417658581003"),
        discord("2026-04-20", HELP, "1495747037038248073"),
        discord("2026-05-12", HELP, "1503772162446852237"),
      ],
    },
    {
      skillId: "glacial_blight",
      text: "Bring a Druid mercenary as well as a Cleric. It cleanses this debuff, and a single healer often can't keep up with the damage.",
      sources: [HRIMSORR_ON_STEAM],
    },
  ],
  thalassor: [
    {
      skillId: "manas_drowning",
      text: "Step behind one of the room's pillars when he casts it, so it can't reach you. [Call of the Heroes](/skills/call_of_the_heroes) brings your mercenaries along.",
      sources: [
        discord("2026-05-02", TAVERN, "1500008765208920134"),
        discord("2026-10-22", TAVERN, "1562626439013081189"),
      ],
    },
    {
      skillId: "manas_drowning",
      text: "A Wizard mercenary can cleanse it. So can a [Nullifying Emblem](/items/nullifying_emblem), one ally at a time.",
      sources: [
        discord("2026-01-09", HELP, "1459302186772074517"),
        discord("2026-10-21", TAVERN, "1562574933085782057"),
      ],
    },
    {
      skillId: "manas_drowning",
      text: "Save [Battlefield Restoration](/skills/battlefield_restoration) and [Meditation](/skills/meditation) until the drain is gone. Mana you restore earlier drains away again.",
      sources: [
        discord("2026-01-10", HELP, "1459390379525668929"),
        THALASSOR_ON_STEAM,
      ],
    },
  ],
  urzak_the_untamed: [
    {
      skillId: "primal_fury",
      text: "Walk the tank away from him and keep moving while it lasts. He can't hit while he is chasing.",
      sources: [
        discord("2026-02-04", TAVERN, "1468733681991421963"),
        discord("2026-04-30", TAVERN, "1499437329775857804"),
        discord("2026-06-03", HELP, "1511568936658014218"),
      ],
    },
    {
      skillId: "primal_fury",
      text: "A [Scroll of Dispel Magic](/items/scroll_of_dispel_magic) or a Wizard's [Dispel Magic](/skills/dispel_magic) can remove it. Either can fail, so keep another defense ready.",
      sources: [
        discord("2026-01-24", TAVERN, "1464419950147141796"),
        discord("2026-05-07", HELP, "1502071239634849884"),
      ],
    },
    {
      skillId: "primal_fury",
      text: "It is deadliest below 10% Health, where Rampage makes him hit even harder. If you tank yourself, save [Runeshield](/skills/runeshield) or [Vyrithar's Veil](/items/vyrithars_veil) for that moment.",
      sources: [
        discord("2026-02-04", HELP, "1468710645754232912"),
        discord("2026-05-20", HELP, "1506562021712466011"),
      ],
    },
  ],
  pyroth: [
    {
      skillId: "fire_surge",
      text: "Kill each Fire Spirit as soon as it appears. He summons another every 30 seconds.",
      sources: [
        discord("2026-05-28", TAVERN, "1509389506401276047"),
        discord("2026-06-15", TAVERN, "1515869529102880799"),
      ],
    },
    {
      skillId: "smoldering_wrath",
      text: "Bring a Druid mercenary to cleanse your tank, or use a [Purifying Emblem](/items/purifying_emblem) on it. A Cleric or Wizard can't remove this debuff.",
      sources: [
        discord("2026-11-30", WARRIOR, "1576828042100346921"),
        discord("2026-05-28", TAVERN, "1509389506401276047"),
        discord("2026-07-04", TAVERN, "1523072049650733240"),
      ],
    },
    {
      skillId: "molten_tempest",
      text: "Keep everyone but the tank more than 6 yd away. It can kill a Rogue with little Health in one hit.",
      sources: [
        discord("2026-05-30", TAVERN, "1510144737947156561"),
        discord("2026-05-30", TAVERN, "1510145104210563184"),
      ],
    },
  ],
  avatar_of_water: [
    {
      skillId: null,
      text: "If you used the [Waterstone](/items/waterstone_of_the_ancients), stay alive and within 54 yd of the altar. Otherwise he disappears and the stone is lost.",
      sources: [
        discord("2025-11-16", HELP, "1439696432595730594"),
        discord("2026-02-10", HELP, "1470705983469785193"),
      ],
    },
    {
      skillId: "water_whirlpool",
      text: "Fight beside a corner and step behind it when he casts this or Curse of the Depths. Mercenaries can still heal from there.",
      sources: [
        discord("2026-05-04", TAVERN, "1500879281465589902"),
        discord("2026-07-30", TAVERN, "1532257624815308872"),
        discord("2026-10-23", TAVERN, "1563258639651971216"),
      ],
    },
    {
      skillId: "curse_of_the_depths",
      text: "Bring a Druid to cleanse it. A Wizard can't, because it is a cold debuff.",
      sources: [
        discord("2026-05-28", TAVERN, "1509402244276158465"),
        discord("2026-06-05", TAVERN, "1512537046114373643"),
        discord("2026-10-23", TAVERN, "1563258665857974344"),
      ],
    },
  ],
  avatar_of_fire: [
    {
      skillId: null,
      text: "Kill both Fire Templars before you pull him. Their aura heals him for 2.5% of his Health every second.",
      sources: [
        discord("2026-03-12", TAVERN, "1481645683269439489"),
        discord("2026-05-16", TAVERN, "1505244998499831809"),
        discord("2026-06-05", TAVERN, "1512551401752887569"),
      ],
    },
    {
      skillId: "eternal_embers",
      text: "Have a Druid cleanse your tank at once. If that doesn't remove all of it, add a [Purifying Emblem](/items/purifying_emblem).",
      sources: [
        discord("2026-06-06", TAVERN, "1512675350524727347"),
        discord("2026-09-06", TAVERN, "1546006058219343973"),
      ],
    },
    {
      skillId: "searing_mindflame",
      text: "Step behind a pillar or more than 10 yd away when he casts it. Save [Battlefield Restoration](/skills/battlefield_restoration) for mercenaries it drains.",
      sources: [
        discord("2026-09-08", HELP, "1546733614560055337"),
        discord("2026-09-08", HELP, "1546733939371151420"),
        discord("2026-09-08", HELP, "1546734843381940264"),
      ],
    },
  ],
  avatar_of_war: [
    {
      skillId: null,
      text: "Every attempt uses up a [Glowing Spine of War](/items/glowing_spine_of_war). Finish Molten Sanctuary first and come back with its gear.",
      sources: [
        discord("2026-07-19", TAVERN, "1528480253578707024"),
        discord("2026-10-24", TAVERN, "1563611761733542069"),
        discord("2026-10-26", HELP, "1564328333414760499"),
      ],
    },
    {
      skillId: null,
      text: "Bring two Wizards, yourself included if you are one. His Armor Class removes about 62% of physical damage, but his resistances at most 25% of spell damage.",
      sources: [
        discord("2026-05-15", TAVERN, "1504906784920568000"),
        discord("2026-06-11", HELP, "1514421061620465794"),
        discord("2026-08-10", TAVERN, "1536219710314651738"),
      ],
    },
    {
      skillId: "wars_shatter",
      text: "If you tank yourself, use [Runeshield](/skills/runeshield) or [Vyrithar's Veil](/items/vyrithars_veil) during the cast. Nothing cleanses the lost Armor Class.",
      sources: [
        discord("2026-02-28", TAVERN, "1477420045826130124"),
        discord("2026-06-11", HELP, "1514420703355601017"),
      ],
    },
  ],
  scaleblight: [
    {
      skillId: "blightstorm",
      text: "Fight by the stairs and keep a wall between him and your healers. It stops Blightstorm, Withering Scourge and his fear, and mercenaries can heal past it.",
      sources: [
        discord("2026-02-11", TAVERN, "1471287420338307083"),
        discord("2026-05-30", TAVERN, "1510124239934586880"),
      ],
    },
    {
      skillId: "blightstorm",
      text: "Bring two Clerics if you can, because one cleanse often leaves part of it. A Druid can't cleanse this disease debuff.",
      sources: [
        discord("2026-01-31", TAVERN, "1467183166392369265"),
        discord("2026-05-30", TAVERN, "1510124773097865317"),
        discord("2026-09-27", HELP, "1553858876372418731"),
      ],
    },
  ],
  spirit_of_the_forest: [
    {
      skillId: "ethereal_circle_of_decay",
      text: "Fight next to a tree and step behind it when he casts, or back off beyond 10 yd. Place your mercenaries the same way.",
      sources: [
        discord("2026-05-07", HELP, "1502050481055207454"),
        discord("2026-05-21", TAVERN, "1506961136631808050"),
        discord("2026-07-11", TAVERN, "1525602307943825408"),
      ],
    },
    {
      skillId: "ethereal_circle_of_decay",
      text: "Bring two Clerics, or one Cleric and some [Radiant Emblems](/items/radiant_emblem). One cleanse often leaves part of the debuff.",
      sources: [
        discord("2026-01-24", TAVERN, "1464471456502255730"),
        discord("2026-05-21", TAVERN, "1506961094890225844"),
        discord("2026-07-11", TAVERN, "1525583297399226439"),
      ],
    },
    {
      skillId: "ethereal_circle_of_decay",
      text: "Craft disease resistance jewelry, such as the [Red Beryl Pendant](/items/red_beryl_pendant), [Ring](/items/red_beryl_ring) and [Earring](/items/red_beryl_earring).",
      sources: [
        discord("2026-05-21", TAVERN, "1506964236033593497"),
        discord("2026-07-11", TAVERN, "1525583297399226439"),
      ],
    },
  ],
  king_thrym: [
    {
      skillId: null,
      text: "Pull the Snow Giant Mages away from him first. Order your mercenaries to hold position in an upper corner, then attack the nearest mage and lead it there. Thrym turns back unless your mercenaries target him.",
      sources: [
        discord("2026-06-11", TAVERN, "1514637153727021218"),
        discord("2026-06-26", TAVERN, "1520098782451339307"),
        discord("2026-08-08", TAVERN, "1535736834586447965"),
      ],
    },
    {
      skillId: "frostcleave_surge",
      text: "It reaches 6 yd. Ranged classes can stay just outside that, and melee fighters can walk out when the cast starts.",
      sources: [
        discord("2026-06-05", TAVERN, "1512281839706832896"),
        discord("2026-06-12", TAVERN, "1514820339144593610"),
        discord("2026-06-12", TAVERN, "1515089723721388132"),
      ],
    },
    {
      skillId: "ice_lance",
      text: "It can hit anyone within 12 yd right after Frostcleave Surge. Heal up between the two, and add Cold Resist if the pair kills you.",
      sources: [
        discord("2026-02-15", TAVERN, "1472620438692827378"),
        discord("2026-06-12", TAVERN, "1514819629854359612"),
        discord("2026-06-12", TAVERN, "1515107248714682580"),
      ],
    },
    {
      skillId: "frostcrowns_wrath",
      text: "Save a stun for this buff. Use it when your tank gets low, so your healers can catch up.",
      sources: [
        discord("2026-06-16", TAVERN, "1516529004830523556"),
        discord("2026-06-16", TAVERN, "1516526586113953824"),
      ],
    },
  ],
  valaark: [
    {
      skillId: null,
      text: "Go with other players and at least two healers. A Cleric and a Druid have beaten him as a pair, and another group brought three healers.",
      sources: [
        discord("2026-06-20", TAVERN, "1517862130832113694"),
        discord("2026-09-29", TAVERN, "1554586249443025017"),
        discord("2026-10-01", TAVERN, "1555135914991419485"),
      ],
    },
    {
      skillId: null,
      text: "Plan to switch damage types. Each [Dragonbait Stew](/items/dragonbait_stew) lowers two random resistances to 200, so attack with the types that match them.",
      sources: [
        discord("2026-07-19", TAVERN, "1528423173715132566"),
        discord("2026-07-19", TAVERN, "1528423410311495840"),
      ],
    },
    {
      skillId: null,
      text: "In a long fight, the Drakelings you cleared come back 24 minutes 30 seconds after they die. Keep someone free to deal with them, because they can cost you your tank.",
      sources: [
        discord("2026-09-11", TAVERN, "1547984943064424521"),
        discord("2026-09-29", TAVERN, "1554593566507008103"),
      ],
    },
    {
      skillId: "prismatic_annihilation",
      text: "Raise everyone's Magic Resist and Health, not only the tank's, because it reaches 24 yd. A [Corrupted Charm](/items/corrupted_charm) helps everyone but the tank, who needs the Armor Class it costs.",
      sources: [
        discord("2026-06-12", TAVERN, "1514938629406064763"),
        discord("2026-06-12", TAVERN, "1514938654055731430"),
        discord("2026-06-12", TAVERN, "1515052214803103795"),
      ],
    },
    {
      skillId: "chains_of_valaark",
      text: "Bring a Wizard to cleanse it from your tank. If part of it stays, a critical hit from Sundering Maw can kill even a well-geared Warrior.",
      sources: [
        discord("2026-11-28", FEEDBACK, "1576278628109656227"),
        discord("2026-11-28", TAVERN, "1576313109310869727"),
      ],
    },
  ],
};
