#nullable disable

using System.Collections.Generic;

namespace DataExporter.Models;

public class LinearStatBonus
{
    public int base_value { get; set; }
    public int bonus_per_level { get; set; }
}

public class LinearStatBonusFloat
{
    public float base_value { get; set; }
    public float bonus_per_level { get; set; }
}

public class SkillData
{
    // === Base ScriptableSkill fields (always present) ===
    public string id { get; set; }
    public string name { get; set; }
    public string skill_type { get; set; }  // damage/heal/buff/debuff/passive/summon
    public int tier { get; set; }
    public int max_level { get; set; }

    // Player class associations and positions from NetworkManagerMMO.playerClasses -> skillTemplates.
    // A shared skill can occupy a different position in each class progression.
    public List<string> player_classes { get; set; }
    public Dictionary<string, int> class_skill_positions { get; set; }

    // Requirements
    public int level_required { get; set; }
    public LinearStatBonus level_requirement { get; set; }
    public int required_skill_points { get; set; }
    public LinearStatBonus skill_point_cost { get; set; }
    public int required_spent_points { get; set; }
    public string prerequisite_skill_id { get; set; }
    public int prerequisite_level { get; set; }
    public string prerequisite2_skill_id { get; set; }
    public int prerequisite2_level { get; set; }
    public string required_weapon_category { get; set; }
    public string required_weapon_category2 { get; set; }

    // Costs and timing (Linear values for per-level calculation)
    public LinearStatBonus mana_cost { get; set; }
    public float energy_cost_reduction { get; set; }
    public LinearStatBonus energy_cost { get; set; }
    public LinearStatBonusFloat cooldown { get; set; }
    public LinearStatBonusFloat cast_time { get; set; }
    public LinearStatBonusFloat cast_range { get; set; }

    // Behavior flags
    public bool learn_default { get; set; }
    public bool allow_dungeon { get; set; }
    public bool is_spell { get; set; }
    public bool is_veteran { get; set; }
    public bool is_mercenary_skill { get; set; }
    public bool is_pet_skill { get; set; }
    public bool is_scroll { get; set; }
    public bool followup_default_attack { get; set; }

    // UI
    public string skill_aggro_message { get; set; }
    public string tooltip_template { get; set; }  // Raw tooltip with placeholders like {DAMAGE}, {MANACOSTS}
    public string icon_path { get; set; }

    // === DamageSkill fields (when skill_type contains "damage") ===
    public LinearStatBonus damage { get; set; }
    public LinearStatBonusFloat damage_percent { get; set; }
    public string damage_type { get; set; }  // Physical/Magic/Poison/Fire/Cold/Disease
    public string damage_over_time_type { get; set; }
    public string damage_shield_type { get; set; }
    public bool is_assassination_skill { get; set; }
    public bool is_manaburn_skill { get; set; }
    public LinearStatBonusFloat lifetap_percent { get; set; }
    public bool base_skill { get; set; }
    public LinearStatBonusFloat knockback_chance { get; set; }

    /// <summary>How far a knocked-back victim travels. A flat distance, not scaled by skill level.</summary>
    public float knockback_distance { get; set; }

    public LinearStatBonusFloat stun_chance { get; set; }
    public LinearStatBonusFloat stun_time { get; set; }
    public LinearStatBonusFloat fear_chance { get; set; }
    public LinearStatBonusFloat fear_time { get; set; }
    public LinearStatBonus aggro { get; set; }
    public float break_armor_prob { get; set; }
    public bool affects_random_target { get; set; }  // AreaDamageSkill only
    /// <summary>AreaDamageSkill.projectile is set: each hit travels as a projectile that carries the skill's damage,
    /// crowd control and listed threat, but not the caster's maximum Health or the skill's lifetap and knockback.</summary>
    public bool area_projectile { get; set; }
    public float area_object_size { get; set; }  // AreaObjectSpawnSkill only
    public float area_object_delay_damage { get; set; }  // AreaObjectSpawnSkill only
    public int area_objects_to_spawn { get; set; }  // AreaObjectSpawnSkill only

