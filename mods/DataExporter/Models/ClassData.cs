#nullable disable

namespace DataExporter.Models;

public class ClassCombatData
{
    // Identity (sanitized from prefab name, e.g. "Cleric" -> "cleric")
    public string id { get; set; }
    public string name { get; set; }

    // Resource type (detected from which pool has level scaling)
    public string resource_type { get; set; }
}
