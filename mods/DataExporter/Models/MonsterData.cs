#nullable enable

using System.Collections.Generic;

namespace DataExporter.Models;

public class ItemDrop
{
    public ItemDrop(string item_id)
    {
        this.item_id = item_id;
    }

    public string item_id { get; set; }
    public float rate { get; set; }
}

/// <summary>A placed monster.</summary>
public class MonsterSpawnData
{
    public MonsterSpawnData(string id, string monster_id, string zone_id, Position position)
    {
        this.id = id;
        this.monster_id = monster_id;
        this.zone_id = zone_id;
        this.position = position;
    }

    public string id { get; set; }
    public string monster_id { get; set; }
    public string variant_id { get; set; } = "";
    public string zone_id { get; set; }
    public string? sub_zone_id { get; set; }
    public Position position { get; set; }
    public int level { get; set; }
    public int loot_zone_number { get; set; }

    // Movement and patrol
    public float move_probability { get; set; }
    public float move_distance { get; set; }
    public bool is_patrolling { get; set; }
    public List<Position> patrol_waypoints { get; set; } = new();
}

/// <summary>The values that are the same for every monster with the name. The export fails if one differs.</summary>
public class MonsterData
{
    public MonsterData(string id, string name, string type_name, string class_name, string zone_bestiary)
    {
        this.id = id;
        this.name = name;
        this.type_name = type_name;
        this.class_name = class_name;
        this.zone_bestiary = zone_bestiary;
    }

    public string id { get; set; }
    public string name { get; set; }
    public string type_name { get; set; }
    public string class_name { get; set; }
    public string zone_bestiary { get; set; }  // Manually set zone name for bestiary display
    [Newtonsoft.Json.JsonProperty(NullValueHandling = Newtonsoft.Json.NullValueHandling.Include)]
    public string? boss_fatecharm_id { get; set; }

    // Classification flags
    public bool is_boss { get; set; }
    public bool is_world_boss { get; set; }
    public bool is_elite { get; set; }
    public bool is_fabled { get; set; }
    public bool is_hunt { get; set; }
    public bool is_dummy { get; set; }
    public bool is_summoned_pet { get; set; }
    public bool is_forgotten_altar_event { get; set; }
    /// <summary>The season this monster spawns in, or null when it spawns all year.</summary>
    [Newtonsoft.Json.JsonProperty(NullValueHandling = Newtonsoft.Json.NullValueHandling.Include)]
    public string? season { get; set; }

    // Combat traits
    public float speed { get; set; }
    /// <summary>Combat.fearImmune: fear never lands on this monster. Bosses refuse fear regardless.</summary>
    public bool fear_immune { get; set; }
    public bool see_invisibility { get; set; }
    public bool is_immune_debuffs { get; set; }
    public bool flee_on_low_hp { get; set; }
    public bool no_aggro_monster { get; set; }
    public bool has_aura { get; set; }

    // Spawning
    public bool is_summonable { get; set; }
    public bool does_respawn { get; set; }
    public int spawn_time_start { get; set; }
    public int spawn_time_end { get; set; }

    public float aggro_message_probability { get; set; }
    public string? summon_message { get; set; }
    public string? lore_boss { get; set; }
}

/// <summary>
/// One set of values. Monsters with the same name can have several. The pipeline calculates stats
/// at a level from the base and per-level values.
/// </summary>
public class MonsterVariantData
{
    public MonsterVariantData(string monster_id)
    {
        this.monster_id = monster_id;
    }

    /// <summary>Set by <see cref="DataExporter.MonsterCatalog"/>.</summary>
    public string id { get; set; } = "";
    public string monster_id { get; set; }
    /// <summary>The prefab's level. Set only if no placement, altar, skill or death gives a level.</summary>
    public int? template_level { get; set; }

    // Stat scaling (LinearInt/LinearFloat: actual = base + bonus_per_level * (level - 1))
    public int health_base { get; set; }
    public int health_per_level { get; set; }
    public float health_multiplier { get; set; }
    public int health_regen_base { get; set; }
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
    public float critical_chance_base { get; set; }
    public float critical_chance_per_level { get; set; }
    public float accuracy_base { get; set; }
    public float accuracy_per_level { get; set; }
    public int mana_base { get; set; }
    public int mana_per_level { get; set; }

    // Movement and detection
    public float aggro_range { get; set; }
    public float follow_distance { get; set; }

    // Combat flags
    public bool yell_friends { get; set; }

    // Spawning and respawn
    /// <summary>Monster.deathTime: seconds the corpse stays before the respawn timer starts.</summary>
    public float death_time { get; set; }
    /// <summary>Monster.respawnTime: seconds the respawn timer runs after the corpse time.</summary>
    public float respawn_time { get; set; }
    /// <summary>Monster.probabilityRespawn: chance that the monster spawns when the timer ends.</summary>
    public float respawn_probability { get; set; }

    // The monster that can spawn when this one dies
    /// <summary>Set by <see cref="DataExporter.MonsterCatalog"/>.</summary>
    public string? on_death_variant_id { get; set; }
    public int? on_death_level { get; set; }
    public int? on_death_loot_zone_number { get; set; }
    public float on_death_probability { get; set; }

    // Loot and rewards
    public int gold_min { get; set; }
    public int gold_max { get; set; }
    public float probability_drop_gold { get; set; }
    public float exp_multiplier { get; set; }
    public List<ItemDrop> drops { get; set; } = new();

    // Messages and interactions
    public List<string> aggro_messages { get; set; } = new();

    // Faction changes
    public List<string> improve_faction { get; set; } = new();
    public List<string> decrease_faction { get; set; } = new();

    // Skills (skill_ids[0] is default attack, [1+] are special abilities)
    public List<string> skill_ids { get; set; } = new();
}
