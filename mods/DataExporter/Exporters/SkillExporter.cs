using System.Collections.Generic;
using DataExporter.Models;
using DataExporter.Skills;
using Il2CppInterop.Runtime;
using MelonLoader;
using UnityEngine;

namespace DataExporter.Exporters;

public class SkillExporter : BaseExporter
{
    private readonly Dictionary<int, string> _variantIds;

    public SkillExporter(MelonLogger.Instance logger, string exportPath, VisualAssetRegistry visualAssets,
        ConfiguredWorldSnapshot snapshot) : base(logger, exportPath, visualAssets) =>
        _variantIds = snapshot.Read<Dictionary<int, string>>("monster_variant_ids");

    public override void Export()
    {
        RequireEnglishLocale("Skill names");
        Logger.Msg("Exporting skills...");

        // Build skill-to-classes mapping from NetworkManagerMMO.playerClasses
        // A skill can appear in multiple class skill trees (e.g., shared veteran skills)
        var skillToClasses = BuildSkillToClassesMapping(out var skillToClassPositions);
        Logger.Msg($"Built skill-to-classes mapping with {skillToClasses.Count} entries");

        var type = Il2CppType.Of<Il2Cpp.ScriptableSkill>();
        var skills = Resources.FindObjectsOfTypeAll(type);

        Logger.Msg($"Found {skills.Length} skill objects total");

        var skillList = new List<SkillData>();

        foreach (var obj in skills)
        {
            var skill = obj.TryCast<Il2Cpp.ScriptableSkill>();
            if (skill == null || string.IsNullOrEmpty(skill.name))
                continue;

            var skillId = SanitizeId(skill.name);
            skillToClasses.TryGetValue(skillId, out var playerClasses);
            skillToClassPositions.TryGetValue(skillId, out var classSkillPositions);

            var skillData = new SkillData
            {
                player_classes = playerClasses ?? new List<string>(),
                class_skill_positions = classSkillPositions ?? new Dictionary<string, int>(),
                // Base ScriptableSkill fields
                id = SanitizeId(skill.name),
                // Source: server-scripts/ScriptableSkill.cs:LocalizedDisplayName — player-facing skill name, including localized entity references.
                name = skill.LocalizedDisplayName(),
                skill_type = SkillClassification.DetermineSkillType(skill),
                tier = skill.tier,
                max_level = skill.maxLevel,
                level_required = skill.requiredLevel.Get(1),
                level_requirement = new LinearStatBonus
                {
                    base_value = skill.requiredLevel.baseValue,
                    bonus_per_level = skill.requiredLevel.bonusPerLevel
                },
                required_skill_points = skill.requiredSkillPoints.Get(1),
                skill_point_cost = new LinearStatBonus
                {
                    base_value = skill.requiredSkillPoints.baseValue,
                    bonus_per_level = skill.requiredSkillPoints.bonusPerLevel
                },
                required_spent_points = skill.requiredSpentPoints,
                prerequisite_skill_id = skill.predecessor != null && !string.IsNullOrEmpty(skill.predecessor.name)
                    ? SanitizeId(skill.predecessor.name)
                    : null,
                prerequisite_level = skill.predecessorLevel,
                prerequisite2_skill_id = skill.predecessor2 != null && !string.IsNullOrEmpty(skill.predecessor2.name)
                    ? SanitizeId(skill.predecessor2.name)
                    : null,
                prerequisite2_level = skill.predecessorLevel2,
                required_weapon_category = skill.requiredWeaponCategory ?? "",
                required_weapon_category2 = skill.requiredWeaponCategory2 ?? "",
                mana_cost = new LinearStatBonus
                {
                    base_value = skill.manaCosts.baseValue,
                    bonus_per_level = skill.manaCosts.bonusPerLevel
                },
                energy_cost_reduction = skill.energyCostReduction,
                energy_cost = new LinearStatBonus
                {
                    base_value = skill.energyCosts.baseValue,
                    bonus_per_level = skill.energyCosts.bonusPerLevel
                },
                cooldown = new LinearStatBonusFloat
                {
                    base_value = skill.cooldown.baseValue,
                    bonus_per_level = skill.cooldown.bonusPerLevel
                },
                cast_time = new LinearStatBonusFloat
                {
                    base_value = skill.castTime.baseValue,
                    bonus_per_level = skill.castTime.bonusPerLevel
                },
                cast_range = new LinearStatBonusFloat
                {
                    base_value = skill.castRange.baseValue,
                    bonus_per_level = skill.castRange.bonusPerLevel
                },
                learn_default = skill.learnDefault,
                allow_dungeon = skill.allowDungeon,
                is_spell = skill.isSpell,
                is_veteran = skill.isVeteran,
                is_mercenary_skill = skill.isMercenarySkill,
                is_pet_skill = skill.isPetSkill,
                is_scroll = skill.isScroll,
                is_relic = skill.isRelic,
                followup_default_attack = skill.followupDefaultAttack,
                skill_aggro_message = skill.skillAggroMessage ?? "",
                tooltip_template = skill.toolTip ?? "",
                icon_path = skill.image != null ? skill.image.name : ""
            };

            // Source: server-scripts/ScriptableSkill.cs:GetEnergyCost — round after applying the reduction to the full rank cost.
            if (skill.energyCostReduction > 0)
            {
                for (var rank = 1; rank <= skill.maxLevel; rank++)
                {
                    var raw = skill.energyCosts.Get(rank);
                    var cost = System.MathF.Ceiling(raw * (1f - skill.energyCostReduction));
                    if (cost != skill.GetEnergyCost(rank))
                        throw new System.InvalidOperationException($"Unexpected Rage cost for {skillId} at rank {rank}");
                }
            }

            // Try to cast to specific skill types and populate type-specific fields
            PopulateDamageSkillFields(skill, skillData);
            PopulateHealSkillFields(skill, skillData);
            PopulateTargetBuffSkillFields(skill, skillData);  // TargetBuffSkill-specific fields
            PopulateBonusSkillFields(skill, skillData);  // Covers BuffSkill and PassiveSkill
            PopulateSummonSkillFields(skill, skillData);
            PopulateBardSkillFields(skill, skillData);
            PopulateNecromancerSkillFields(skill, skillData);
            PopulatePaladinSkillFields(skill, skillData);

            VisualAssets?.ExportSprite(
                "skill",
                skillData.id,
                "icon",
                "ScriptableSkill.image",
                skill.image != null ? skill.image.GetType().FullName : "UnityEngine.Sprite",
                skill.image != null ? skill.image.name : null,
                skill.image);

            skillList.Add(skillData);
        }

        WriteJson(ExportJson.SortedRows(skillList, row => row.id, "skills"), "skills.json");
        Logger.Msg($"✓ Exported {skillList.Count} skills");
    }


