import { songMultiplier } from "#lib/skills/song.ts";
import type {
  BuffBonusAttrSource,
  Caster,
  DamageContext,
  DamageTerm,
  DebuffBonusAttrKind,
  HealBonusKind,
  LinearValue,
  SkillDetailView,
  SkillMechanicsSpec,
} from "#lib/types/skills.ts";
import {
  NOTED_FIELDS,
  type AreaHealCaster,
  type NotedField,
  type Skill,
  type SummaryNotes,
} from "#lib/utils/formatSkillEffect.ts";
import {
  formatNumber as number,
  formatPercent as percent,
} from "#lib/utils/format.ts";
import { melodyBonus } from "#lib/calculation/bard.ts";
import {
  RANGER_ATTRIBUTE_MULTIPLIER,
  RELIC_ATTRIBUTE_PER_LEVEL,
  SONG_POWER_PER_CHARISMA,
  WISDOM_HEAL_OVER_TIME_SHARE,
} from "#lib/calculation/attribute-rules.ts";
import {
  damageFormulaStats,
  monsterDamageStats,
  skillMechanicsSpec,
} from "#lib/utils/skillMechanics.ts";
import { linearAt } from "#lib/utils/linear-value.ts";
import { damageDeductions } from "./damage-calculations";
import {
  effectScalings,
  healWisdomShare,
  type EffectScaling,
} from "./effect-calculations";
import { isLinearValue } from "./skill-format";
import type { SkillCasters } from "./skillDetail";

/** Whose attribute a note refers to. */
type NoteOwner = "any" | "ranger" | "mercenary";

/** How one caster group's attribute changes a listed value: `${lead} per ${attribute}`. */
interface Note {
  owner: NoteOwner;
  lead: string;
  attribute: string;
}

/** How a caster's attribute enters a buff or debuff value. */
interface AttributeSource {
  attribute: string;
  /** Attribute points per point of the listed attribute, such as 3 for a Ranger's tripled Wisdom. */
  multiplier: number;
  song: boolean;
}

// Source: server-scripts/BuffSkill.cs:GetBuffPowerAttribute,GetDebuffPowerAttribute; TargetBuffSkill.cs:TryApplyBuff; AreaBuffSkill.cs:GetLeadershipAttributeBonus,TryApplyBuff — the attribute each caster contributes.
function attributeSource(
  source: BuffBonusAttrSource | DebuffBonusAttrKind,
): AttributeSource | null {
  switch (source) {
    case "player_wis":
    case "merc_wis":
      return { attribute: "WIS", multiplier: 1, song: false };
    case "player_ranger_wis":
      return {
        attribute: "WIS",
        multiplier: RANGER_ATTRIBUTE_MULTIPLIER,
        song: false,
      };
    case "player_int":
    case "merc_int":
    case "int":
      return {
        attribute: "INT",
        multiplier: 1,
        song: false,
      };
    case "player_ranger_int":
      return {
        attribute: "INT",
        multiplier: RANGER_ATTRIBUTE_MULTIPLIER,
        song: false,
      };
    case "player_cha":
    case "merc_cha":
    case "cha":
      return { attribute: "CHA", multiplier: 1, song: true };
    case "player_wis_con_avg":
      return {
        // The game adds both attributes before halving; "or" would misstate it.
        attribute: "WIS + CON",
        multiplier: 0.5,
        song: false,
      };
    case "player_wis_con_cha_half":
      return {
        attribute: "WIS + CON + CHA",
        multiplier: 0.5,
        song: false,
      };
    case "player_level":
      return {
        attribute: "level",
        multiplier: RELIC_ATTRIBUTE_PER_LEVEL,
        song: false,
      };
    case "str":
      return { attribute: "STR", multiplier: 1, song: false };
    case "dex":
      return { attribute: "DEX", multiplier: 1, song: false };
    case "none":
      return null;
  }
}