    // === HealSkill fields (when skill_type contains "heal") ===
    public LinearStatBonus heals_health { get; set; }
    public LinearStatBonus heals_mana { get; set; }
    public bool is_balance_health { get; set; }
    public bool is_resurrect_skill { get; set; }  // TargetHealSkill only
    public bool can_heal_self { get; set; }  // TargetHealSkill only
    public bool can_heal_others { get; set; }  // TargetHealSkill only

    // === NecromancerDeathBloomSkill fields ===
    public bool is_necromancer_death_bloom { get; set; }
    /// <summary>Death Bloom: multiplier on the Health spent, before the per-Intelligence bonus.</summary>
    public LinearStatBonusFloat healing_percent { get; set; }
    public float healing_percent_per_intelligence { get; set; }

    // === NecromancerBloodPactSkill fields ===
    public bool is_necromancer_blood_pact { get; set; }
    public LinearStatBonusFloat mana_restored_percent { get; set; }

    /// <summary>
    /// Share of the caster's maximum Health that Blood Pact or Death Bloom spends. Death Bloom
    /// authors a flat value, exported with a zero per-level bonus.
    /// </summary>
    public LinearStatBonusFloat health_cost_percent { get; set; }

    // === Paladin skill fields ===
    /// <summary>Conviction that the strengthened form of the skill spends; zero when it has none.</summary>
    public int conviction_cost { get; set; }
    /// <summary>"Devotion", "Retribution", "Sanctuary" or "Mercy" for an aura, otherwise null.</summary>
    public string paladin_aura_kind { get; set; }
    public LinearStatBonusFloat paladin_aura_strength { get; set; }
    public float paladin_aura_percent_per_wisdom { get; set; }
    public float paladin_aura_empower_duration { get; set; }
    /// <summary>Hallowed Strike: share of additional damage against undead.</summary>
    public float paladin_undead_damage_bonus { get; set; }
    /// <summary>Beacon: healing in percent.</summary>
    public LinearStatBonus paladin_beacon_healing_percent { get; set; }
    /// <summary>Hold the Line: damage reduction in percent.</summary>
    public LinearStatBonus paladin_guardian_reduction { get; set; }
    /// <summary>Intercession: reduction of direct damage to everyone it reaches, in percent.</summary>
    public LinearStatBonus paladin_party_reduction { get; set; }
    /// <summary>Seconds that Conviction makes Intercession last, or keeps Last Sanctuary's auras empowered.</summary>
    public float paladin_party_empowered_duration { get; set; }
    /// <summary>Aegis of Light: Ward per point of Wisdom when it spends Conviction.</summary>
    public float paladin_empowered_ward_per_wisdom { get; set; }
    /// <summary>Afterglow: reduction of direct damage in percent, and the most it takes off one hit.</summary>
    public int paladin_afterglow_reduction { get; set; }
    public int paladin_afterglow_hit_limit { get; set; }
    public int paladin_afterglow_hit_limit_per_wisdom { get; set; }
    /// <summary>Divine Sacrifice: share of an ally's damage that the Paladin takes, in percent.</summary>
    public LinearStatBonus paladin_sacrifice_share { get; set; }
    /// <summary>Passive that strengthens another Paladin skill.</summary>
    public LinearStatBonus paladin_devotion_bonus { get; set; }

    // === ChanneledTargetDamageSkill fields ===
    /// <summary>Damage pulses of a channeled skill; zero for a skill that is not channeled.</summary>
    public int channel_pulses { get; set; }

    // === FrontalProjectilesSkill fields ===
    /// <summary>
    /// Projectiles in one cast; zero for any other skill. Each flies at a different target, and those left over
    /// pick a random one of the targets.
    /// Source: server-scripts/FrontalProjectilesSkill.cs:Apply
    /// </summary>
    public int number_projectiles { get; set; }