    private void PopulateDamageSkillFields(Il2Cpp.ScriptableSkill skill, SkillData skillData)
    {
        var damageSkill = skill.TryCast<Il2Cpp.DamageSkill>();
        if (damageSkill == null) return;

        skillData.damage = new LinearStatBonus
        {
            base_value = damageSkill.damage.baseValue,
            bonus_per_level = damageSkill.damage.bonusPerLevel
        };
        skillData.damage_percent = new LinearStatBonusFloat
        {
            base_value = damageSkill.damagePercent.baseValue,
            bonus_per_level = damageSkill.damagePercent.bonusPerLevel
        };
        skillData.armor_penetration = damageSkill.armorPenetration;
        skillData.damage_type = SkillClassification.ExportDamageType(damageSkill.damageType);
        skillData.is_assassination_skill = damageSkill.isAssasinationSkill;
        skillData.is_manaburn_skill = damageSkill.isManaburnSkill;
        skillData.lifetap_percent = new LinearStatBonusFloat
        {
            base_value = damageSkill.lifetapPercent.baseValue,
            bonus_per_level = damageSkill.lifetapPercent.bonusPerLevel
        };
        skillData.base_skill = damageSkill.baseSkill;
        skillData.knockback_chance = new LinearStatBonusFloat
        {
            base_value = damageSkill.knockbackChance.baseValue,
            bonus_per_level = damageSkill.knockbackChance.bonusPerLevel
        };
        skillData.knockback_distance = damageSkill.knockbackDistance;
        skillData.stun_chance = new LinearStatBonusFloat
        {
            base_value = damageSkill.stunChance.baseValue,
            bonus_per_level = damageSkill.stunChance.bonusPerLevel
        };
        skillData.stun_time = new LinearStatBonusFloat
        {
            base_value = damageSkill.stunTime.baseValue,
            bonus_per_level = damageSkill.stunTime.bonusPerLevel
        };
        skillData.fear_chance = new LinearStatBonusFloat
        {
            base_value = damageSkill.fearChance.baseValue,
            bonus_per_level = damageSkill.fearChance.bonusPerLevel
        };
        skillData.fear_time = new LinearStatBonusFloat
        {
            base_value = damageSkill.fearTime.baseValue,
            bonus_per_level = damageSkill.fearTime.bonusPerLevel
        };
        skillData.aggro = new LinearStatBonus
        {
            base_value = damageSkill.aggro.baseValue,
            bonus_per_level = damageSkill.aggro.bonusPerLevel
        };
        skillData.break_armor_prob = damageSkill.breakArmorProb;

        // AreaDamageSkill specific
        var areaDamageSkill = skill.TryCast<Il2Cpp.AreaDamageSkill>();
        if (areaDamageSkill != null)
        {
            skillData.affects_random_target = areaDamageSkill.affectsRandomTarget;
            // Source: server-scripts/AreaDamageSkill.cs:Apply — a projectile prefab replaces the direct DealDamageAt call.
            skillData.area_projectile = areaDamageSkill.projectile != null;
        }

        // AreaObjectSpawnSkill specific
        var areaObjectSpawnSkill = skill.TryCast<Il2Cpp.AreaObjectSpawnSkill>();
        if (areaObjectSpawnSkill != null)
        {
            skillData.area_object_size = areaObjectSpawnSkill.sizeObject;
            skillData.area_object_delay_damage = areaObjectSpawnSkill.delayDamage;
            skillData.area_objects_to_spawn = areaObjectSpawnSkill.objectsToSpawn;
        }

        var frontalProjectilesSkill = skill.TryCast<Il2Cpp.FrontalProjectilesSkill>();
        if (frontalProjectilesSkill != null)
            skillData.number_projectiles = frontalProjectilesSkill.numberProjectiles;

        var channeledSkill = skill.TryCast<Il2Cpp.ChanneledTargetDamageSkill>();
        if (channeledSkill != null)
            skillData.channel_pulses = channeledSkill.channelPulses;
    }

