namespace DataExporter.Models;

public class ZoneTriggerData
{
    public string id { get; set; }
    public string name { get; set; }
    public byte zone_id { get; set; }
    public Position position { get; set; }

    // Collider bounds for position-based zone detection
    public float? bounds_min_x { get; set; }
    public float? bounds_min_y { get; set; }
    public float? bounds_max_x { get; set; }
    public float? bounds_max_y { get; set; }

    public string environment_hazard_skill_id { get; set; }

    /// <summary>
    /// The hazard spares a player or mercenary whose resist against it reaches this value. Zero spares nobody.
    /// Source: server-scripts/ZoneTrigger.cs:ActiveEnviromentHazard
    /// </summary>
    public int hazard_threshold { get; set; }
}
