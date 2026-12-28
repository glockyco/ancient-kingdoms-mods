using System;
using System.Collections.Generic;
using DataExporter.Models;
using MelonLoader;

namespace DataExporter.Exporters;

public class ClassExporter : BaseExporter
{
    public ClassExporter(MelonLogger.Instance logger, string exportPath, VisualAssetRegistry visualAssets) : base(logger, exportPath, visualAssets)
    {
    }

    public override void Export()
    {
        Logger.Msg("Exporting class combat stats...");

        var networkManager = Il2CppMirror.NetworkManager.singleton;
        if (networkManager == null)
            throw new InvalidOperationException("NetworkManager.singleton is unavailable; cannot export classes.");

        var nmmo = networkManager.TryCast<Il2Cpp.NetworkManagerMMO>()
            ?? throw new InvalidOperationException("NetworkManagerMMO is unavailable; cannot export classes.");

        var playerClasses = nmmo.playerClasses
            ?? throw new InvalidOperationException("NetworkManagerMMO.playerClasses is unavailable; cannot export classes.");
        if (playerClasses.Count == 0)
            throw new InvalidOperationException("NetworkManagerMMO.playerClasses is empty; cannot export classes.");

        Logger.Msg($"Found {playerClasses.Count} player classes");

        var classList = new List<ClassCombatData>();

        foreach (var player in playerClasses)
        {
            if (player == null) continue;

            var rawName = player.name;
            if (string.IsNullOrEmpty(rawName)) continue;

            // Sanitize class name: "Player Cleric" -> "cleric"
            var classId = rawName.ToLowerInvariant()
                .Replace("player ", "")
                .Replace(" ", "_")
                .Trim();

            // Derive display name from the class ID portion
            var displayName = rawName.Replace("Player ", "");

            // Bard uses simultaneous active songs instead of mana or energy.
            // Source: server-scripts/PlayerSkills.cs:GetMaximumActiveBardSongs
            var resourceType = classId == "bard" ? "songs" : "mana";
            if (classId != "bard"
                && player.energy != null
                && player.energy.baseEnergy.bonusPerLevel > 0
                && (player.mana == null || player.mana.baseMana.bonusPerLevel == 0))
            {
                resourceType = "energy";
            }

            var health = RequiredComponent(player.health, player);
            var combat = RequiredComponent(player.combat, player);
            var data = new ClassCombatData
            {
                id = classId,
                name = displayName,
                resource_type = resourceType,

                // Health scaling (from Health component)
                base_health_value = health.baseHealth.baseValue,
                base_health_per_level = health.baseHealth.bonusPerLevel,

                // Mana scaling (from Mana component)
                base_mana_value = player.mana?.baseMana.baseValue ?? 0,
                base_mana_per_level = player.mana?.baseMana.bonusPerLevel ?? 0,

                // Energy scaling (from Energy component)
                base_energy_value = player.energy?.baseEnergy.baseValue ?? 0,
                base_energy_per_level = player.energy?.baseEnergy.bonusPerLevel ?? 0,
                base_mana_recovery_rate = player.mana?.baseRecoveryRate ?? 0,
                base_energy_recovery_rate = player.energy?.baseRecoveryRate ?? 0,

                // Combat stat scaling (from Combat component)
                base_damage_value = combat.baseDamage.baseValue,
                base_damage_per_level = combat.baseDamage.bonusPerLevel,
                base_magic_damage_value = combat.baseMagicDamage.baseValue,
                base_magic_damage_per_level = combat.baseMagicDamage.bonusPerLevel,
                base_defense_value = combat.baseDefense.baseValue,
                base_defense_per_level = combat.baseDefense.bonusPerLevel,
                base_magic_resist_value = combat.baseMagicResist.baseValue,
                base_magic_resist_per_level = combat.baseMagicResist.bonusPerLevel,
                base_poison_resist_value = combat.basePoisonResist.baseValue,
                base_poison_resist_per_level = combat.basePoisonResist.bonusPerLevel,
                base_fire_resist_value = combat.baseFireResist.baseValue,
                base_fire_resist_per_level = combat.baseFireResist.bonusPerLevel,
                base_cold_resist_value = combat.baseColdResist.baseValue,
                base_cold_resist_per_level = combat.baseColdResist.bonusPerLevel,
                base_disease_resist_value = combat.baseDiseaseResist.baseValue,
                base_disease_resist_per_level = combat.baseDiseaseResist.bonusPerLevel,
                base_block_chance_value = combat.baseBlockChance.baseValue,
                base_block_chance_per_level = combat.baseBlockChance.bonusPerLevel,
                base_accuracy_value = combat.baseAccuracy.baseValue,
                base_accuracy_per_level = combat.baseAccuracy.bonusPerLevel,
                base_critical_chance_value = combat.baseCriticalChance.baseValue,
                base_critical_chance_per_level = combat.baseCriticalChance.bonusPerLevel,
            };

            Logger.Msg($"  {displayName}: damage={data.base_damage_value}+{data.base_damage_per_level}/lvl, " +
                       $"magic_damage={data.base_magic_damage_value}+{data.base_magic_damage_per_level}/lvl, " +
                       $"health={data.base_health_value}+{data.base_health_per_level}/lvl");

            VisualAssets?.ExportSprite(
                "class",
                classId,
                "icon",
                "Player.classIcon",
                player.classIcon != null ? player.classIcon.GetType().FullName : "UnityEngine.Sprite",
                player.classIcon != null ? player.classIcon.name : null,
                player.classIcon);

            classList.Add(data);
        }

        // The pipeline merges these with the curated build-pipeline/curated/classes.json.
        WriteJson(classList, "classes_combat.json");
        Logger.Msg($"Exported {classList.Count} class combat stat sets");
    }
}