    private void PopulateHealSkillFields(Il2Cpp.ScriptableSkill skill, SkillData skillData)
    {
        var healSkill = skill.TryCast<Il2Cpp.HealSkill>();
        if (healSkill == null) return;

        skillData.heals_health = new LinearStatBonus
        {
            base_value = healSkill.healsHealth.baseValue,
            bonus_per_level = healSkill.healsHealth.bonusPerLevel
        };
        skillData.heals_mana = new LinearStatBonus
        {
            base_value = healSkill.healsMana.baseValue,
            bonus_per_level = healSkill.healsMana.bonusPerLevel
        };
        skillData.is_balance_health = healSkill.isBalanceHealth;

        // TargetHealSkill specific
        var targetHealSkill = skill.TryCast<Il2Cpp.TargetHealSkill>();
        if (targetHealSkill != null)
        {
            skillData.is_resurrect_skill = targetHealSkill.isResurrectSkill;
            skillData.can_heal_self = targetHealSkill.canHealSelf;
            skillData.can_heal_others = targetHealSkill.canHealOthers;
        }
    }

    private void PopulateTargetBuffSkillFields(Il2Cpp.ScriptableSkill skill, SkillData skillData)
    {
        var targetBuffSkill = skill.TryCast<Il2Cpp.TargetBuffSkill>();
        if (targetBuffSkill == null) return;

        skillData.is_mana_shield = targetBuffSkill.isManaShield;
        skillData.can_buff_self = targetBuffSkill.canBuffSelf;
        skillData.can_buff_others = targetBuffSkill.canBuffOthers;
        skillData.is_double_exp_spell = targetBuffSkill.isDoubleExpSpell;
        skillData.also_buff_active_pet = targetBuffSkill.alsoBuffActivePet;
        // Source: server-scripts/TargetBuffSkill.cs:isToggleStance; Buff.cs:BuffTimeRemaining; PlayerSkills.cs:TryUse — a toggle stance has no time limit and ends when used again.
        skillData.is_toggle_stance = targetBuffSkill.isToggleStance;
        skillData.is_call_heroes = targetBuffSkill.isCallHeroes;
        skillData.is_bind_spell = targetBuffSkill.isBindSpell;
    }

