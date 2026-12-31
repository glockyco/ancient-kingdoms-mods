using System.Collections.Generic;

namespace DataExporter.Models;

public class TrialWave
{
    /// <summary>Starts at 0, as in the altars' waves.</summary>
    public int wave_number { get; set; }
    /// <summary>
    /// How often the event checks the wave. The next wave starts at the first check without a living
    /// monster, and any other check spawns the same wave again.
    /// </summary>
    public int seconds_to_complete_wave { get; set; }
    public List<WaveMonster> monsters { get; set; } = new();
}

/// <summary>The main quest's timed fight. It has no altar, no activation item and no loot.</summary>
public class TrialOfTheAncientsData
{
    public string zone_id { get; set; }
    /// <summary>Seconds between the first player entering and the first wave.</summary>
    public int start_delay_seconds { get; set; }
    /// <summary>Replaces the monsters' own Health multiplier.</summary>
    public float health_multiplier { get; set; }
    public List<TrialWave> waves { get; set; } = new();
}