    // === TargetBuffSkill fields (when skill_type = target_buff or target_debuff) ===
    public bool can_buff_self { get; set; }
    public bool can_buff_others { get; set; }
    public bool is_double_exp_spell { get; set; }
    public bool also_buff_active_pet { get; set; }
    public bool is_toggle_stance { get; set; }
    /// <summary>
    /// The skill moves the caster's living mercenaries to the caster and applies no buff.
    /// Source: server-scripts/TargetBuffSkill.cs:TryApplyBuff
    /// </summary>
    public bool is_call_heroes { get; set; }
    /// <summary>
    /// The skill asks a target in the caster's zone to confirm a new bind point and applies no buff.
    /// Source: server-scripts/TargetBuffSkill.cs:TryApplyBuff
    /// </summary>
    public bool is_bind_spell { get; set; }
    public bool is_necromancer_pet_buff { get; set; }
    public bool is_necromancer_reaper_form { get; set; }

    // === BuffSkill fields (when skill_type = buff or debuff) ===
    public float duration_base { get; set; }
    public float duration_per_level { get; set; }
    /// <summary>Seconds added at the highest rank only.</summary>
    public float max_rank_duration_bonus { get; set; }
    public bool remain_after_death { get; set; }
    public string buff_category { get; set; } = "";

    // Buff behavior flags
    public bool is_invisibility { get; set; }

    /// <summary>Whether the invisibility this buff grants also hides the target from monsters that see invisibility.</summary>
    public bool ignores_see_invisibility { get; set; }

    public bool is_undead_illusion { get; set; }

    /// <summary>Player race the buff disguises the wearer as, or null when it grants no race illusion.</summary>
    public string illusion_race { get; set; }

    public bool is_mana_shield { get; set; }
    public bool is_poison_debuff { get; set; }
    public bool is_fire_debuff { get; set; }
    public bool is_cold_debuff { get; set; }
    public bool is_disease_debuff { get; set; }
    public bool is_melee_debuff { get; set; }
    public bool is_magic_debuff { get; set; }
    /// <summary>Whether a weapon proc applies this debuff without its caster's debuff attribute.</summary>
    public bool fixed_proc_power { get; set; }
    public bool is_cleanse { get; set; }
    public bool is_dispel { get; set; }
    public LinearStatBonus ward_bonus { get; set; }
    /// <summary>Ward capacity per point of the caster's buff attribute.</summary>
    public float ward_per_attribute { get; set; }
    public LinearStatBonusFloat fear_resist_chance_bonus { get; set; }
    public float fear_resist_chance_bonus_cap { get; set; }
    public bool is_blindness { get; set; }
    public bool is_only_for_magic_classes { get; set; }
    public bool is_permanent { get; set; }
    public float prob_ignore_cleanse { get; set; }
    public bool is_decrease_resists_skill { get; set; }
    public bool is_aura { get; set; }
    public bool is_teleport { get; set; }
    public bool is_relic { get; set; }
    public bool scales_with_charisma { get; set; }

    /// <summary>
    /// Multiplier on the bonus a Charisma-scaled buff gains from Charisma (BuffSkill.ScaleWithCharisma).
    /// 1 keeps the normal bonus, and skills that are not buffs carry the game's default of 1.
    /// </summary>
    public float armor_penetration { get; set; }
    public float spell_haste_charisma_multiplier { get; set; } = 1f;
    public float[] mercenary_rank_bonuses { get; set; }
    public float[] mercenary_spell_haste_rank_bonuses { get; set; }
    public float charisma_power_bonus_multiplier { get; set; } = 1f;

    public float damage_over_time_bonus_per_charisma_point { get; set; }
    public bool scales_with_intelligence { get; set; }
    public bool poison_disease_scales_with_intelligence { get; set; }
    public float damage_over_time_bonus_per_intelligence_point { get; set; }
    public LinearStatBonusFloat lifetap_healing_percent_bonus { get; set; }
    public bool is_bard_song { get; set; }
    public bool is_bard_charm { get; set; }
    public bool is_bard_final_cadence { get; set; }
    public bool is_bard_virtuosity { get; set; }
    /// <summary>Virtuosity's damage bonus per active song beyond the three it requires.</summary>
    public float additional_damage_percent_per_song { get; set; }
    public LinearStatBonusFloat charmed_damage_percent { get; set; }