    private void PopulateBonusSkillFields(Il2Cpp.ScriptableSkill skill, SkillData skillData)
    {
        var bonusSkill = skill.TryCast<Il2Cpp.BonusSkill>();
        if (bonusSkill == null) return;

        // Stat bonuses (shared by BuffSkill and PassiveSkill)
        skillData.health_max_bonus = new LinearStatBonus { base_value = bonusSkill.healthMaxBonus.baseValue, bonus_per_level = bonusSkill.healthMaxBonus.bonusPerLevel };
        skillData.health_max_percent_bonus = new LinearStatBonusFloat { base_value = bonusSkill.healthMaxPercentBonus.baseValue, bonus_per_level = bonusSkill.healthMaxPercentBonus.bonusPerLevel };
        skillData.mana_max_bonus = new LinearStatBonus { base_value = bonusSkill.manaMaxBonus.baseValue, bonus_per_level = bonusSkill.manaMaxBonus.bonusPerLevel };
        skillData.mana_max_percent_bonus = new LinearStatBonusFloat { base_value = bonusSkill.manaMaxPercentBonus.baseValue, bonus_per_level = bonusSkill.manaMaxPercentBonus.bonusPerLevel };
        skillData.energy_max_bonus = new LinearStatBonus { base_value = bonusSkill.energyMaxBonus.baseValue, bonus_per_level = bonusSkill.energyMaxBonus.bonusPerLevel };
        skillData.damage_bonus = new LinearStatBonus { base_value = bonusSkill.damageBonus.baseValue, bonus_per_level = bonusSkill.damageBonus.bonusPerLevel };
        skillData.damage_percent_bonus = new LinearStatBonusFloat { base_value = bonusSkill.damagePercentBonus.baseValue, bonus_per_level = bonusSkill.damagePercentBonus.bonusPerLevel };
        skillData.magic_damage_percent_bonus = new LinearStatBonusFloat { base_value = bonusSkill.magicDamagePercentBonus.baseValue, bonus_per_level = bonusSkill.magicDamagePercentBonus.bonusPerLevel };
        skillData.magic_damage_bonus = new LinearStatBonus { base_value = bonusSkill.magicDamageBonus.baseValue, bonus_per_level = bonusSkill.magicDamageBonus.bonusPerLevel };
        skillData.defense_bonus = new LinearStatBonus { base_value = bonusSkill.defenseBonus.baseValue, bonus_per_level = bonusSkill.defenseBonus.bonusPerLevel };
        skillData.magic_resist_bonus = new LinearStatBonus { base_value = bonusSkill.magicResistBonus.baseValue, bonus_per_level = bonusSkill.magicResistBonus.bonusPerLevel };
        skillData.poison_resist_bonus = new LinearStatBonus { base_value = bonusSkill.poisonResistBonus.baseValue, bonus_per_level = bonusSkill.poisonResistBonus.bonusPerLevel };
        skillData.fire_resist_bonus = new LinearStatBonus { base_value = bonusSkill.fireResistBonus.baseValue, bonus_per_level = bonusSkill.fireResistBonus.bonusPerLevel };
        skillData.cold_resist_bonus = new LinearStatBonus { base_value = bonusSkill.coldResistBonus.baseValue, bonus_per_level = bonusSkill.coldResistBonus.bonusPerLevel };
        skillData.disease_resist_bonus = new LinearStatBonus { base_value = bonusSkill.diseaseResistBonus.baseValue, bonus_per_level = bonusSkill.diseaseResistBonus.bonusPerLevel };
        skillData.block_chance_bonus = new LinearStatBonusFloat { base_value = bonusSkill.blockChanceBonus.baseValue, bonus_per_level = bonusSkill.blockChanceBonus.bonusPerLevel };
        skillData.accuracy_bonus = new LinearStatBonusFloat { base_value = bonusSkill.accuracyBonus.baseValue, bonus_per_level = bonusSkill.accuracyBonus.bonusPerLevel };
        skillData.critical_chance_bonus = new LinearStatBonusFloat { base_value = bonusSkill.criticalChanceBonus.baseValue, bonus_per_level = bonusSkill.criticalChanceBonus.bonusPerLevel };
        skillData.critical_resist_bonus = new LinearStatBonusFloat { base_value = bonusSkill.criticalResistBonus.baseValue, bonus_per_level = bonusSkill.criticalResistBonus.bonusPerLevel };
        skillData.haste_bonus = new LinearStatBonusFloat { base_value = bonusSkill.hasteBonus.baseValue, bonus_per_level = bonusSkill.hasteBonus.bonusPerLevel };
        skillData.spell_haste_bonus = new LinearStatBonusFloat { base_value = bonusSkill.spellHasteBonus.baseValue, bonus_per_level = bonusSkill.spellHasteBonus.bonusPerLevel };
        skillData.health_percent_per_second_bonus = new LinearStatBonusFloat { base_value = bonusSkill.healthPercentPerSecondBonus.baseValue, bonus_per_level = bonusSkill.healthPercentPerSecondBonus.bonusPerLevel };
        skillData.healing_per_second_bonus = new LinearStatBonus { base_value = bonusSkill.healingPerSecondBonus.baseValue, bonus_per_level = bonusSkill.healingPerSecondBonus.bonusPerLevel };
        skillData.mana_percent_per_second_bonus = new LinearStatBonusFloat { base_value = bonusSkill.manaPercentPerSecondBonus.baseValue, bonus_per_level = bonusSkill.manaPercentPerSecondBonus.bonusPerLevel };
        skillData.mana_per_second_bonus = new LinearStatBonus { base_value = bonusSkill.manaPerSecondBonus.baseValue, bonus_per_level = bonusSkill.manaPerSecondBonus.bonusPerLevel };
        skillData.energy_percent_per_second_bonus = new LinearStatBonusFloat { base_value = bonusSkill.energyPercentPerSecondBonus.baseValue, bonus_per_level = bonusSkill.energyPercentPerSecondBonus.bonusPerLevel };
        skillData.energy_per_second_bonus = new LinearStatBonus { base_value = bonusSkill.energyPerSecondBonus.baseValue, bonus_per_level = bonusSkill.energyPerSecondBonus.bonusPerLevel };
        skillData.speed_bonus = new LinearStatBonusFloat { base_value = bonusSkill.speedBonus.baseValue, bonus_per_level = bonusSkill.speedBonus.bonusPerLevel };
        skillData.damage_shield = new LinearStatBonus { base_value = bonusSkill.damageShield.baseValue, bonus_per_level = bonusSkill.damageShield.bonusPerLevel };
        skillData.cooldown_reduction_percent = new LinearStatBonusFloat { base_value = bonusSkill.cooldownReductionPercent.baseValue, bonus_per_level = bonusSkill.cooldownReductionPercent.bonusPerLevel };
        skillData.strength_bonus = new LinearStatBonus { base_value = bonusSkill.strengthBonus.baseValue, bonus_per_level = bonusSkill.strengthBonus.bonusPerLevel };
        skillData.intelligence_bonus = new LinearStatBonus { base_value = bonusSkill.intelligenceBonus.baseValue, bonus_per_level = bonusSkill.intelligenceBonus.bonusPerLevel };
        skillData.dexterity_bonus = new LinearStatBonus { base_value = bonusSkill.dexterityBonus.baseValue, bonus_per_level = bonusSkill.dexterityBonus.bonusPerLevel };
        skillData.charisma_bonus = new LinearStatBonus { base_value = bonusSkill.charismaBonus.baseValue, bonus_per_level = bonusSkill.charismaBonus.bonusPerLevel };
        skillData.wisdom_bonus = new LinearStatBonus { base_value = bonusSkill.wisdomBonus.baseValue, bonus_per_level = bonusSkill.wisdomBonus.bonusPerLevel };
        skillData.constitution_bonus = new LinearStatBonus { base_value = bonusSkill.constitutionBonus.baseValue, bonus_per_level = bonusSkill.constitutionBonus.bonusPerLevel };

        // BuffSkill-specific fields
        var buffSkill = skill.TryCast<Il2Cpp.BuffSkill>();
        if (buffSkill != null)
        {
            skillData.duration_base = buffSkill.buffTime.baseValue;
            skillData.duration_per_level = buffSkill.buffTime.bonusPerLevel;
            skillData.max_rank_duration_bonus = buffSkill.maxRankDurationBonus;
            skillData.remain_after_death = buffSkill.remainAfterDeath;
            skillData.buff_category = RequiredText(buffSkill.categoryBuff, $"The buff category of skill '{skill.name}'");
            skillData.is_invisibility = buffSkill.invisibility;
            skillData.ignores_see_invisibility = buffSkill.ignoreSeeInvisibility;
            skillData.is_undead_illusion = buffSkill.undeadIlussion;
            skillData.illusion_race = string.IsNullOrWhiteSpace(buffSkill.illusionRace)
                ? null
                : buffSkill.illusionRace;
            skillData.is_poison_debuff = buffSkill.isPoisonDebuff;
            skillData.is_fire_debuff = buffSkill.isFireDebuff;
            skillData.is_cold_debuff = buffSkill.isColdDebuff;
            skillData.is_disease_debuff = buffSkill.isDiseaseDebuff;
            skillData.is_melee_debuff = buffSkill.isMeleeDebuff;
            skillData.is_magic_debuff = buffSkill.isMagicDebuff;
            var targetDebuff = buffSkill.TryCast<Il2Cpp.TargetDebuffSkill>();
            skillData.fixed_proc_power = targetDebuff != null && targetDebuff.fixedProcPower;
            skillData.damage_over_time_type = SkillClassification.ResolveDamageOverTimeType(buffSkill);
            skillData.damage_shield_type = SkillClassification.ResolveDamageShieldType(buffSkill);
            skillData.is_cleanse = buffSkill.isCleanseSpell;
            skillData.is_dispel = buffSkill.isDispel;
            skillData.ward_bonus = new LinearStatBonus { base_value = buffSkill.wardBonus.baseValue, bonus_per_level = buffSkill.wardBonus.bonusPerLevel };
            skillData.ward_per_attribute = buffSkill.wardBonusPerWisdom;
            skillData.fear_resist_chance_bonus = new LinearStatBonusFloat { base_value = buffSkill.fearResistChanceBonus.baseValue, bonus_per_level = buffSkill.fearResistChanceBonus.bonusPerLevel };
            skillData.fear_resist_chance_bonus_cap = buffSkill.fearResistChanceBonusCap;
            skillData.is_blindness = buffSkill.isBlindness;
            skillData.is_only_for_magic_classes = buffSkill.isOnlyForMagicClasses;
            skillData.is_permanent = buffSkill.isPermanent;
            skillData.prob_ignore_cleanse = buffSkill.probIgnoreCleanse;
            skillData.is_decrease_resists_skill = buffSkill.isDecreaseResistsSkill;
            skillData.scales_with_charisma = buffSkill.scalesWithCharisma;
            skillData.charisma_power_bonus_multiplier = buffSkill.charismaPowerBonusMultiplier;
            skillData.damage_over_time_bonus_per_charisma_point = buffSkill.damageOverTimeBonusPerCharismaPoint;
            skillData.scales_with_intelligence = buffSkill.scalesWithIntelligence;
            skillData.poison_disease_scales_with_intelligence = buffSkill.poisonDiseaseScalesWithIntelligence;
            skillData.damage_over_time_bonus_per_intelligence_point = buffSkill.damageOverTimeBonusPerIntelligencePoint;
            skillData.lifetap_healing_percent_bonus = new LinearStatBonusFloat
            {
                base_value = buffSkill.lifetapHealingPercentBonus.baseValue,
                bonus_per_level = buffSkill.lifetapHealingPercentBonus.bonusPerLevel,
            };

            var areaBuffSkill = skill.TryCast<Il2Cpp.AreaBuffSkill>();
            if (areaBuffSkill != null)
            {
                skillData.is_aura = areaBuffSkill.isAura;
                skillData.is_teleport = areaBuffSkill.isTeleport;
            }

            var areaDebuffSkill = skill.TryCast<Il2Cpp.AreaDebuffSkill>();
            if (areaDebuffSkill != null)
                skillData.is_aura = areaDebuffSkill.isAura;
        }

        // heal_on_hit_percent is on BonusSkill
        skillData.heal_on_hit_percent = new LinearStatBonusFloat
        {
            base_value = bonusSkill.healOnHitPercent.baseValue,
            bonus_per_level = bonusSkill.healOnHitPercent.bonusPerLevel
        };

        // PassiveSkill-specific fields
        var passiveSkill = skill.TryCast<Il2Cpp.PassiveSkill>();
        if (passiveSkill != null)
        {
            skillData.is_enrage = passiveSkill.isEnrage;
            skillData.is_resource_depending = passiveSkill.isResourceDepending;
            skillData.additional_active_bard_songs = passiveSkill.additionalActiveBardSongs;
            skillData.unlimited_active_bard_songs = passiveSkill.unlimitedActiveBardSongs;
            skillData.bard_song_duration_bonus_per_level = passiveSkill.bardSongDurationBonusPerLevel;
            skillData.extra_gather_item_chance = passiveSkill.extraGatherItemChance;
            skillData.food_and_drink_buff_duration_bonus_per_level = passiveSkill.foodAndDrinkBuffDurationBonusPerLevel;
            skillData.fear_resist_chance_bonus = new LinearStatBonusFloat { base_value = passiveSkill.fearResistChanceBonus.baseValue, bonus_per_level = passiveSkill.fearResistChanceBonus.bonusPerLevel };
            skillData.damage_over_time_execute_bonus = new LinearStatBonusFloat
            {
                base_value = passiveSkill.damageOverTimeExecuteBonus.baseValue,
                bonus_per_level = passiveSkill.damageOverTimeExecuteBonus.bonusPerLevel,
            };
        }
    }

