using System.Collections.Generic;
using DataExporter.Models;
using Il2CppInterop.Runtime;
using MelonLoader;
using UnityEngine;

namespace DataExporter.Exporters;

public class PetExporter : BaseExporter
{
    public PetExporter(MelonLogger.Instance logger, string exportPath, VisualAssetRegistry visualAssets) : base(logger, exportPath, visualAssets)
    {
    }

    public override void Export()
    {
        Logger.Msg("Exporting pets...");

        var type = Il2CppType.Of<Il2Cpp.Pet>();
        var pets = Resources.FindObjectsOfTypeAll(type);

        Logger.Msg($"Found {pets.Length} pet objects total");

        // Collect only template pets (prefabs not in a valid scene).
        // Scene instances are per-character runtime objects and must not be exported.
        var petsByName = new Dictionary<string, Il2Cpp.Pet>();

        foreach (var obj in pets)
        {
            var pet = obj.TryCast<Il2Cpp.Pet>();
            if (pet == null || string.IsNullOrEmpty(pet.name))
                continue;

            var isTemplate = pet.gameObject == null || !pet.gameObject.scene.IsValid();
            if (!isTemplate)
                continue;

            var sanitizedName = PetId(pet);
            petsByName[sanitizedName] = pet;
        }

        // Seed the hireable prefabs directly, then follow their authored summon
        // references. A Resources query alone does not establish this coverage.
        var pendingPets = new Queue<Il2Cpp.Pet>(petsByName.Values);
        foreach (var (mercenaryId, prefab) in EquipmentSlotExporter.GetMercenaryPrefabs())
        {
            var pet = prefab != null ? prefab.GetComponent<Il2Cpp.Pet>() : null;
            AddReferencedPet(pet, $"UIMercenaries mercenary '{mercenaryId}'");
        }

        while (pendingPets.Count > 0)
        {
            var pet = pendingPets.Dequeue();
            var summons = pet.GetComponent<Il2Cpp.NecromancerMercenarySummons>();
            if (summons != null)
            {
                AddSummonPets(summons.summonSkill, $"{pet.name}.NecromancerMercenarySummons.summonSkill");
            }

            if (pet.skills?.skillTemplates == null)
                continue;

            foreach (var skillTemplate in pet.skills.skillTemplates)
            {
                var summonSkill = skillTemplate?.TryCast<Il2Cpp.MercenarySummonSkill>();
                if (summonSkill != null)
                    AddSummonPets(summonSkill, $"{pet.name}.Skills.skillTemplates");
            }
        }

        void AddSummonPets(Il2Cpp.MercenarySummonSkill skill, string source)
        {
            if (skill == null)
                throw new System.InvalidOperationException($"{source} is unavailable.");

            // Source: server-scripts/MercenarySummonSkill.cs:GetPrefab — both authored forms are possible companions.
            AddReferencedPet(skill.archerPrefab, $"{skill.name}.archerPrefab");
            AddReferencedPet(skill.reaperPrefab, $"{skill.name}.reaperPrefab");
        }

        void AddReferencedPet(Il2Cpp.Pet pet, string source)
        {
            if (pet == null || string.IsNullOrEmpty(pet.name) || pet.gameObject == null || pet.gameObject.scene.IsValid())
                throw new System.InvalidOperationException($"{source} does not reference a named pet prefab.");

            var id = PetId(pet);
            if (petsByName.TryAdd(id, pet))
                pendingPets.Enqueue(pet);
        }

        Logger.Msg($"Found {petsByName.Count} template pets");

        var petList = new List<PetData>();

        foreach (var (name, pet) in petsByName)
        {
            var level = RequiredComponent(pet.level, pet);
            var health = RequiredComponent(pet.health, pet);
            var combat = RequiredComponent(pet.combat, pet);
            var petData = new PetData
            {
                id = name,
                name = pet.name,
                is_familiar = pet.isFamiliar,
                is_mercenary = pet.isMercenary,
                type_monster = pet.typeMonster ?? "Creature",
                has_buffs = pet.hasBuffs,
                has_heals = pet.hasHeals,
                seek_target_back = pet.seekTargetBack,
                has_necromancer_pet_stats = pet.GetComponent<Il2Cpp.NecromancerPetStats>() != null,
                level = level.current,
                level_max = level.max,
                health_multiplier = health.multiplierHealth,
                mana = pet.mana?.max ?? 0,
                energy = pet.energy?.max ?? 0,
                damage = combat.damage,
                magic_damage = combat.magicDamage,
                defense = combat.defense,
                magic_resist = combat.magicResist,
                poison_resist = combat.poisonResist,
                fire_resist = combat.fireResist,
                cold_resist = combat.coldResist,
                disease_resist = combat.diseaseResist,
                block_chance = combat.blockChance,
                accuracy = combat.accuracy,
                critical_chance = combat.criticalChance,
                fear_immune = combat.fearImmune,

                // Stat scaling (LinearInt/LinearFloat: actual = base + per_level * (level - 1))
                health_base = health.baseHealth.baseValue,
                health_per_level = health.baseHealth.bonusPerLevel,
                mana_base = pet.mana?.baseMana.baseValue ?? 0,
                mana_per_level = pet.mana?.baseMana.bonusPerLevel ?? 0,
                energy_base = pet.energy?.baseEnergy.baseValue ?? 0,
                energy_per_level = pet.energy?.baseEnergy.bonusPerLevel ?? 0,
                base_mana_recovery_rate = pet.mana?.baseRecoveryRate ?? 0,
                base_energy_recovery_rate = pet.energy?.baseRecoveryRate ?? 0,
                damage_base = combat.baseDamage.baseValue,
                damage_per_level = combat.baseDamage.bonusPerLevel,
                magic_damage_base = combat.baseMagicDamage.baseValue,
                magic_damage_per_level = combat.baseMagicDamage.bonusPerLevel,
                defense_base = combat.baseDefense.baseValue,
                defense_per_level = combat.baseDefense.bonusPerLevel,
                magic_resist_base = combat.baseMagicResist.baseValue,
                magic_resist_per_level = combat.baseMagicResist.bonusPerLevel,
                poison_resist_base = combat.basePoisonResist.baseValue,
                poison_resist_per_level = combat.basePoisonResist.bonusPerLevel,
                fire_resist_base = combat.baseFireResist.baseValue,
                fire_resist_per_level = combat.baseFireResist.bonusPerLevel,
                cold_resist_base = combat.baseColdResist.baseValue,
                cold_resist_per_level = combat.baseColdResist.bonusPerLevel,
                disease_resist_base = combat.baseDiseaseResist.baseValue,
                disease_resist_per_level = combat.baseDiseaseResist.bonusPerLevel,
                block_chance_base = combat.baseBlockChance.baseValue,
                block_chance_per_level = combat.baseBlockChance.bonusPerLevel,
                accuracy_base = combat.baseAccuracy.baseValue,
                accuracy_per_level = combat.baseAccuracy.bonusPerLevel,
                critical_chance_base = combat.baseCriticalChance.baseValue,
                critical_chance_per_level = combat.baseCriticalChance.bonusPerLevel,

                icon_path = pet.portraitIcon != null ? pet.portraitIcon.name : null
            };

            // Export skill IDs from PetSkills component
            if (pet.skills != null && pet.skills.skillTemplates != null)
            {
                foreach (var skillTemplate in pet.skills.skillTemplates)
                {
                    if (skillTemplate != null && !string.IsNullOrEmpty(skillTemplate.name))
                    {
                        petData.skill_ids.Add(SanitizeId(skillTemplate.name));
                    }
                }
            }

            // Combat applies GameManager.invulWarriorSkill to a Warrior or Rogue
            // mercenary on a lethal hit, so it is an innate skill of both.
            // Source: server-scripts/Combat.cs:DealDamageAt
            if (pet.isMercenary && (pet.typeMonster == "Warrior" || pet.typeMonster == "Rogue"))
            {
                var invulSkill = Il2Cpp.GameManager.singleton?.invulWarriorSkill;
                if (invulSkill == null || string.IsNullOrEmpty(invulSkill.name))
                    throw new System.InvalidOperationException("GameManager.invulWarriorSkill is unavailable.");
                petData.innate_skill_ids.Add(SanitizeId(invulSkill.name));
            }

            // Source: server-scripts/PaladinMercenarySkills.cs:TryEmergencyHeal
            var paladin = pet.skills?.TryCast<Il2Cpp.PaladinMercenarySkills>();
            if (paladin != null)
            {
                if (paladin.emergencyHeal == null || string.IsNullOrEmpty(paladin.emergencyHeal.name))
                    throw new System.InvalidOperationException($"{pet.name} has no emergency heal.");
                petData.emergency_heal_skill_id = SanitizeId(paladin.emergencyHeal.name);
                petData.emergency_heal_cooldown = paladin.emergencyHealCooldown;
            }

            petList.Add(petData);

            // Mercenary appearance is built per character from race, gender, hair,
            // and worn equipment, so the prefab rig is one arbitrary hire rather
            // than what any given player sees. Their authoritative static artwork
            // is the portrait icon shown by the party UI.
            if (pet.isMercenary)
            {
                VisualAssets?.ExportSprite(
                    "pet",
                    name,
                    "icon",
                    "Pet.portraitIcon",
                    pet.portraitIcon != null ? pet.portraitIcon.GetType().FullName : "UnityEngine.Sprite",
                    pet.portraitIcon != null ? pet.portraitIcon.name : null,
                    pet.portraitIcon);
            }
            else
            {
                ExportEntitySprite("pet", name, "Pet.gameObject", pet.gameObject);
            }
        }

        WriteJson(ExportJson.SortedRows(petList, row => row.id, "pets"), "pets.json");
        Logger.Msg($"✓ Exported {petList.Count} pets");
    }

    internal static string PetId(Il2Cpp.Pet pet)
    {
        var id = SanitizeId(pet.name);
        // Keep mercenary companions separate from player summons with the same prefab name.
        return pet.TryCast<Il2Cpp.NecromancerMercenaryPet>() != null ? $"mercenary_{id}" : id;
    }
}
