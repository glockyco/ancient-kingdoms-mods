import type { Stored } from "#lib/types/stored.ts";
export interface Item {
  id: string;
  name: string;
  item_type: string;
  quality: number;
  level_required: number;
  class_required: string; // JSON array
  faction_required_to_buy: number;
  faction_required_tier_name: string | null;
  adventuring_level_needed: number;
  is_key: boolean;
  ignore_journal: boolean;
  is_chest_key: boolean;
  has_gather_quest: boolean;
  max_stack: number;
  buy_price: number;
  sell_price: number;
  primal_essence_value: number | null;
  buy_token_id: string | null;
  sellable: boolean;
  tradable: boolean;
  destroyable: boolean;
  is_quest_item: boolean;
  is_bestiary_drop: boolean;
  infinite_charges: boolean;
  cooldown: number;
  cooldown_category: string | null;
  icon_path: string;
  tooltip: string;
  tooltip_html: string;
  /** JSON array of stat fields whose value the tooltip states through a placeholder. */
  tooltip_stat_fields: string;
  slot: string | null;
  weapon_category: string | null;
  stats: string | null; // JSON
  is_costume: boolean;
  item_level: number;
  // Usage effects
  usage_health: number;
  usage_mana: number;
  usage_energy: number;
  usage_experience: number;
  usage_pet_health: number;
  // Buffs
  potion_buff_level: number;
  potion_buff_id: string | null;
  potion_buff_name: string | null;
  food_buff_level: number;
  food_buff_id: string | null;
  food_buff_name: string | null;
  food_type: string | null;
  potion_buff_allow_dungeon: boolean;
  food_buff_allow_dungeon: boolean;
  scroll_skill_allow_dungeon: boolean;
  relic_buff_allow_dungeon: boolean;
  // Book stat gains
  book_strength_gain: number;
  book_dexterity_gain: number;
  book_constitution_gain: number;
  book_intelligence_gain: number;
  book_wisdom_gain: number;
  book_charisma_gain: number;
  book_text: string | null;
  // Scroll
  scroll_skill_id: string | null;
  scroll_skill_name: string | null;
  // Equipment
  is_repair_kit: boolean;
  // Mount
  mount_speed: number;
  // Backpack
  backpack_slots: number;
  backpack_is_unique: boolean;
  // Travel
  travel_zone_id: number;
  travel_destination_x: number | null;
  travel_destination_y: number | null;
  travel_destination_z: number | null;
  travel_destination_name: string | null;
  // Chest-type items (random containers like "Random Gem 1")
  chest_rewards: string | null; // JSON
  chest_num_items: number;
  // Relic
  relic_buff_level: number;
  // Structure
  structure_price: number;
  // Weapon
  weapon_proc_effect_probability: number;
  weapon_proc_effect_id: string | null;
  weapon_proc_effect_name: string | null;
  weapon_proc_on_spell_cast: number;
  weapon_proc_on_direct_heal: number;
  weapon_delay: number;
  weapon_required_ammo_id: string | null;
  // Fragment
  fragment_amount_needed: number;
  fragment_result_item_id: string | null;
  fragment_result_item_name: string | null;
  // Luck tokens
  luck_token_zone_id: string | null;
  luck_token_zone_name: string | null;
  luck_token_role: "fatecharm" | "fragment" | null;
  luck_token_fragment_id: string | null;
  luck_token_fragment_name: string | null;
  luck_token_fragments_needed: number | null;
  // Treasure map (only image_location remains on item; other data in treasure_locations table)
  treasure_map_image_location: string | null;
  // Augment
  augment_armor_set_id: string | null;
  augment_armor_set_item_ids: string | null; // JSON
  augment_armor_set_members: string | null; // JSON
  augment_armor_set_name: string | null;
  augment_skill_bonuses: string | null; // JSON
  augment_skill_bonuses_with_names: string | null; // JSON
  augment_is_defensive: boolean | null;
  augment_next_quality_id: string | null;
  augment_attribute_bonuses: string | null; // JSON
  // Alchemy recipe (for recipe items)
  recipe_potion_learned_id: string | null;
  /** Name of the item the recipe teaches, read from that item. */
  recipe_potion_learned_name: string | null;
  alchemy_recipe_level_required: number | null;
  taught_by_recipe_id: string | null;
  taught_by_recipe_name: string | null;
  alchemy_exp: number;
  // Relic buff
  relic_buff_id: string | null;
  relic_buff_name: string | null;
  is_ornamentation_token: boolean;
}