    private void PopulateSummonSkillFields(Il2Cpp.ScriptableSkill skill, SkillData skillData)
    {
        // Handle SummonSkill (player pet summoning)
        var summonSkill = skill.TryCast<Il2Cpp.SummonSkill>();
        if (summonSkill != null)
        {
            skillData.is_familiar = summonSkill.isFamiliar;
            if (summonSkill.petPrefab != null)
            {
                var pet = summonSkill.petPrefab.GetComponent<Il2Cpp.Pet>()
                    ?? throw new System.InvalidOperationException($"Summon skill '{skill.name}' has no Pet component on its prefab.");
                skillData.pet_id = PetExporter.PetId(pet);
            }
            return;
        }

        // Source: server-scripts/MercenarySummonSkill.cs:GetPrefab — the mercenary summons its authored archer or reaper prefab according to the owner's level.
        var mercenarySummonSkill = skill.TryCast<Il2Cpp.MercenarySummonSkill>();
        if (mercenarySummonSkill != null)
        {
            skillData.archer_pet_id = mercenarySummonSkill.archerPrefab != null
                ? PetExporter.PetId(mercenarySummonSkill.archerPrefab)
                : null;
            skillData.reaper_pet_id = mercenarySummonSkill.reaperPrefab != null
                ? PetExporter.PetId(mercenarySummonSkill.reaperPrefab)
                : null;
            return;
        }

        // Handle SummonSkillMonsters (boss monster summoning)
        var summonMonstersSkill = skill.TryCast<Il2Cpp.SummonSkillMonsters>();
        if (summonMonstersSkill != null)
        {
            skillData.summoned_monster_id = summonMonstersSkill.monster != null
                ? SanitizeId(summonMonstersSkill.monster.name)
                : null;
            skillData.summoned_variant_id = summonMonstersSkill.monster != null
                ? MonsterExporter.VariantId(_variantIds, summonMonstersSkill.monster)
                : null;
            skillData.summoned_monster_level = summonMonstersSkill.levelMonster;
            skillData.summon_count_per_cast = summonMonstersSkill.numberPetsBySummon;
            skillData.max_active_summons = summonMonstersSkill.maxActivePets;
        }
    }

