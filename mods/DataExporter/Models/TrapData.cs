using System.Collections.Generic;

namespace DataExporter.Models;

public class TrapData
{
    public string id { get; set; }
    public string name { get; set; }
    public string zone_id { get; set; }
    public string sub_zone_id { get; set; }
    public Position position { get; set; }

    // Type discriminator: "disarmable", "dangerous_ground", "wall_trap"
    public string type { get; set; }

    // Effect applied (debuff or damage skill)
    public string effect_skill_id { get; set; }

    /// <summary>
    /// The weaker debuff that dangerous ground applies to a mercenary or combat pet instead of
    /// <see cref="effect_skill_id"/>. Null when both take the same one, and for every other trap.
    /// Source: server-scripts/DangerousGround.cs:ActivateDangerousGround
    /// </summary>
    public string companion_effect_skill_id { get; set; }

    // Disarmable trap message
    public string message { get; set; }

    // Teleport properties (for disarmable and dangerous_ground)
    public bool has_teleport { get; set; }
    public string teleport_zone_id { get; set; }
    public Position teleport_position { get; set; }
    public Position teleport_orientation { get; set; }

    // Wall trap specific
    public float? fire_interval { get; set; }

    // Area the trap covers, in world coordinates: one closed ring per collider path.
    // Disarmable traps and dangerous ground use their trigger collider, wall traps the
    // box they sweep on fire. Null for traps without an area component.
    public List<List<Point2>> area_paths { get; set; }
}
