#nullable disable

using System.Collections.Generic;

namespace DataExporter.Models;

public class PetData
{
    // Identity
    public string id { get; set; }
    public string name { get; set; }

    // Classification
    public bool is_familiar { get; set; }
    public bool is_mercenary { get; set; }
    public string type_monster { get; set; }  // "Warrior", "Rogue", "Creature", etc.

    // Behavior flags
    public bool has_buffs { get; set; }
    public bool has_heals { get; set; }

    /// <summary>Pet.seekTargetBack: whether the pet may reposition behind its target.</summary>
    public bool seek_target_back { get; set; }

    /// <summary>
    /// Whether the prefab carries NecromancerPetStats, which keeps the pet at its owner's level and
    /// adds a bonus per owner veteran point.
    /// </summary>
    public bool has_necromancer_pet_stats { get; set; }

    /// <summary>The heal a Paladin mercenary casts on itself at low Health, or null for any other pet.</summary>
    public string emergency_heal_skill_id { get; set; }

    /// <summary>Seconds until that heal can save the mercenary again; zero for any other pet.</summary>
    public float emergency_heal_cooldown { get; set; }

    // Base stats (for mercenaries - familiars scale with owner). Health has no snapshot:
    // Health.max adds the owner's pet passives, and a prefab has no spawned owner to read.
    // Source: server-scripts/Skills.cs:GetHealthPercentBonus
    public int level { get; set; }

    /// <summary>
    /// Level.max: a summoned non-familiar pet takes its owner's level up to this cap.
    /// Source: server-scripts/SummonSkill.cs:Apply
    /// </summary>
    public int level_max { get; set; }

    /// <summary>
    /// Health.multiplierHealth: maximum Health is round(baseHealth at the pet's level × this).
    /// Source: server-scripts/Health.cs:MaxBeforeRealmScaling
    /// </summary>
    public float health_multiplier { get; set; }

    public int mana { get; set; }
    public int energy { get; set; }

    // Combat stats (calculated at current level)
    public int damage { get; set; }
    public int magic_damage { get; set; }
    public int defense { get; set; }
    public int magic_resist { get; set; }
    public int poison_resist { get; set; }
    public int fire_resist { get; set; }
    public int cold_resist { get; set; }
    public int disease_resist { get; set; }
    public float block_chance { get; set; }
    public float accuracy { get; set; }
    public float critical_chance { get; set; }

    /// <summary>Combat.fearImmune: fear never lands on this pet.</summary>
    public bool fear_immune { get; set; }

    // Stat scaling (LinearInt/LinearFloat: actual = base + per_level * (level - 1))
    public int health_base { get; set; }
    public int health_per_level { get; set; }
    public int mana_base { get; set; }
    public int mana_per_level { get; set; }
    public int energy_base { get; set; }
    public int energy_per_level { get; set; }
    public int base_mana_recovery_rate { get; set; }
    public int base_energy_recovery_rate { get; set; }
    public int damage_base { get; set; }
    public int damage_per_level { get; set; }
    public int magic_damage_base { get; set; }
    public int magic_damage_per_level { get; set; }
    public int defense_base { get; set; }
    public int defense_per_level { get; set; }
    public int magic_resist_base { get; set; }
    public int magic_resist_per_level { get; set; }
    public int poison_resist_base { get; set; }
    public int poison_resist_per_level { get; set; }
    public int fire_resist_base { get; set; }
    public int fire_resist_per_level { get; set; }
    public int cold_resist_base { get; set; }
    public int cold_resist_per_level { get; set; }
    public int disease_resist_base { get; set; }
    public int disease_resist_per_level { get; set; }
    public float block_chance_base { get; set; }
    public float block_chance_per_level { get; set; }
    public float accuracy_base { get; set; }
    public float accuracy_per_level { get; set; }
    public float critical_chance_base { get; set; }
    public float critical_chance_per_level { get; set; }

    // Skills
    public List<string> skill_ids { get; set; } = new();
    public List<string> innate_skill_ids { get; set; } = new();

    // Visual
    public string icon_path { get; set; }
}