    private void PopulateBardSkillFields(Il2Cpp.ScriptableSkill skill, SkillData skillData)
    {
        var bardSong = skill.TryCast<Il2Cpp.BardSongSkill>();
        var bardAreaSong = skill.TryCast<Il2Cpp.BardAreaSongSkill>();
        var bardCharm = skill.TryCast<Il2Cpp.BardCharmSongSkill>();
        skillData.is_bard_song = bardSong != null || bardAreaSong != null || bardCharm != null;

        if (bardSong != null)
        {
            skillData.spell_haste_charisma_multiplier = bardSong.spellHasteCharismaMultiplier;
            var ranks = bardSong.mercenaryRankBonuses;
            var haste = bardSong.mercenarySpellHasteRankBonuses;
            if (ranks.x > 0) skillData.mercenary_rank_bonuses = new[] { ranks.x, ranks.y, ranks.z };
            if (haste.x > 0) skillData.mercenary_spell_haste_rank_bonuses = new[] { haste.x, haste.y, haste.z };
        }

        if (bardCharm != null)
        {
            skillData.is_bard_charm = true;
            skillData.charmed_damage_percent = new LinearStatBonusFloat
            {
                base_value = bardCharm.charmedDamagePercent.baseValue,
                bonus_per_level = bardCharm.charmedDamagePercent.bonusPerLevel,
            };
        }

        var finalCadence = skill.TryCast<Il2Cpp.BardFinalCadenceSkill>();
        if (finalCadence != null)
        {
            skillData.is_bard_final_cadence = true;
            skillData.heals_health = new LinearStatBonus
            {
                base_value = finalCadence.healsHealth.baseValue,
                bonus_per_level = finalCadence.healsHealth.bonusPerLevel,
            };
        }

        var virtuosity = skill.TryCast<Il2Cpp.BardVirtuositySkill>();
        if (virtuosity != null)
        {
            skillData.is_bard_virtuosity = true;
            skillData.additional_damage_percent_per_song = virtuosity.additionalDamagePercentPerSong;
        }
    }

