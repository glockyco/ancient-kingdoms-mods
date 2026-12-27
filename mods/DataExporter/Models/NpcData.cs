#nullable enable

using System.Collections.Generic;

namespace DataExporter.Models;

public class NpcSpawnData
{
    public NpcSpawnData(string id, string npc_id, string zone_id, Position position, Position origin_follow_position)
    {
        this.id = id;
        this.npc_id = npc_id;
        this.zone_id = zone_id;
        this.position = position;
        this.origin_follow_position = origin_follow_position;
    }

    public string id { get; set; }
    public string npc_id { get; set; }
    public string zone_id { get; set; }
    public string? sub_zone_id { get; set; }
    public Position position { get; set; }

    // Can differ between the placements of an NPC
    public int health_base { get; set; }
    public int health_per_level { get; set; }
    public List<NpcQuestOfferData> quest_offers { get; set; } = new();
    public List<string> improve_faction { get; set; } = new(); // When killed
    public List<string> decrease_faction { get; set; } = new();
    public List<string> welcome_messages { get; set; } = new();
    public List<string> shout_messages { get; set; } = new();

    // Movement and patrol
    public Position origin_follow_position { get; set; }
    public float follow_distance { get; set; }
    public float move_distance { get; set; }
    public float move_probability { get; set; }
    public List<Position> patrol_waypoints { get; set; } = new();

    // Teleport
    public string? teleport_zone_id { get; set; }
    public Position? teleport_destination { get; set; }
    public int teleport_price { get; set; }
    public string? teleport_message { get; set; }
}

public sealed class NpcQuestOfferData
{
    public NpcQuestOfferData(string quest_id)
    {
        this.quest_id = quest_id;
    }

    public string quest_id { get; set; }
    public int offer_index { get; set; }
    public bool accept_here { get; set; }
    public bool complete_here { get; set; }
}

public class NpcRoles
{
    public bool is_merchant { get; set; }
    public bool can_repair_equipment { get; set; }
    public bool is_bank { get; set; }
    public bool is_skill_master { get; set; }
    public bool is_veteran_master { get; set; }
    public bool is_reset_attributes { get; set; }
    public bool is_soul_binder { get; set; }
    public bool is_inkeeper { get; set; }
    public bool is_taskgiver_adventurer { get; set; }
    public bool is_barber { get; set; }
    public bool is_merchant_adventurer { get; set; }
    public bool is_recruiter_mercenaries { get; set; }
    public bool is_guard { get; set; }
    public bool is_faction_vendor { get; set; }
    public bool is_essence_trader { get; set; }
    public bool is_priestess { get; set; }
    public bool is_augmenter { get; set; }
    public bool is_guild_management { get; set; }
    public bool is_chambers_of_chaos_keeper { get; set; }
}

public class ItemSold
{
    public ItemSold(string item_id)
    {
        this.item_id = item_id;
    }

    public string item_id { get; set; }
    public int price { get; set; }
    public string? currency_item_id { get; set; }
}

public class NpcData
{
    public NpcData(string id, string name, string race)
    {
        this.id = id;
        this.name = name;
        this.race = race;
    }

    // Identity
    public string id { get; set; }
    public string name { get; set; }
    public string? faction { get; set; }
    public string race { get; set; }

    // Roles and services
    public NpcRoles roles { get; set; } = new();

    // Race this recruiter always hires. Empty when the NPC recruits no
    // mercenaries or states no preference, in which case the race is rolled
    // uniformly over the mercenary class race pool.
    public string preferred_mercenary_race { get; set; } = "";

    // Set only for an NPC without a placement. For the others, see NpcSpawnData.
    public List<NpcQuestOfferData>? quest_offers { get; set; }
    public int? health_base { get; set; }
    public int? health_per_level { get; set; }
    public List<string>? improve_faction { get; set; }
    public List<string>? decrease_faction { get; set; }
    public List<string>? welcome_messages { get; set; }
    public List<string>? shout_messages { get; set; }

    public List<ItemSold> items_sold { get; set; } = new();

    // Base stats
    public int level { get; set; }
    public int mana { get; set; }

    // Combat stats (calculated at base level)
    public int damage { get; set; }
    public int magic_damage { get; set; }
    public int defense { get; set; }
    public int magic_resist { get; set; }
    public int poison_resist { get; set; }
    public int fire_resist { get; set; }
    public int cold_resist { get; set; }
    public int disease_resist { get; set; }
    public float block_chance { get; set; }
    public float critical_chance { get; set; }
    public float accuracy { get; set; }

    // Stat scaling (LinearInt: actual = base + bonus_per_level * (level - 1))
    public int mana_base { get; set; }
    public int mana_per_level { get; set; }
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

    // Combat flags
    public bool invincible { get; set; }
    public bool see_invisibility { get; set; }
    public bool is_summonable { get; set; }
    public bool flee_on_low_hp { get; set; }
    /// <summary>The season this NPC appears in, or null when it is present all year.</summary>
    [Newtonsoft.Json.JsonProperty(NullValueHandling = Newtonsoft.Json.NullValueHandling.Include)]
    public string? season { get; set; }
    public bool is_notable { get; set; }

    // Spawning and respawn
    public int respawn_dungeon_id { get; set; }
    public int gold_required_respawn_dungeon { get; set; }
    public float respawn_probability { get; set; }
    public bool can_hide_after_spawn { get; set; }
    public float respawn_time { get; set; }

    // Loot and rewards (when killed)
    public int gold_min { get; set; }
    public int gold_max { get; set; }
    public float probability_drop_gold { get; set; }
    public List<ItemDrop> drops { get; set; } = new();

    // Messages and interactions
    public List<string> aggro_messages { get; set; } = new();
    public float aggro_message_probability { get; set; }
    public string? summon_message { get; set; }

    // Skills (for guards and hostile NPCs)
    public List<string> skill_ids { get; set; } = new();

    /// <summary>The rules the game rolls this NPC's level, name and look by each time it appears, or null when they are the NPC's own.</summary>
    public NpcRollData? rolled { get; set; }
}

/// <summary>
/// The values the game rolls for an NPC it copies into the world around players. The NPC's own level,
/// name, race and Health never reach the world, so a reader takes them from these rules instead.
/// </summary>
public sealed class NpcRollData
{
    /// <summary>The lowest level a copy can have.</summary>
    public int level_min { get; set; }
    /// <summary>The highest level a copy can have.</summary>
    public int level_max { get; set; }
    /// <summary>How many levels a copy can differ from the level of the player it appears for, or null when its level ignores the player.</summary>
    [Newtonsoft.Json.JsonProperty(NullValueHandling = Newtonsoft.Json.NullValueHandling.Include)]
    public int? player_level_offset { get; set; }
    /// <summary>Whether each copy gets a generated name instead of the NPC's own.</summary>
    public bool generated_name { get; set; }
    /// <summary>The NPCs whose look a copy takes, one of them at random.</summary>
    public List<string> look_npc_ids { get; set; } = new();
}
