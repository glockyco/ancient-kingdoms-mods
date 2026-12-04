#nullable disable

using System.Collections.Generic;
using Newtonsoft.Json;

namespace DataExporter.Models;

public class ItemData
{
    // === Base ScriptableItem fields (always present) ===
    public string id { get; set; }
    public string name { get; set; }
    public string item_type { get; set; }  // equipment/costume/potion/food/book/scroll/mount/backpack/travel/pack/random/chest/relic/monster_scroll/structure/weapon/augment/augment_upgrade/treasure_map/fragment/merge/recipe/ammo
    public string weapon_category { get; set; }
    public string slot { get; set; }
    public byte quality { get; set; }
    public int level_required { get; set; }
    public int item_level { get; set; }
    public List<string> class_required { get; set; } = new();
    public int faction_required_to_buy { get; set; }
    public float adventuring_level_needed { get; set; }
    public bool is_key { get; set; }
    public bool ignore_journal { get; set; }
    public bool is_chest_key { get; set; }
    public bool has_gather_quest { get; set; }

    // Economy
    public int max_stack { get; set; }
    public long buy_price { get; set; }
    public long sell_price { get; set; }
    [JsonProperty(NullValueHandling = NullValueHandling.Include)]
    public int? primal_essence_value { get; set; }
    public string buy_token_id { get; set; }
    public bool sellable { get; set; }
    public bool tradable { get; set; }
    public bool destroyable { get; set; }
    public bool is_quest_item { get; set; }

    // UsableItem fields (when applicable)
    public bool infinite_charges { get; set; }
    public float cooldown { get; set; }
    public string cooldown_category { get; set; }

    public string icon_path { get; set; }
    public string tooltip { get; set; }
    public string comments { get; set; }

    // === EquipmentItem fields (when item_type = equipment) ===
    public ItemStats stats { get; set; }
    public bool is_costume { get; set; }

    // === PotionItem fields (when item_type = potion) ===
    public int usage_health { get; set; }
    public int usage_mana { get; set; }
    public int usage_energy { get; set; }
    public int usage_experience { get; set; }
    public int usage_pet_health { get; set; }
    public string potion_buff_id { get; set; }
    public int potion_buff_level { get; set; }

    // === FoodItem fields (when item_type = food) ===
    public string food_buff_id { get; set; }
    public string food_type { get; set; }
    public int food_buff_level { get; set; }

    // === BookItem fields (when item_type = book) ===
    public string book_text { get; set; }
    public int book_strength_gain { get; set; }
    public int book_dexterity_gain { get; set; }
    public int book_constitution_gain { get; set; }
    public int book_intelligence_gain { get; set; }
    public int book_wisdom_gain { get; set; }
    public int book_charisma_gain { get; set; }

    // === ScrollItem fields (when item_type = scroll) ===
    public string scroll_skill_id { get; set; }
    public bool is_repair_kit { get; set; }
    /// <summary>The scroll applies on use, without the cast and without cancelling the current cast.</summary>
    public bool scroll_instant_use { get; set; }

    // === MountItem fields (when item_type = mount) ===
    public float mount_speed { get; set; }

    // === BackpackItem fields (when item_type = backpack) ===
    public int backpack_slots { get; set; }
    public bool backpack_is_unique { get; set; }

    // === TravelItem fields (when item_type = travel) ===
    public int travel_zone_id { get; set; }
    public string travel_destination_name { get; set; }
    public Position travel_destination { get; set; }

    // === PackItem fields (when item_type = pack) ===
    public string pack_final_item_id { get; set; }
    public int pack_final_amount { get; set; }

    // === RandomItem fields (when item_type = random) ===
    public List<string> random_items { get; set; }

    // === ChestItem fields (when item_type = chest) ===
    public List<ItemDropChance> chest_rewards { get; set; }
    public int chest_num_items { get; set; }

    // === RelicItem fields (when item_type = relic) ===
    public string relic_buff_id { get; set; }
    public int relic_buff_level { get; set; }
    public bool is_ornamentation_token { get; set; }

    // === MonsterScrollItem fields (when item_type = monster_scroll) ===
    public List<SpawnedMonster> spawned_monsters { get; set; }

    // === CustomStructureItem fields (when item_type = structure) ===
    public long structure_price { get; set; }