    private void PopulateNecromancerSkillFields(Il2Cpp.ScriptableSkill skill, SkillData skillData)
    {
        var bloodPact = skill.TryCast<Il2Cpp.NecromancerBloodPactSkill>();
        if (bloodPact != null)
        {
            skillData.is_necromancer_blood_pact = true;
            skillData.health_cost_percent = new LinearStatBonusFloat
            {
                base_value = bloodPact.healthCostPercent.baseValue,
                bonus_per_level = bloodPact.healthCostPercent.bonusPerLevel,
            };
            skillData.mana_restored_percent = new LinearStatBonusFloat
            {
                base_value = bloodPact.manaRestoredPercent.baseValue,
                bonus_per_level = bloodPact.manaRestoredPercent.bonusPerLevel,
            };
        }

        var deathBloom = skill.TryCast<Il2Cpp.NecromancerDeathBloomSkill>();
        if (deathBloom != null)
        {
            skillData.is_necromancer_death_bloom = true;
            // Source: server-scripts/NecromancerDeathBloomSkill.cs:healthCostPercent — one flat value for every rank.
            skillData.health_cost_percent = new LinearStatBonusFloat
            {
                base_value = deathBloom.healthCostPercent,
                bonus_per_level = 0f,
            };
            skillData.healing_percent = new LinearStatBonusFloat
            {
                base_value = deathBloom.healingPercent.baseValue,
                bonus_per_level = deathBloom.healingPercent.bonusPerLevel,
            };
            skillData.healing_percent_per_intelligence = deathBloom.healingPercentPerIntelligence;
        }

        skillData.is_necromancer_pet_buff = skill.TryCast<Il2Cpp.NecromancerPetBuffSkill>() != null;
        skillData.is_necromancer_reaper_form = skill.TryCast<Il2Cpp.NecromancerReaperFormSkill>() != null;
    }

    // Source: server-scripts/PaladinAuraSkill.cs:Power; PaladinStrikeSkill.cs:bonusVsUndead; PaladinBeaconSkill.cs:healingPercent; PaladinGuardianSkill.cs:reduction; PaladinPartySkill.cs:reduction,empoweredDuration; PaladinAegisSkill.cs:empoweredWardPerWisdom; PaladinAfterglowSkill.cs:reductionPercent,baseHitLimit,hitLimitPerWisdom; PaladinSacrificeSkill.cs:share; PaladinDevotionSkill.cs:bonus; PlayerSkills.cs:ConvictionCost
    private void PopulatePaladinSkillFields(Il2Cpp.ScriptableSkill skill, SkillData skillData)
    {
        // Source: server-scripts/PaladinAuraSkill.cs:Empowered — only a player's aura can be strengthened, so a mercenary's skills spend no Conviction.
        skillData.conviction_cost = skill.isMercenarySkill ? 0 : Il2Cpp.PlayerSkills.ConvictionCost(skill);

        var aura = skill.TryCast<Il2Cpp.PaladinAuraSkill>();
        if (aura != null)
        {
            skillData.is_aura = true;
            skillData.paladin_aura_kind = aura.kind.ToString();
            skillData.paladin_aura_strength = new LinearStatBonusFloat
            {
                base_value = aura.strength.baseValue,
                bonus_per_level = aura.strength.bonusPerLevel,
            };
            skillData.paladin_aura_percent_per_wisdom = aura.percentBonusPerWisdom;
            skillData.paladin_aura_empower_duration = aura.empowerDuration;
            // Source: server-scripts/PaladinAuraSkill.cs:HealingBonus — the game finds the Mercy aura by this name, so one under another name heals nobody more.
            if (aura.kind == Il2Cpp.PaladinAuraKind.Mercy && aura.nameSkill != "Aura of Mercy")
                Logger.Warning($"Mercy aura '{skill.name}' has the name '{aura.nameSkill}', which the game's healing bonus ignores.");
        }

        var strike = skill.TryCast<Il2Cpp.PaladinStrikeSkill>();
        if (strike != null)
            skillData.paladin_undead_damage_bonus = strike.bonusVsUndead;

        var beacon = skill.TryCast<Il2Cpp.PaladinBeaconSkill>();
        if (beacon != null)
            skillData.paladin_beacon_healing_percent = Linear(beacon.healingPercent);

        var guardian = skill.TryCast<Il2Cpp.PaladinGuardianSkill>();
        if (guardian != null)
            skillData.paladin_guardian_reduction = Linear(guardian.reduction);

        var party = skill.TryCast<Il2Cpp.PaladinPartySkill>();
        if (party != null)
        {
            // Last Sanctuary activates auras and leaves the reduction unused.
            if (!party.isLastSanctuary) skillData.paladin_party_reduction = Linear(party.reduction);
            skillData.paladin_party_empowered_duration = party.empoweredDuration;
        }

        var aegis = skill.TryCast<Il2Cpp.PaladinAegisSkill>();
        if (aegis != null)
            skillData.paladin_empowered_ward_per_wisdom = aegis.empoweredWardPerWisdom;

        var afterglow = skill.TryCast<Il2Cpp.PaladinAfterglowSkill>();
        if (afterglow != null)
        {
            skillData.paladin_afterglow_reduction = afterglow.reductionPercent;
            skillData.paladin_afterglow_hit_limit = afterglow.baseHitLimit;
            skillData.paladin_afterglow_hit_limit_per_wisdom = afterglow.hitLimitPerWisdom;
        }

        var sacrifice = skill.TryCast<Il2Cpp.PaladinSacrificeSkill>();
        if (sacrifice != null)
            skillData.paladin_sacrifice_share = Linear(sacrifice.share);

        var devotion = skill.TryCast<Il2Cpp.PaladinDevotionSkill>();
        if (devotion != null)
            skillData.paladin_devotion_bonus = Linear(devotion.bonus);
    }