export function itemFromRow(row: Stored<Item>): Item {
  return {
    ...row,
    is_key: Boolean(row.is_key),
    ignore_journal: Boolean(row.ignore_journal),
    is_chest_key: Boolean(row.is_chest_key),
    has_gather_quest: Boolean(row.has_gather_quest),
    sellable: Boolean(row.sellable),
    tradable: Boolean(row.tradable),
    destroyable: Boolean(row.destroyable),
    is_quest_item: Boolean(row.is_quest_item),
    is_bestiary_drop: Boolean(row.is_bestiary_drop),
    infinite_charges: Boolean(row.infinite_charges),
    is_costume: Boolean(row.is_costume),
    potion_buff_allow_dungeon: Boolean(row.potion_buff_allow_dungeon),
    food_buff_allow_dungeon: Boolean(row.food_buff_allow_dungeon),
    scroll_skill_allow_dungeon: Boolean(row.scroll_skill_allow_dungeon),
    relic_buff_allow_dungeon: Boolean(row.relic_buff_allow_dungeon),
    is_repair_kit: Boolean(row.is_repair_kit),
    backpack_is_unique: Boolean(row.backpack_is_unique),
    augment_is_defensive:
      row.augment_is_defensive === null
        ? null
        : Boolean(row.augment_is_defensive),
    is_ornamentation_token: Boolean(row.is_ornamentation_token),
  };
}

export const ITEM_DETAIL_SELECT = `SELECT i.*,
  (SELECT json_group_array(CASE WHEN r.withheld = 1 THEN 'withheld' WHEN r.unoffered_class_name IS NOT NULL THEN 'unoffered:' || r.unoffered_class_name ELSE r.class_id END)
   FROM item_class_requirements r WHERE r.item_id = i.id ORDER BY r.ordinal) AS class_required,
  (SELECT MIN(d.tier) FROM acquisition_recipe_details d
   WHERE d.display_kind = 'alchemy' AND (d.declared_result_item_id = i.id OR d.declared_result_item_id = i.recipe_potion_learned_id)) AS alchemy_recipe_level_required,
  (SELECT t.id FROM items t WHERE t.recipe_potion_learned_id = i.id ORDER BY t.name, t.id LIMIT 1) AS taught_by_recipe_id,
  (SELECT t.name FROM items t WHERE t.recipe_potion_learned_id = i.id ORDER BY t.name, t.id LIMIT 1) AS taught_by_recipe_name,
  (SELECT p.name FROM items p WHERE p.id = i.recipe_potion_learned_id) AS recipe_potion_learned_name,
  (SELECT MAX(d.experience) FROM acquisition_recipe_details d WHERE d.display_kind = 'alchemy' AND d.declared_result_item_id = i.id) AS alchemy_exp,
  (SELECT MAX(r.num_items) FROM item_pool_definitions p JOIN loot_chest_rules r ON r.pool_id = p.pool_id WHERE p.item_id = i.id) AS chest_num_items,
  (SELECT json_group_array(json_object('probability', e.probability, 'duplicate_group', e.duplicate_group, 'resolution', e.resolution))
   FROM item_pool_definitions p JOIN loot_pool_entries e ON e.pool_id = p.pool_id
   WHERE p.item_id = i.id AND p.role = 'portable_chest') AS chest_rewards
FROM items i`;