    // Buff/Passive stat bonuses (BonusSkill = BuffSkill + PassiveSkill)
    public LinearStatBonus health_max_bonus { get; set; }
    public LinearStatBonusFloat health_max_percent_bonus { get; set; }
    public LinearStatBonus mana_max_bonus { get; set; }
    public LinearStatBonusFloat mana_max_percent_bonus { get; set; }
    public LinearStatBonus energy_max_bonus { get; set; }
    public LinearStatBonus damage_bonus { get; set; }
    public LinearStatBonusFloat damage_percent_bonus { get; set; }
    public LinearStatBonusFloat magic_damage_percent_bonus { get; set; }
    public LinearStatBonus magic_damage_bonus { get; set; }
    public LinearStatBonus defense_bonus { get; set; }
    public LinearStatBonus magic_resist_bonus { get; set; }
    public LinearStatBonus poison_resist_bonus { get; set; }
    public LinearStatBonus fire_resist_bonus { get; set; }
    public LinearStatBonus cold_resist_bonus { get; set; }
    public LinearStatBonus disease_resist_bonus { get; set; }
    public LinearStatBonusFloat block_chance_bonus { get; set; }
    public LinearStatBonusFloat accuracy_bonus { get; set; }
    public LinearStatBonusFloat critical_chance_bonus { get; set; }
    public LinearStatBonusFloat critical_resist_bonus { get; set; }
    public LinearStatBonusFloat haste_bonus { get; set; }
    public LinearStatBonusFloat spell_haste_bonus { get; set; }
    public LinearStatBonusFloat health_percent_per_second_bonus { get; set; }
    public LinearStatBonus healing_per_second_bonus { get; set; }
    public LinearStatBonusFloat mana_percent_per_second_bonus { get; set; }
    public LinearStatBonus mana_per_second_bonus { get; set; }
    public LinearStatBonusFloat energy_percent_per_second_bonus { get; set; }
    public LinearStatBonus energy_per_second_bonus { get; set; }
    public LinearStatBonusFloat speed_bonus { get; set; }
    public LinearStatBonus damage_shield { get; set; }
    public LinearStatBonusFloat cooldown_reduction_percent { get; set; }
    public LinearStatBonusFloat heal_on_hit_percent { get; set; }
    public LinearStatBonus strength_bonus { get; set; }
    public LinearStatBonus intelligence_bonus { get; set; }
    public LinearStatBonus dexterity_bonus { get; set; }
    public LinearStatBonus charisma_bonus { get; set; }
    public LinearStatBonus wisdom_bonus { get; set; }
    public LinearStatBonus constitution_bonus { get; set; }

    // === PassiveSkill fields (when skill_type = passive) ===
    public bool is_enrage { get; set; }
    /// <summary>
    /// A player's Attack Power bonus shrinks with the share of Rage left, and the Spell Power bonus with the
    /// share of Mana left.
    /// Source: server-scripts/Combat.cs:damage,magicDamage
    /// </summary>
    public bool is_resource_depending { get; set; }
    public int additional_active_bard_songs { get; set; }
    public bool unlimited_active_bard_songs { get; set; }
    public float bard_song_duration_bonus_per_level { get; set; }
    public float extra_gather_item_chance { get; set; }
    public float food_and_drink_buff_duration_bonus_per_level { get; set; }
    public LinearStatBonusFloat damage_over_time_execute_bonus { get; set; }

    // === SummonSkill fields (when skill_type = summon) ===
    public bool is_familiar { get; set; }
    public string pet_id { get; set; }

    public string archer_pet_id { get; set; }
    public string reaper_pet_id { get; set; }

    // === SummonSkillMonsters fields (when skill_type = summon_monsters, for boss monster-summoning) ===
    public string summoned_monster_id { get; set; }
    public string summoned_variant_id { get; set; }
    public int? summoned_monster_level { get; set; }
    public int? summon_count_per_cast { get; set; }  // -1 = based on aggro count
    public int? max_active_summons { get; set; }
}