    // === WeaponItem fields (when item_type = weapon) ===
    public string weapon_required_ammo_id { get; set; }
    public string weapon_proc_effect_id { get; set; }
    public float weapon_proc_effect_probability { get; set; }
    public bool weapon_proc_on_spell_cast { get; set; }
    /// <summary>With weapon_proc_on_spell_cast, the proc follows a direct heal instead of a damaging spell (WeaponItem.procOnDirectHeal).</summary>
    public bool weapon_proc_on_direct_heal { get; set; }
    public int weapon_delay { get; set; }
    /// <summary>Added to a pickaxe's mining success chance (WeaponItem.miningSuccessBonus).</summary>
    public float weapon_mining_success_bonus { get; set; }

    // === EquipmentItem fields (when the item is equipment) ===
    /// <summary>NPC repair gold per missing durability point; 0 uses the sell-price formula (EquipmentItem.repairGoldPerDurability).</summary>
    public int repair_gold_per_durability { get; set; }

    // === AugmentItem fields (when item_type = augment) ===
    public string augment_armor_set_name { get; set; }
    public List<string> augment_armor_set_item_ids { get; set; }
    public List<AugmentSkillBonus> augment_skill_bonuses { get; set; }
    public bool? augment_is_defensive { get; set; }  // true=Defensive (armor and shields), false=Offensive (every other equipment category), null=non-augment
    [JsonProperty(NullValueHandling = NullValueHandling.Include)]
    public string augment_next_quality_id { get; set; }

    // === TreasureMapItem fields (when item_type = treasure_map) ===
    public string treasure_map_reward_id { get; set; }
    public string treasure_map_image_location { get; set; }

    // === FragmentItem fields (when item_type = fragment) ===
    public int fragment_amount_needed { get; set; }
    public string fragment_result_item_id { get; set; }

    // === MergeItem fields (when item_type = merge) ===
    public List<string> merge_items_needed_ids { get; set; }
    public string merge_result_item_id { get; set; }

    // === RecipeItem fields (when item_type = recipe) ===
    public string recipe_potion_learned_id { get; set; }

    // === AmmoItem fields (when item_type = ammo) ===
    /// <summary>Damage type a readied arrow gives Archer Shot (AmmoItem.arrowElement); null for other items.</summary>
    public string ammo_damage_type { get; set; }
    /// <summary>Crafted from arrows at a Craft Station (AmmoItem.craftedArrow).</summary>
    public bool ammo_crafted_arrow { get; set; }
}

public class AugmentSkillBonus
{
    public string skill_id { get; set; }
    public int level_bonus { get; set; }
}

public class SpawnedMonster
{
    public string monster_id { get; set; }
    public int amount { get; set; }
    public float distance_multiplier { get; set; }
}

public class ItemDropChance
{
    public string item_id { get; set; }
    public float probability { get; set; }
    public bool scales_with_treasure_hunter { get; set; }
}

public class ItemStats
{
    // Attributes
    public int strength { get; set; }
    public int constitution { get; set; }
    public int dexterity { get; set; }
    public int charisma { get; set; }
    public int intelligence { get; set; }
    public int wisdom { get; set; }

    // Resources
    public int health_bonus { get; set; }
    public int hp_regen_bonus { get; set; }
    public int mana_bonus { get; set; }
    public int mana_regen_bonus { get; set; }
    public int energy_bonus { get; set; }

    // Combat
    public int damage { get; set; }
    public int magic_damage { get; set; }
    public int defense { get; set; }
    public int magic_resist { get; set; }

    // Resistances
    public int poison_resist { get; set; }
    public int fire_resist { get; set; }
    public int cold_resist { get; set; }
    public int disease_resist { get; set; }

    // Combat stats
    public float block_chance { get; set; }
    public float accuracy { get; set; }
    public float critical_chance { get; set; }
    public float critical_resist { get; set; }
    public float haste { get; set; }
    public float spell_haste { get; set; }
    public float speed_bonus { get; set; }

    // Equipment-specific
    public int max_durability { get; set; }
    public string augment_bonus_set { get; set; }
    public string augment_bonus_set_id { get; set; }
    public bool has_serenity { get; set; }
    public bool is_costume { get; set; }

    // Fear resistance
    public float resist_fear_chance { get; set; }
}
