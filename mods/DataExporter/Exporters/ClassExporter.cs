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
        Logger.Msg("Exporting classes...");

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

            var classId = SanitizeId(rawName);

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

            Logger.Msg($"  {rawName}: {resourceType}");

            VisualAssets?.ExportSprite(
                "class",
                classId,
                "icon",
                "Player.classIcon",
                player.classIcon != null ? player.classIcon.GetType().FullName : "UnityEngine.Sprite",
                player.classIcon != null ? player.classIcon.name : null,
                player.classIcon);

            classList.Add(new ClassCombatData { id = classId, name = rawName, resource_type = resourceType });
        }

        // The pipeline merges these with the curated build-pipeline/curated/classes.json.
        WriteJson(classList, "classes_combat.json");
        Logger.Msg($"Exported {classList.Count} classes");
    }
}