    private static LinearStatBonus Linear(Il2Cpp.LinearInt value) => new()
    {
        base_value = value.baseValue,
        bonus_per_level = value.bonusPerLevel,
    };

    private Dictionary<string, List<string>> BuildSkillToClassesMapping(
        out Dictionary<string, Dictionary<string, int>> skillToClassPositions)
    {
        var mapping = new Dictionary<string, List<string>>();
        skillToClassPositions = new Dictionary<string, Dictionary<string, int>>();

        try
        {
            var networkManager = Il2CppMirror.NetworkManager.singleton;
            if (networkManager == null)
                throw new System.InvalidOperationException("NetworkManager.singleton is unavailable; cannot map skills to classes.");

            var nmmo = networkManager.TryCast<Il2Cpp.NetworkManagerMMO>()
                ?? throw new System.InvalidOperationException("NetworkManagerMMO is unavailable; cannot map skills to classes.");

            var playerClasses = nmmo.playerClasses
                ?? throw new System.InvalidOperationException("NetworkManagerMMO.playerClasses is unavailable; cannot map skills to classes.");
            if (playerClasses.Count == 0)
                throw new System.InvalidOperationException("NetworkManagerMMO.playerClasses is empty; cannot map skills to classes.");

            Logger.Msg($"Found {playerClasses.Count} player classes");

            foreach (var player in playerClasses)
            {
                if (player == null) continue;

                var className = player.name;
                if (string.IsNullOrEmpty(className)) continue;

                var sanitizedClass = SanitizeId(className);

                var playerSkills = player.skills;
                if (playerSkills == null)
                    throw new System.InvalidOperationException($"{className}.skills is unavailable; cannot map skills to classes.");

                var skillTemplates = playerSkills.skillTemplates;
                if (skillTemplates == null)
                    throw new System.InvalidOperationException($"{className}.skills.skillTemplates is unavailable; cannot map skills to classes.");

                Logger.Msg($"  {className}: {skillTemplates.Length} skills");

                for (var position = 0; position < skillTemplates.Length; position++)
                {
                    var skillTemplate = skillTemplates[position];
                    if (skillTemplate == null || string.IsNullOrEmpty(skillTemplate.name)) continue;

                    var skillId = SanitizeId(skillTemplate.name);

                    if (!mapping.ContainsKey(skillId))
                    {
                        mapping[skillId] = new List<string>();
                    }
                    if (!mapping[skillId].Contains(sanitizedClass))
                    {
                        mapping[skillId].Add(sanitizedClass);
                    }

                    if (!skillToClassPositions.ContainsKey(skillId))
                    {
                        skillToClassPositions[skillId] = new Dictionary<string, int>();
                    }
                    skillToClassPositions[skillId].TryAdd(sanitizedClass, position);
                }
            }

            // Log skills that appear in multiple classes
            var multiClassSkills = 0;
            foreach (var kvp in mapping)
            {
                if (kvp.Value.Count > 1)
                {
                    multiClassSkills++;
                }
            }
            Logger.Msg($"  Skills shared across multiple classes: {multiClassSkills}");
        }
        catch (System.Exception ex)
        {
            Logger.Error($"Error building skill-to-classes mapping: {ex.Message}");
            throw;
        }

        return mapping;
    }
}