/** The lead of a note that multiplies a song's value by song power. */
function songPowerLead(skill: SkillDetailView, key = ""): string {
  return `${percent(SONG_POWER_PER_CHARISMA * songMultiplier(skill, key), { decimals: 2, preserveNonzero: true })} stronger`;
}

/** Additive attribute shares are rounded by the game before being added. */
function additiveLead(value: number, negative = false): string {
  const sign = negative ? "−" : "+";
  return Number.isInteger(value)
    ? `${sign}${number(value)}`
    : `${sign}${percent(value, { decimals: 2, preserveNonzero: true })} of`;
}
// Source: server-scripts/BuffSkill.cs:ScaleWithCharisma,ScaleFearResistChanceBonus,ScaleHealingPerSecondBonus,GetBuffPowerAttribute,GetDebuffPowerAttribute,GetDamageOverTimeAttributeBonus; Wisdom.cs:GetHealingPerSecondBuffBonus — song power multiplies a song's values by its share of the Charisma bonus, other buffs add a share of the attribute, and short heal-over-time buffs add a share of the heal.
/** How an attribute source changes one listed value, as a note lead, or null when it does not. */
function scalingLead(
  scaling: EffectScaling,
  source: AttributeSource,
  value: LinearValue,
  durationBase: number,
  songLead: string,
): string | null {
  const { mode, factor } = scaling;
  const { multiplier } = source;
  if (source.song) {
    if (mode === "dot" && factor > 0) return additiveLead(factor);
    return songLead;
  }
  switch (mode) {
    case "song":
      return songLead;
    case "flat":
      return additiveLead(factor * multiplier, value.base_value < 0);
    case "healing":
      return durationBase < 60
        ? `${percent(WISDOM_HEAL_OVER_TIME_SHARE * multiplier, { decimals: 2, preserveNonzero: true })} more`
        : additiveLead(factor * multiplier);
    case "ward":
      return additiveLead(factor * multiplier);
    case "dot":
      return factor > 0 ? additiveLead(factor * multiplier) : null;
  }
}

function contextOwner(
  casters: Caster[],
  source: BuffBonusAttrSource | DebuffBonusAttrKind | HealBonusKind,
): NoteOwner {
  if (casters.every((caster) => caster.kind === "mercenary")) {
    return "mercenary";
  }
  return source.startsWith("player_ranger") ? "ranger" : "any";
}

function renderNote(note: Note, owned = false): string {
  const attribute =
    note.owner === "mercenary" && owned
      ? `mercenary ${note.attribute}`
      : note.attribute;
  return note.lead.endsWith(" of")
    ? `${note.lead} ${attribute}`
    : `${note.lead} per ${attribute}`;
}
/** One note per value from each caster group's notes. */
function renderNotes(entries: Map<NotedField, Note[]>): SummaryNotes {
  const notes: SummaryNotes = {};
  for (const [field, fieldNotes] of entries) {
    const distinct = fieldNotes.filter(
      (note, index) =>
        fieldNotes.findIndex(
          (other) =>
            other.owner === note.owner &&
            other.lead === note.lead &&
            other.attribute === note.attribute,
        ) === index,
    );
    const owners = new Set(distinct.map((note) => note.owner));
    if (owners.size === 1) {
      if (distinct.length > 1) {
        throw new Error(
          `Field ${field}: one caster group scales it two ways, so its summary note cannot name one rule`,
        );
      }
      const [only] = distinct;
      notes[field] = renderNote(only, true);
      continue;
    }
    const base =
      distinct.find((note) => note.owner === "any") ??
      distinct.find((note) => note.owner === "mercenary")!;
    const rest = distinct
      .filter((note) => note !== base)
      .filter(
        (note) =>
          !(
            note.owner === "mercenary" &&
            note.lead === base.lead &&
            note.attribute === base.attribute
          ),
      )
      .map((note) => {
        const who = note.owner === "ranger" ? "Rangers" : "mercenaries";
        return note.attribute === base.attribute && !note.lead.endsWith(" of")
          ? `${who} ${note.lead}`
          : `${who} ${renderNote(note)}`;
      });
    notes[field] = [renderNote(base), ...rest].join(", ");
  }
  return notes;
}

