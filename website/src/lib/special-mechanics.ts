import { formatNumber } from "#lib/utils/format.ts";

export interface SpecialMechanicLink {
  href: string;
  label: string;
}

export type SpecialMechanicText = Array<string | SpecialMechanicLink>;

export interface SpecialMechanic {
  title: string;
  summary: SpecialMechanicText;
  details: SpecialMechanicText[];
}

const DRAGONBAIT_STEW_LINK: SpecialMechanicLink = {
  href: "/items/dragonbait_stew",
  label: "Dragonbait Stew",
};

const VALAARK_LINK: SpecialMechanicLink = {
  href: "/monsters/valaark",
  label: "Valaark",
};

// Sources: server-scripts/GameManager.cs:TryUseValaarkDragonbaitStew,
// server-scripts/Player.cs:UserCode_CmdRemoveInvencibleValaark__Int32,
// server-scripts/Monster.cs:ApplyValaarkVulnerability,RestoreValaarkInvincibility;
// server-scripts/AreaDamageSkill.cs:Apply.
const VALAARK_INVULNERABILITY: SpecialMechanic = {
  title: "Invulnerability",
  summary: [
    "Valaark is invulnerable until ",
    DRAGONBAIT_STEW_LINK,
    " is used within 4 yd of him.",
  ],
  details: [
    [
      "Use ",
      DRAGONBAIT_STEW_LINK,
      " while targeting Valaark from within 4 yd.",
    ],
    [
      "One stew makes Valaark vulnerable for a random duration from 1m to 4m 59s.",
    ],
    [
      `While Valaark is vulnerable, two of his five resistances, chosen at random, drop to 200. The other three stay at ${formatNumber(2000)}.`,
    ],
    [
      "A stew used while Valaark is already vulnerable is not consumed and does not extend the timer.",
    ],
    [
      "Invulnerability returns when the timer ends or when Valaark returns to his spawn point after losing his targets.",
    ],
    [
      "While vulnerable, Valaark's area damage is halved, rounded to the nearest integer. Exact halves round to the even number.",
    ],
  ],
};

// Source: server-scripts/LordVaelricVintage.cs:LateUpdate — the encounter timer summons a pair and counts surviving goblets when Vaelric drinks.
const LAST_VINTAGE: SpecialMechanic = {
  title: "The Last Vintage",
  summary: [
    "During combat, Lord Vaelric tries to summon two ",
    { href: "/monsters/spectral_goblet", label: "Spectral Goblets" },
    " every 40 seconds.",
  ],
  details: [
    ["Destroy both goblets within 15 seconds to prevent the heal."],
    [
      "Each surviving goblet restores 5% of Vaelric's maximum Health, up to 10% if both survive.",
    ],
  ],
};

const SPECTRAL_GOBLET_SPAWN: SpecialMechanic = {
  title: "The Last Vintage",
  summary: [
    { href: "/monsters/lord_vaelric", label: "Lord Vaelric" },
    " summons Spectral Goblets in pairs.",
  ],
  details: LAST_VINTAGE.details,
};

const DRAGONBAIT_STEW_USE: SpecialMechanic = {
  title: "Valaark Vulnerability",
  summary: [
    "Target ",
    VALAARK_LINK,
    " and use the stew within 4 yd to make him vulnerable for a random duration from 1m to 4m 59s.",
  ],
  details: [],
};

const TRIAL_OF_THE_ANCIENTS_LINK: SpecialMechanicLink = {
  href: "/zones/trial_of_the_ancients",
  label: "Trial of the Ancients",
};

// Source: server-scripts/TrialAncientsEvent.cs:MainCoroutineEvent — once the final wave is defeated, the projectionErasis prefab spawns inside the trial. The scene sets it to the prefab Astral Projection, not Astral Projection Erasis.
const TRIAL_PROJECTION_SPAWN: SpecialMechanic = {
  title: "Spawn",
  summary: [
    "Appears in ",
    TRIAL_OF_THE_ANCIENTS_LINK,
    " once the trial's final wave is defeated.",
  ],
  details: [],
};

// Source: server-scripts/UIRebirth.cs:Refresh — the window offers every race except the current one, whatever the class.
// Source: server-scripts/Player.cs:UserCode_CmdRebirth__Int32__Int32__String; server-scripts/RaceRebirthRules.cs:TryPrepare — the race changes, the racial attribute bonus is swapped, and the level and assigned attribute points stay.
const CHRYSALIS_REBIRTH: SpecialMechanic = {
  title: "Rebirth",
  summary: [
    "You can pick any race, even one your class can't start as, such as a Dwarf Druid. You keep your level and the attribute points you assigned.",
  ],
  details: [],
};

const MONSTER_SPECIAL_MECHANICS: Record<string, SpecialMechanic[]> = {
  lord_vaelric: [LAST_VINTAGE],
  spectral_goblet: [SPECTRAL_GOBLET_SPAWN],
  valaark: [VALAARK_INVULNERABILITY],
};

const ITEM_SPECIAL_MECHANICS: Record<string, SpecialMechanic[]> = {
  dragonbait_stew: [DRAGONBAIT_STEW_USE],
  chrysalis_of_rebirth: [CHRYSALIS_REBIRTH],
};

const NPC_SPECIAL_MECHANICS: Record<string, SpecialMechanic[]> = {
  astral_projection: [TRIAL_PROJECTION_SPAWN],
};

export function getMonsterSpecialMechanics(id: string): SpecialMechanic[] {
  return MONSTER_SPECIAL_MECHANICS[id] ?? [];
}

export function getItemSpecialMechanics(id: string): SpecialMechanic[] {
  return ITEM_SPECIAL_MECHANICS[id] ?? [];
}

export function getNpcSpecialMechanics(id: string): SpecialMechanic[] {
  return NPC_SPECIAL_MECHANICS[id] ?? [];
}
