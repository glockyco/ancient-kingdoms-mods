using System;
using System.Collections.Generic;
using System.Linq;
using DataExporter.Models;
using Il2CppInterop.Runtime;
using MelonLoader;
using UnityEngine;

namespace DataExporter.Exporters;

/// <summary>
/// Kept apart from the altars, because the pipeline derives loot from altar waves and the trial's
/// monsters drop nothing.
/// </summary>
public class TrialOfTheAncientsExporter : BaseExporter
{
    // Source: server-scripts/TrialAncientsEvent.cs:SummonMonsters — multiplierHealth = 0.9 replaces the monster's own multiplier.
    private const float HealthMultiplier = 0.9f;

    private readonly Dictionary<int, string> _variantIds;

    public TrialOfTheAncientsExporter(MelonLogger.Instance logger, string exportPath, ConfiguredWorldSnapshot snapshot)
        : base(logger, exportPath) =>
        _variantIds = snapshot.Read<Dictionary<int, string>>("monster_variant_ids");

    public override void Export()
    {
        Logger.Msg("Exporting the Trial of the Ancients...");

        var trials = Resources.FindObjectsOfTypeAll(Il2CppType.Of<Il2Cpp.TrialAncientsEvent>())
            .Select(obj => obj.TryCast<Il2Cpp.TrialAncientsEvent>())
            .Where(trial => trial != null && trial.gameObject != null && trial.gameObject.scene.IsValid())
            .ToList();
        if (trials.Count != 1)
            throw new InvalidOperationException($"Expected one placed TrialAncientsEvent, found {trials.Count}. Reload World.");
        var trial = trials[0];
        if (trial.listWavesMonsters == null || trial.listWavesMonsters.Count == 0)
            throw new InvalidOperationException("TrialAncientsEvent has no waves. Reload World.");

        var data = new TrialOfTheAncientsData
        {
            zone_id = GetZoneInfoFromPosition(trial.transform.position).ZoneId,
            // Source: server-scripts/TrialAncientsEvent.cs:StartEvent — the countdown starts at preludeSeconds.
            start_delay_seconds = Il2Cpp.TrialAncientsEvent.preludeSeconds,
            health_multiplier = HealthMultiplier
        };
        // The event reads only a wave's time and monsters. It ignores the messages, the start delay and
        // requireAllMonstersCleared that altar waves use.
        // Source: server-scripts/TrialAncientsEvent.cs:MainCoroutineEvent,SummonMonsters
        for (var i = 0; i < trial.listWavesMonsters.Count; i++)
        {
            var wave = trial.listWavesMonsters[i];
            data.waves.Add(new TrialWave
            {
                wave_number = i,
                seconds_to_complete_wave = wave.secondsToCompleteWave,
                monsters = AltarExporter.WaveMonsters(wave, _variantIds)
            });
        }

        WriteJson(data, "trial_of_the_ancients.json");
        Logger.Msg($"✓ Exported the Trial of the Ancients with {data.waves.Count} waves");
    }
}