function addNote(
  entries: Map<NotedField, Note[]>,
  field: NotedField,
  note: Note,
): void {
  entries.set(field, [...(entries.get(field) ?? []), note]);
}

/** The summary field an effect's note qualifies. */
function notedField(key: string): NotedField {
  const field = NOTED_FIELDS.find((noted) => noted === key);
  if (!field) {
    throw new Error(`The effect summary shows no attribute note on ${key}`);
  }
  return field;
}

/** Whether a damage context's casters are players, which a summary describes first. */
function playerContext(context: DamageContext): boolean {
  return context.casters.some(
    (caster) =>
      caster.kind === "player" ||
      caster.kind === "any_player" ||
      caster.kind === "weapon_effect",
  );
}

/** The damage contexts a summary describes: players first, then mercenaries, then everyone else. */
function summaryDamageContexts(spec: SkillMechanicsSpec): DamageContext[] {
  const players = spec.damageContexts.filter(playerContext);
  if (players.length > 0) return players;
  const mercenaries = spec.damageContexts.filter((context) =>
    context.casters.every((caster) => caster.kind === "mercenary"),
  );
  return mercenaries.length > 0 ? mercenaries : spec.damageContexts;
}

/** The terms the summary's casters add to or subtract from listed damage. */
function damageTerms(
  skill: SkillDetailView,
  contexts: DamageContext[],
): DamageTerm[] {
  const [first, ...rest] = contexts.map((context) => [
    ...damageFormulaStats(skill, context.formula),
    ...damageDeductions(skill, context.casters, context.formula),
  ]);
  if (!first) return [];
  if (rest.some((terms) => terms.join("+") !== first.join("+"))) {
    throw new Error(
      `Skill ${skill.id}: its casters compute its damage differently, so its effect summary cannot name one formula`,
    );
  }
  return first;
}

// Source: server-scripts/BardFinalCadenceSkill.cs:Apply; PlayerSkills.cs:GetFinalCadenceSongBonus — song power scales the listed damage and healing, then a player's Melody adds 15%, 25% or 30% for 4, 5 or 6+ active songs.
function cadenceNote(mercenary: boolean): string {
  const songPower = `${percent(SONG_POWER_PER_CHARISMA, { decimals: 2, preserveNonzero: true })} more per`;
  if (mercenary) return `${songPower} mercenary CHA`;
  const melody = [4, 5, 6].map((songs) =>
    percent(melodyBonus(songs), { decimals: 2, preserveNonzero: true }),
  );
  return `${songPower} CHA, then ${melody[0]}, ${melody[1]} or ${melody[2]} more with 4, 5 or 6+ songs`;
}

// Source: server-scripts/BuffSkill.cs:ScaleWithCharisma,ScaleHealingPerSecondBonus; Buff.cs:Buff; BardSongSkill.cs:Apply; BardCharmSongSkill.cs:GetCharmedDamageMultiplier — song power scales a song's values, but not speed, attributes or an additive Charisma damage over time.
/**
 * Move a song's notes onto its "Bard song" fragment when every value it shows
 * carries the same song power note.
 */
function hoistSongNote(
  skill: SkillDetailView,
  entries: Map<NotedField, Note[]>,
  notes: SummaryNotes,
): void {
  if (!skill.is_bard_song) return;
  const shown = effectValues(skill);
  const fields = shown.flatMap(([field]) =>
    NOTED_FIELDS.filter((noted) => noted === field),
  );
  const [first] = fields;
  if (first === undefined || fields.length !== shown.length) return;
  const songPower = fields.every(
    (field) =>
      notes[field] === notes[first] &&
      (entries.get(field) ?? []).length > 0 &&
      (entries.get(field) ?? []).every(
        (note) => note.lead === songPowerLead(skill),
      ),
  );
  if (!songPower) return;
  notes.is_bard_song = notes[first];
  for (const field of fields) delete notes[field];
}

/** The kind of entity the summary describes casting an area heal without the pet or mercenary flag. */
function areaHealCaster(
  skill: SkillDetailView,
  spec: SkillMechanicsSpec,
  casters: SkillCasters,
): AreaHealCaster | undefined {
  if (
    skill.skill_type !== "area_heal" ||
    skill.is_mercenary_skill ||
    skill.is_pet_skill
  ) {
    return undefined;
  }
  const kinds = new Set(
    spec.healContexts.flatMap((context) =>
      context.casters.map((caster) => caster.kind),
    ),
  );
  if (kinds.has("player") || kinds.has("any_player")) return "player";
  if (kinds.has("mercenary")) return "mercenary";
  if (!kinds.has("monster")) return undefined;
  // Source: server-scripts/AreaHealSkill.cs:Apply — an NPC's area heal reaches NPCs of its own class, which the summary does not name.
  if (casters.npcCount > 0) {
    throw new Error(
      `Skill ${skill.id}: an NPC casts this area heal, whose recipients the summary cannot name`,
    );
  }
  return "monster";
}

/** How the summary's casters' attributes change each listed value. */
function summaryNotes(
  skill: SkillDetailView,
  spec: SkillMechanicsSpec,
): SummaryNotes {
  const entries = new Map<NotedField, Note[]>();

  for (const context of spec.healContexts) {
    const share = healWisdomShare(skill, context.bonusKind);
    if (share === null) continue;
    addNote(entries, "heals_health", {
      owner: contextOwner(context.casters, context.bonusKind),
      lead: `${percent(share, { decimals: 2, preserveNonzero: true })} more`,
      attribute: "WIS",
    });
  }

  const scaledContexts = [
    ...spec.buffContexts.map((context) => ({
      casters: context.casters,
      source: context.bonusAttrSource,
      debuff: false,
    })),
    ...spec.debuffContexts.map((context) => ({
      casters: context.casters,
      source: context.bonusAttrKind,
      debuff: true,
    })),
  ];
  for (const { casters, source, debuff } of scaledContexts) {
    const attribute = attributeSource(source);
    if (!attribute) continue;
    for (const scaling of effectScalings(skill, debuff)) {
      const value = skill[scaling.effect.key];
      if (!value) continue;
      const lead = scalingLead(
        scaling,
        attribute,
        value,
        skill.duration_base,
        songPowerLead(skill, scaling.effect.key),
      );
      if (!lead) continue;
      addNote(entries, notedField(scaling.effect.key), {
        owner: contextOwner(casters, source),
        lead,
        attribute: attribute.attribute,
      });
    }
  }
  // Source: server-scripts/BardCharmSongSkill.cs:Apply,GetCharmedDamageMultiplier — only a player charms, and song power scales the charmed monster's share of its damage, up to 100%.
  if (
    skill.is_bard_charm &&
    skill.charmed_damage_percent &&
    skill.player_classes.length > 0
  ) {
    addNote(entries, "charmed_damage_percent", {
      owner: "any",
      lead: songPowerLead(skill),
      attribute: "CHA",
    });
  }

  const notes = renderNotes(entries);
  hoistSongNote(skill, entries, notes);
  const cadence = spec.damageContexts.find(
    (context) =>
      context.formula === "bard_final_cadence" ||
      context.formula === "bard_final_cadence_merc",
  );
  // Final Cadence's damage and healing share one note on its damage.
  if (cadence) {
    notes.damage = cadenceNote(cadence.formula === "bard_final_cadence_merc");
  }
  return notes;
}

/** A skill only monsters and NPCs cast, at a rank no reader chooses. */
function npcCasterOnly(skill: SkillDetailView, casters: SkillCasters): boolean {
  return (
    skill.player_classes.length === 0 &&
    casters.pets.length === 0 &&
    casters.itemCount === 0 &&
    casters.trapTypes.length === 0 &&
    casters.monsterCount + casters.npcCount > 0
  );
}

/** The one buff level every potion applying the skill uses, or null when no potion applies it. */
function potionBuffLevel(
  skill: SkillDetailView,
  casters: SkillCasters,
): number | null {
  if (casters.potionBuffLevels.length === 0) return null;
  if (casters.potionBuffLevels.length > 1) {
    throw new Error(
      `Skill ${skill.id}: potions apply it at different buff levels, so its summary cannot state one duration`,
    );
  }
  return casters.potionBuffLevels[0];
}

/** What a cast costs and how long it takes, which no summary states. */
const COST_FIELDS = new Set<string>([
  "mana_cost",
  "energy_cost",
  "cooldown",
  "cast_time",
  "cast_range",
]);

/** The rank-scaled values of a skill's effect, by field. */
function effectValues(
  skill: SkillDetailView,
): [field: string, value: LinearValue][] {
  return Object.entries(skill).filter(
    (entry): entry is [string, LinearValue] =>
      isLinearValue(entry[1]) && !COST_FIELDS.has(entry[0]),
  );
}

/** A skill's fields without the empty ones, because each monster page carries the inputs of its skills. */
function presentFields(skill: SkillDetailView): Partial<SkillDetailView> {
  return Object.fromEntries(
    Object.entries(skill).filter(
      ([, value]) => value !== null && value !== false,
    ),
  );
}

/**
 * The formatter input for a skill, with the stats, deductions and attribute
 * notes of the casters the summary describes. Values resolve at
 * `runtimeLevel` when given. A skill only monsters and NPCs cast resolves at
 * their fixed rank, and one with a single rank at rank 1, since neither has a
 * rank the reader chooses.
 */
export function skillEffectInput(
  skill: SkillDetailView,
  casters: SkillCasters,
  runtimeLevel?: number,
): Skill {
  const spec = skillMechanicsSpec(skill, casters);
  const npcOnly = npcCasterOnly(skill, casters);
  const potionLevel = potionBuffLevel(skill, casters);
  const input: Skill = {
    ...presentFields(skill),
    skill_type: skill.skill_type,
    cast_range: skill.cast_range?.base_value ?? 0,
    npc_caster_only: npcOnly,
    potion_buff_level: potionLevel,
    area_heal_caster: areaHealCaster(skill, spec, casters),
    notes: summaryNotes(skill, spec),
    damage_terms: damageTerms(skill, summaryDamageContexts(spec)),
    monster_damage_terms: monsterDamageStats(skill),
  };

  // Source: server-scripts/MonsterSkills.cs:OnStartServer; Skill.cs:level; Npc.cs:UpdateServer_IDLE — monsters and NPCs cast at rank 1 when learnDefault, otherwise rank 0.
  // A potion buff's rank is its buff level, which Elixir Endurance raises, so its duration keeps its rank formula.
  const resolvedLevel =
    runtimeLevel ??
    (npcOnly
      ? skill.learn_default
        ? 1
        : 0
      : skill.max_level <= 1 && potionLevel === null
        ? 1
        : undefined);
  if (resolvedLevel === undefined) return input;

  return {
    ...input,
    ...Object.fromEntries(
      effectValues(skill).map(([field, value]) => [
        field,
        { base_value: linearAt(value, resolvedLevel), bonus_per_level: 0 },
      ]),
    ),
    duration_base:
      skill.duration_base +
      skill.duration_per_level * (resolvedLevel - 1) +
      (resolvedLevel === skill.max_level ? skill.max_rank_duration_bonus : 0),
    duration_per_level: 0,
    max_rank_duration_bonus: 0,
  };
}
