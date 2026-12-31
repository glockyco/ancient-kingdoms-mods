-- Ancient Kingdoms Compendium - Database Schema
-- Design: Optimized for read performance with denormalized data

-- Enable foreign keys

-- =============================================================================
-- STAT VOCABULARY (runtime-exported names and numeric field mappings)
-- =============================================================================

CREATE TABLE stats (
    id TEXT PRIMARY KEY,
    sort_order INTEGER NOT NULL UNIQUE,
    name TEXT NOT NULL,
    name_key TEXT,
    item_name TEXT,
    item_label TEXT,
    weapon_item_name TEXT,
    override_reason TEXT,
    format TEXT NOT NULL CHECK (format IN ('integer', 'percent', 'decimal')),
    min_value REAL,
    max_value REAL,
    pool_id TEXT REFERENCES stats(id) DEFERRABLE INITIALLY DEFERRED,
    per_point_of TEXT NOT NULL
);

CREATE TABLE stat_fields (
    source TEXT NOT NULL CHECK (source IN ('item', 'skill', 'pet')),
    field TEXT NOT NULL,
    stat_id TEXT NOT NULL REFERENCES stats(id),
    modifier TEXT NOT NULL CHECK (
        modifier IN ('flat', 'percent', 'per_second', 'percent_of_max_per_second')
    ),
    curve TEXT CHECK (curve IN ('base', 'per_level')),
    PRIMARY KEY (source, field)
);

-- =============================================================================
-- FACTIONS (static data from static_data.json)
-- =============================================================================

CREATE TABLE factions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE reputation_tiers (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    min_value INTEGER,          -- NULL means negative infinity
    max_value INTEGER,          -- NULL means positive infinity
    is_hostile BOOLEAN DEFAULT 0
);

-- =============================================================================
-- VISUAL ASSETS (runtime-exported images copied into website/static/images)
-- =============================================================================

CREATE TABLE visual_assets (
    domain TEXT NOT NULL,              -- monster, npc, item, skill
    entity_id TEXT NOT NULL,
    kind TEXT NOT NULL,                -- primary, icon
    export_path TEXT NOT NULL,         -- original DataExporter path under exported-data/
    public_path TEXT NOT NULL,         -- website/static-relative path
    source_field TEXT NOT NULL,
    source_type TEXT NOT NULL,
    source_name TEXT,
    sprite_name TEXT,
    texture_name TEXT,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    PRIMARY KEY (domain, entity_id, kind)
);

CREATE UNIQUE INDEX idx_visual_assets_public_path ON visual_assets(public_path);
CREATE INDEX idx_visual_assets_entity ON visual_assets(domain, entity_id);

-- =============================================================================
-- ZONES
-- =============================================================================

CREATE TABLE zones (
    id TEXT PRIMARY KEY,
    zone_id INTEGER NOT NULL UNIQUE,
    name TEXT NOT NULL,
    is_dungeon BOOLEAN DEFAULT 0,
    weather_type TEXT DEFAULT 'None',
    description TEXT DEFAULT '',
    level_min INTEGER,                 -- Min monster level (denormalized, NULL if no monsters)
    level_max INTEGER,                 -- Max monster level (denormalized, NULL if no monsters)
    level_median INTEGER,              -- Median monster level (denormalized, NULL if no monsters)
    discovery_exp INTEGER,             -- EXP granted when discovering this zone
    -- Denormalized bounds from entity positions (monsters, npcs, portals, etc.)
    bounds_min_x REAL,
    bounds_min_y REAL,
    bounds_max_x REAL,
    bounds_max_y REAL
);

CREATE INDEX idx_zones_zone_id ON zones(zone_id);
CREATE INDEX idx_zones_is_dungeon ON zones(is_dungeon);

-- =============================================================================
-- ACHIEVEMENTS
-- =============================================================================

CREATE TABLE achievements (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0,
    display_order INTEGER NOT NULL UNIQUE
);

CREATE INDEX idx_achievements_display_order ON achievements(display_order);

-- =============================================================================
-- PROFESSIONS
-- =============================================================================

CREATE TABLE professions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    category TEXT NOT NULL,             -- 'crafting', 'gathering', 'exploration', 'combat'
    icon_path TEXT,
    achievement_id TEXT NOT NULL REFERENCES achievements(id),
    max_level INTEGER DEFAULT 100,
    tracking_type TEXT NOT NULL,        -- 'float_level', 'count_based'
    tracking_denominator INTEGER        -- For count_based professions (e.g., 13 books, 38 zones)
);

CREATE INDEX idx_professions_category ON professions(category);

-- =============================================================================
-- CLASSES (Player Classes)
-- =============================================================================

CREATE TABLE classes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    primary_role TEXT NOT NULL,
    secondary_role TEXT,
    difficulty INTEGER NOT NULL,
    resource_type TEXT NOT NULL,         -- From classes_combat.json
    compatible_races TEXT NOT NULL       -- JSON array: ["human", "elf", "dwarf"]
);

-- =============================================================================
-- ARCHETYPE EQUIPMENT SLOTS
-- =============================================================================

CREATE TABLE equipment_slots (
    owner_type TEXT NOT NULL CHECK (owner_type IN ('player', 'mercenary')),
    owner_id TEXT NOT NULL,
    slot_index INTEGER NOT NULL CHECK (slot_index >= 0),
    accepted_category TEXT NOT NULL,
    PRIMARY KEY (owner_type, owner_id, slot_index)
);

CREATE INDEX idx_equipment_slots_owner ON equipment_slots(owner_type, owner_id);

-- =============================================================================
-- ADVENTURER'S GUIDE
-- =============================================================================

-- The in-game guide's articles, in English. The website maps each one to the
-- compendium section that covers it and makes its title searchable.
CREATE TABLE game_guide_articles (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL
);

-- =============================================================================
-- CHARACTER PROGRESSION
-- =============================================================================

CREATE TABLE progression_rules (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    max_level INTEGER NOT NULL CHECK (max_level >= 1),
    max_veteran_points INTEGER NOT NULL CHECK (max_veteran_points >= 0),
    attribute_points_per_veteran INTEGER NOT NULL CHECK (attribute_points_per_veteran >= 0),
    veteran_skill_points_per_veteran INTEGER NOT NULL CHECK (veteran_skill_points_per_veteran >= 0)
);

CREATE TABLE race_progression (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    strength INTEGER NOT NULL,
    constitution INTEGER NOT NULL,
    dexterity INTEGER NOT NULL,
    intelligence INTEGER NOT NULL,
    wisdom INTEGER NOT NULL,
    charisma INTEGER NOT NULL
);

CREATE TABLE class_level_progression (
    class_id TEXT NOT NULL REFERENCES classes(id),
    level INTEGER NOT NULL CHECK (level >= 1),
    strength INTEGER NOT NULL,
    constitution INTEGER NOT NULL,
    dexterity INTEGER NOT NULL,
    intelligence INTEGER NOT NULL,
    wisdom INTEGER NOT NULL,
    charisma INTEGER NOT NULL,
    PRIMARY KEY (class_id, level)
);

-- =============================================================================
-- LUCK TOKENS
-- =============================================================================

CREATE TABLE luck_tokens (
    zone_id TEXT PRIMARY KEY REFERENCES zones(id),
    zone_name TEXT NOT NULL,
    boss_luck_token_id TEXT REFERENCES items(id),
    fragment_token_id TEXT REFERENCES items(id),
    fragment_amount_needed INTEGER DEFAULT 0
);

-- =============================================================================
-- ALTARS (Forgotten Altar Events)
-- =============================================================================

CREATE TABLE altars (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,                     -- "forgotten" or "avatar"
    zone_id TEXT REFERENCES zones(id),
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    position_x REAL,
    position_y REAL,
    position_z REAL,
    min_level_required INTEGER DEFAULT 0,
    required_activation_item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    required_activation_item_withheld INTEGER NOT NULL DEFAULT 0 CHECK (required_activation_item_withheld IN (0,1)),
    required_activation_item_name TEXT,
    init_event_message TEXT,
    radius_event INTEGER DEFAULT 0,
    -- The event object, not the altar, is the centre of radius_event.
    event_position_x REAL,
    event_position_y REAL,
    event_position_z REAL,
    event_spawn_positions TEXT,             -- JSON: distinct [x, y] wave spawn points
    uses_veteran_scaling BOOLEAN DEFAULT 0,
    reward_common_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    reward_common_withheld INTEGER NOT NULL DEFAULT 0 CHECK (reward_common_withheld IN (0,1)),
    reward_common_name TEXT,
    reward_magic_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    reward_magic_withheld INTEGER NOT NULL DEFAULT 0 CHECK (reward_magic_withheld IN (0,1)),
    reward_magic_name TEXT,
    reward_epic_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    reward_epic_withheld INTEGER NOT NULL DEFAULT 0 CHECK (reward_epic_withheld IN (0,1)),
    reward_epic_name TEXT,
    reward_legendary_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    reward_legendary_withheld INTEGER NOT NULL DEFAULT 0 CHECK (reward_legendary_withheld IN (0,1)),
    reward_legendary_name TEXT,
    magic_reward_threshold INTEGER,
    epic_reward_threshold INTEGER,
    legendary_reward_threshold INTEGER,
    total_waves INTEGER DEFAULT 0,
    estimated_duration_seconds INTEGER DEFAULT 0,
    waves TEXT,                             -- JSON: full wave data with monsters
    keywords TEXT                           -- Words for the website search index
);

CREATE INDEX idx_altars_zone_id ON altars(zone_id);
CREATE INDEX idx_altars_sub_zone ON altars(sub_zone_id);
CREATE INDEX idx_altars_type ON altars(type);
CREATE INDEX idx_altars_min_level ON altars(min_level_required);

-- =============================================================================
-- TRIAL OF THE ANCIENTS (the main quest's timed fight)
-- =============================================================================

-- Kept apart from altars, because its monsters drop nothing.
-- Source: server-scripts/TrialAncientsEvent.cs:SummonMonsters — empties the drops and the gold of each monster.
CREATE TABLE ancients_trial (
    id TEXT PRIMARY KEY CHECK (id = 'trial_of_the_ancients'),
    zone_id TEXT NOT NULL REFERENCES zones(id),
    start_delay_seconds INTEGER NOT NULL CHECK (start_delay_seconds > 0),
    -- Replaces monster_variants.health_multiplier for these monsters.
    health_multiplier REAL NOT NULL CHECK (health_multiplier > 0)
);

-- wave_number starts at 0. Each time the wave's time runs out, the next wave starts if no
-- monster is alive. Otherwise the same wave spawns again.
CREATE TABLE ancients_trial_waves (
    trial_id TEXT NOT NULL REFERENCES ancients_trial(id),
    wave_number INTEGER NOT NULL CHECK (wave_number >= 0),
    seconds_to_complete INTEGER NOT NULL CHECK (seconds_to_complete > 0),
    PRIMARY KEY (trial_id, wave_number)
);

-- One row for each monster of a wave.
CREATE TABLE ancients_trial_monsters (
    trial_id TEXT NOT NULL REFERENCES ancients_trial(id),
    wave_number INTEGER NOT NULL CHECK (wave_number >= 0),
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    monster_id TEXT NOT NULL REFERENCES monsters(id),
    variant_id TEXT NOT NULL REFERENCES monster_variants(id),
    level INTEGER NOT NULL CHECK (level > 0),
    PRIMARY KEY (trial_id, wave_number, ordinal)
);

CREATE INDEX idx_ancients_trial_monsters_monster ON ancients_trial_monsters(monster_id);

-- =============================================================================
-- HOUSES (purchase locations)
-- =============================================================================

CREATE TABLE houses (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    -- The game applies player-specific modifiers on purchase, so this is the
    -- pre-modifier figure and must be labelled as a base price.
    -- Source: server-scripts/Housing.cs:OnTriggerEnter2D — CalculatePurchaseItemPrice(price_house, player)
    base_price INTEGER NOT NULL DEFAULT 0,
    -- Deliberately not a foreign key to factions(id). The game stores a display
    -- name here, not a normalized id, so exported values look like
    -- "Elven Kingdom". Preserve the exported value rather than inventing a join.
    -- Source: server-scripts/Housing.cs:faction_house — public string faction_house
    faction_id TEXT,
    faction_required REAL DEFAULT 0,
    zone_id TEXT REFERENCES zones(id),
    zone_name TEXT,
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    sub_zone_name TEXT,
    position_x REAL,
    position_y REAL,
    position_z REAL,
    keywords TEXT
);

CREATE INDEX idx_houses_zone ON houses(zone_id);
CREATE INDEX idx_houses_price ON houses(base_price);

-- One row per piece the house panel sells, in the panel's order. role is what the
-- placed piece does, and is NULL for decoration. A bed's row names the buff
-- resting in it grants.
-- Source: server-scripts/HousingManager.cs:strucItems; Structure.cs:isBed,isWardrobe;
-- Bookcase.cs:Bookcase; ChestHouse.cs:ChestHouse; Player.cs:AddSleepBuff.
CREATE TABLE house_furniture (
    item_id TEXT PRIMARY KEY REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL UNIQUE,
    role TEXT CHECK (role IN ('workstation', 'bed', 'wardrobe', 'bookcase', 'house_chest')),
    rest_buff_skill_id TEXT REFERENCES skills(id) DEFERRABLE INITIALLY DEFERRED,
    CHECK ((role IS 'bed') = (rest_buff_skill_id IS NOT NULL))
);


-- =============================================================================
-- VIRTUES
-- =============================================================================

-- Rules every virtue shares.
-- Source: server-scripts/VirtueText.cs:Entries — the rank 0 label.
-- Source: server-scripts/VirtueEncounters.cs:EscortPoints,ReturnPoints — points per escort and per return.
CREATE TABLE virtue_rules (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    rank_zero_label TEXT NOT NULL,
    escort_points INTEGER NOT NULL CHECK (escort_points > 0),
    return_points INTEGER NOT NULL CHECK (return_points > 0)
);

-- Source: server-scripts/VirtueRules.cs:Thresholds,HumilityMultiplier — the
-- points a rank starts at and the Humility blessing's defense multiplier.
CREATE TABLE virtue_rank_rules (
    rank INTEGER PRIMARY KEY CHECK (rank >= 0),
    points INTEGER NOT NULL CHECK (points >= 0),
    humility_multiplier REAL NOT NULL CHECK (humility_multiplier > 0)
);

CREATE TABLE virtues (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    summary TEXT NOT NULL,
    blessing_skill_id TEXT NOT NULL UNIQUE REFERENCES skills(id),
    -- The game's VirtueKind order, which its shrine window and guide follow.
    sort_order INTEGER NOT NULL UNIQUE
);

-- A rank's title is NULL at rank 0, which shows virtue_rules.rank_zero_label.
CREATE TABLE virtue_ranks (
    virtue_id TEXT NOT NULL REFERENCES virtues(id),
    rank INTEGER NOT NULL REFERENCES virtue_rank_rules(rank),
    title TEXT,
    effect TEXT NOT NULL,
    PRIMARY KEY (virtue_id, rank)
);

CREATE TABLE virtue_shrines (
    id TEXT PRIMARY KEY,
    virtue_id TEXT NOT NULL REFERENCES virtues(id),
    name TEXT NOT NULL,
    zone_id TEXT NOT NULL REFERENCES zones(id),
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    -- NULL where the zone's positions are suppressed.
    position_x REAL,
    position_y REAL,
    position_z REAL
);

CREATE INDEX idx_virtue_shrines_zone ON virtue_shrines(zone_id);
CREATE INDEX idx_virtue_shrines_virtue ON virtue_shrines(virtue_id);


-- =============================================================================
-- ITEMS
-- =============================================================================

CREATE TABLE items (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    item_type TEXT,                 -- weapon, armor, consumable, etc.
    quality INTEGER,                -- 0-5 (common to legendary)
    level_required INTEGER DEFAULT 0,
    faction_required_to_buy INTEGER DEFAULT 0,
    faction_required_tier_name TEXT,  -- Denormalized from reputation_tiers
    adventuring_level_needed REAL DEFAULT 0.0,
    is_key BOOLEAN DEFAULT 0,
    ignore_journal BOOLEAN DEFAULT 0,
    is_chest_key BOOLEAN DEFAULT 0,
    has_gather_quest BOOLEAN DEFAULT 0,
    max_stack INTEGER DEFAULT 1,
    buy_price INTEGER DEFAULT 0,
    sell_price INTEGER DEFAULT 0,
    primal_essence_value INTEGER,   -- Game-computed trade amount, NULL when the game refuses the item
    buy_token_id TEXT REFERENCES items(id),
    buy_token_withheld INTEGER NOT NULL DEFAULT 0 CHECK (buy_token_withheld IN (0,1)),
    sellable BOOLEAN DEFAULT 1,
    tradable BOOLEAN DEFAULT 1,
    destroyable BOOLEAN DEFAULT 1,
    is_quest_item BOOLEAN DEFAULT 0,
    is_bestiary_drop BOOLEAN DEFAULT 0,  -- Whether this item appears in monster bestiary UI
    infinite_charges BOOLEAN DEFAULT 0,
    cooldown REAL DEFAULT 0.0,
    cooldown_category TEXT,
    icon_path TEXT DEFAULT '',
    tooltip TEXT DEFAULT '',
    tooltip_html TEXT DEFAULT '',  -- Pre-rendered HTML tooltip
    tooltip_stat_fields TEXT NOT NULL DEFAULT '[]',  -- JSON: stat fields whose value tooltip_html states through a placeholder

    -- Equipment properties
    slot TEXT,
    weapon_category TEXT,
    stats TEXT,                     -- JSON object with equipment stats
    is_costume BOOLEAN DEFAULT 0,
    item_level INTEGER DEFAULT 0,   -- Exported from the game's item-level function

    -- Consumable properties
    usage_health INTEGER DEFAULT 0,
    usage_mana INTEGER DEFAULT 0,
    usage_energy INTEGER DEFAULT 0,
    usage_experience INTEGER DEFAULT 0,
    usage_pet_health INTEGER DEFAULT 0,
    potion_buff_level INTEGER DEFAULT 0,
    potion_buff_id TEXT REFERENCES skills(id),
    potion_buff_name TEXT,
    food_buff_level INTEGER DEFAULT 0,
    food_buff_id TEXT REFERENCES skills(id),
    food_buff_name TEXT,
    food_type TEXT,
    potion_buff_allow_dungeon BOOLEAN DEFAULT 1,
    food_buff_allow_dungeon BOOLEAN DEFAULT 1,
    scroll_skill_allow_dungeon BOOLEAN DEFAULT 1,
    relic_buff_allow_dungeon BOOLEAN DEFAULT 1,
    book_strength_gain INTEGER DEFAULT 0,
    book_dexterity_gain INTEGER DEFAULT 0,
    book_constitution_gain INTEGER DEFAULT 0,
    book_intelligence_gain INTEGER DEFAULT 0,
    book_wisdom_gain INTEGER DEFAULT 0,
    book_charisma_gain INTEGER DEFAULT 0,
    book_text TEXT,
    scroll_skill_id TEXT REFERENCES skills(id),
    scroll_skill_name TEXT,
    is_repair_kit BOOLEAN DEFAULT 0,
    scroll_instant_use BOOLEAN NOT NULL DEFAULT 0,  -- applies on use, without the 1-second scroll cast
    mount_speed REAL DEFAULT 0.0,
    backpack_slots INTEGER DEFAULT 0,
    backpack_is_unique BOOLEAN DEFAULT 0,
    travel_zone_id INTEGER REFERENCES zones(zone_id),
    travel_destination_x REAL,
    travel_destination_y REAL,
    travel_destination_z REAL,
    travel_destination_name TEXT,


    -- Additional item properties
    relic_buff_level INTEGER DEFAULT 0,
    structure_price INTEGER DEFAULT 0,
    weapon_proc_effect_probability REAL DEFAULT 0.0,
    weapon_proc_effect_id TEXT REFERENCES skills(id),
    weapon_proc_effect_name TEXT,
    weapon_proc_on_spell_cast INTEGER NOT NULL DEFAULT 0 CHECK (weapon_proc_on_spell_cast IN (0,1)),
    -- With weapon_proc_on_spell_cast, the proc follows a direct heal instead of a damaging spell.
    weapon_proc_on_direct_heal INTEGER NOT NULL DEFAULT 0 CHECK (weapon_proc_on_direct_heal IN (0,1)),
    weapon_delay INTEGER DEFAULT 0,
    weapon_mining_success_bonus REAL NOT NULL DEFAULT 0.0,
    -- Repair gold per missing durability point; 0 uses the sell-price formula.
    repair_gold_per_durability INTEGER NOT NULL DEFAULT 0,
    weapon_required_ammo_id TEXT REFERENCES items(id),
    weapon_required_ammo_withheld INTEGER NOT NULL DEFAULT 0 CHECK (weapon_required_ammo_withheld IN (0,1)),
    -- Damage type a readied arrow gives Archer Shot; NULL for non-ammo items. Source: server-scripts/AmmoItem.cs:arrowElement
    ammo_damage_type TEXT CHECK (ammo_damage_type IS NULL OR ammo_damage_type IN ('Physical','Magic','Poison','Fire','Cold','Disease')),
    -- Crafted from arrows at a Craft Station. Source: server-scripts/AmmoItem.cs:craftedArrow
    ammo_crafted_arrow INTEGER NOT NULL DEFAULT 0 CHECK (ammo_crafted_arrow IN (0,1)),
    fragment_amount_needed INTEGER DEFAULT 0,
    fragment_result_item_id TEXT REFERENCES items(id),
    fragment_result_item_withheld INTEGER NOT NULL DEFAULT 0 CHECK (fragment_result_item_withheld IN (0,1)),
    fragment_result_item_name TEXT,

    -- Luck token properties
    luck_token_zone_id TEXT,
    luck_token_zone_name TEXT,
    luck_token_role TEXT CHECK (luck_token_role IN ('fatecharm', 'fragment')),
    luck_token_fragment_id TEXT REFERENCES items(id),
    luck_token_fragment_name TEXT,
    luck_token_fragments_needed INTEGER,

    treasure_map_image_location TEXT,

    -- Optional augment/recipe properties
    augment_armor_set_id TEXT,        -- ID of the set bonus item (e.g., "cobalt_armor_bonus_set")
    augment_armor_set_item_ids TEXT,
    augment_armor_set_members TEXT,   -- JSON: [{"item_id": "cobalt_helmet", "item_name": "Cobalt Helmet"}, ...]
    augment_armor_set_name TEXT,
    augment_skill_bonuses TEXT,
    augment_skill_bonuses_with_names TEXT,  -- JSON: [{"skill_id": "combat_training", "skill_name": "Combat Training", "level_bonus": 2}, ...]
    augment_attribute_bonuses TEXT,   -- JSON: [{"stat_id": "strength", "bonus": 10}, ...]
    augment_is_defensive INTEGER,  -- NULL for non-augments; 1=Defensive (Head/Chest/Legs/Feet/Hands/Bracers/Belt/Shield), 0=Offensive (every other equipment category). Source: server-scripts/AugmentItem.cs:isDefensiveAugment; Utils.cs:defensiveEquipment
    augment_next_quality_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    recipe_potion_learned_id TEXT REFERENCES items(id),
    relic_buff_id TEXT REFERENCES skills(id),
    relic_buff_name TEXT,
    is_ornamentation_token BOOLEAN DEFAULT 0
);

CREATE INDEX idx_items_item_type ON items(item_type);
CREATE INDEX idx_items_slot ON items(slot);
CREATE INDEX idx_items_quality ON items(quality);
CREATE INDEX idx_items_level ON items(level_required);
CREATE INDEX idx_items_weapon_category ON items(weapon_category);

CREATE TABLE fish (
    item_id TEXT PRIMARY KEY REFERENCES items(id),
    is_trash BOOLEAN NOT NULL DEFAULT 0
);
CREATE INDEX idx_fish_trash ON fish(is_trash);



-- =============================================================================
-- SEASONS
-- =============================================================================

-- One row per seasonal event the game configures. The id is the game's season key.
-- The dates are constants in server-scripts/EnviromentSystem.cs:CheckSpecialEvents
-- and live with the website's season presentation.
CREATE TABLE seasons (
    id TEXT PRIMARY KEY,
    ordinal INTEGER NOT NULL UNIQUE,
    buff_skill_id TEXT NOT NULL REFERENCES skills(id) DEFERRABLE INITIALLY DEFERRED
);

-- =============================================================================
-- MONSTERS
-- =============================================================================

-- One row per monster name, with the values that are the same for all monsters of that name.
-- For the others, see monster_variants and monster_spawns.
-- Derived combat stats such as block chance come from
-- website/src/lib/utils/monster-stats.ts, which follows server-scripts/Combat.cs.
CREATE TABLE monsters (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    level_min INTEGER,              -- From monster_ranges (denormalized)
    level_max INTEGER,              -- From monster_ranges (denormalized)
    type_name TEXT,                 -- Humanoid, Beast, Undead, Elemental, etc.
    class_name TEXT,                -- specific class within type
    boss_fatecharm_id TEXT REFERENCES items(id),

    -- Classification flags
    is_boss BOOLEAN DEFAULT 0,
    is_world_boss BOOLEAN DEFAULT 0,
    is_elite BOOLEAN DEFAULT 0,
    is_fabled BOOLEAN DEFAULT 0,
    is_hunt BOOLEAN DEFAULT 0,
    is_dummy BOOLEAN DEFAULT 0,
    season TEXT REFERENCES seasons(id) DEFERRABLE INITIALLY DEFERRED,
    is_forgotten_altar_event BOOLEAN DEFAULT 0,

    -- Combat traits
    speed REAL DEFAULT 0.0,
    -- Combat.fearImmune: fear never lands. Bosses refuse fear regardless.
    fear_immune BOOLEAN NOT NULL DEFAULT 0,
    see_invisibility BOOLEAN DEFAULT 0,
    is_immune_debuffs BOOLEAN DEFAULT 0,
    flee_on_low_hp BOOLEAN DEFAULT 0,
    no_aggro_monster BOOLEAN DEFAULT 0,
    has_aura BOOLEAN DEFAULT 0,

    -- Spawning
    is_summonable BOOLEAN DEFAULT 0,
    does_respawn BOOLEAN DEFAULT 1,
    spawn_time_start INTEGER DEFAULT 0,
    spawn_time_end INTEGER DEFAULT 0,

    -- Messages
    aggro_message_probability REAL DEFAULT 0.0,
    summon_message TEXT DEFAULT '',

    -- Lore (boss-specific)
    lore_boss TEXT DEFAULT '',

    -- Search keywords (generated: boss/elite/hunt/creature based on flags)
    keywords TEXT
);

CREATE INDEX idx_monsters_type_name ON monsters(type_name);
CREATE INDEX idx_monsters_boss ON monsters(is_boss) WHERE is_boss = 1;
CREATE INDEX idx_monsters_elite ON monsters(is_elite) WHERE is_elite = 1;
CREATE INDEX idx_monsters_fabled ON monsters(is_fabled) WHERE is_fabled = 1;

-- Monsters with the same name can have different values here. Each set of values is one
-- row. For stats at a level, read monster_creatures.
CREATE TABLE monster_variants (
    id TEXT PRIMARY KEY,
    monster_id TEXT NOT NULL REFERENCES monsters(id),
    template_level INTEGER,         -- Only for the Spectral Goblet, which a boss copies from its prefab

    -- Stat scaling (LinearInt/LinearFloat: actual = base + per_level * (level - 1))
    health_base INTEGER DEFAULT 0,
    health_per_level INTEGER DEFAULT 0,
    health_multiplier REAL DEFAULT 1.0,
    health_regen_base INTEGER DEFAULT 0,
    damage_base INTEGER DEFAULT 0,
    damage_per_level INTEGER DEFAULT 0,
    magic_damage_base INTEGER DEFAULT 0,
    magic_damage_per_level INTEGER DEFAULT 0,
    defense_base INTEGER DEFAULT 0,
    defense_per_level INTEGER DEFAULT 0,
    magic_resist_base INTEGER DEFAULT 0,
    magic_resist_per_level INTEGER DEFAULT 0,
    poison_resist_base INTEGER DEFAULT 0,
    poison_resist_per_level INTEGER DEFAULT 0,
    fire_resist_base INTEGER DEFAULT 0,
    fire_resist_per_level INTEGER DEFAULT 0,
    cold_resist_base INTEGER DEFAULT 0,
    cold_resist_per_level INTEGER DEFAULT 0,
    disease_resist_base INTEGER DEFAULT 0,
    disease_resist_per_level INTEGER DEFAULT 0,
    block_chance_base REAL DEFAULT 0.0,
    block_chance_per_level REAL DEFAULT 0.0,
    critical_chance_base REAL DEFAULT 0.0,
    critical_chance_per_level REAL DEFAULT 0.0,
    accuracy_base REAL DEFAULT 0.0,
    accuracy_per_level REAL DEFAULT 0.0,

    mana_base INTEGER DEFAULT 0,
    mana_per_level INTEGER DEFAULT 0,

    -- Movement and detection
    aggro_range REAL DEFAULT 0.0,
    follow_distance REAL DEFAULT 0.0,

    -- Combat flags
    yell_friends BOOLEAN DEFAULT 0,

    -- Spawning and respawn
    death_time REAL NOT NULL,           -- Seconds the corpse stays before the respawn timer starts
    respawn_time REAL NOT NULL,         -- Seconds the respawn timer runs after the corpse time
    respawn_probability REAL NOT NULL,  -- Chance that the monster appears when the timer ends
    -- The monster that can spawn when this one dies, and its level
    on_death_variant_id TEXT REFERENCES monster_variants(id) DEFERRABLE INITIALLY DEFERRED,
    on_death_level INTEGER,
    on_death_probability REAL DEFAULT 0.0,

    -- Loot and rewards
    loot_pool_id TEXT REFERENCES loot_pools(id) DEFERRABLE INITIALLY DEFERRED,
    gold_min INTEGER,
    gold_max INTEGER,
    probability_drop_gold REAL DEFAULT 1.0,
    exp_multiplier REAL DEFAULT 1.0,

    -- Messages and interactions
    aggro_messages TEXT,            -- JSON array

    -- Faction changes
    improve_faction TEXT,           -- JSON array
    decrease_faction TEXT,          -- JSON array

    CHECK ((on_death_variant_id IS NULL) = (on_death_level IS NULL))
);

CREATE INDEX idx_monster_variants_monster ON monster_variants(monster_id);

-- =============================================================================
-- MONSTER SKILLS
-- =============================================================================
CREATE TABLE monster_variant_skills (
    variant_id TEXT NOT NULL REFERENCES monster_variants(id),
    skill_index INTEGER NOT NULL,   -- 0 = default attack, 1+ = special abilities
    skill_id TEXT NOT NULL REFERENCES skills(id),
    runtime_level INTEGER NOT NULL, -- Skill(ScriptableSkill) uses 1 when learn_default, otherwise 0
    PRIMARY KEY (variant_id, skill_index)
);

CREATE INDEX idx_monster_variant_skills_skill ON monster_variant_skills(skill_id);

-- =============================================================================
-- MONSTER SPAWNS (one row per spawn point)
-- =============================================================================
CREATE TABLE monster_spawns (
    id TEXT PRIMARY KEY,
    monster_id TEXT NOT NULL REFERENCES monsters(id),
    variant_id TEXT NOT NULL REFERENCES monster_variants(id),
    zone_id TEXT NOT NULL REFERENCES zones(id),
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    -- The game's zone number for this monster (Monster.idZone). Zone rules such as
    -- a dungeon's stranded adventurer select monsters by it, and some monsters
    -- carry a number other than the zone they stand in.
    loot_zone_number INTEGER,
    position_x REAL,
    position_y REAL,
    position_z REAL,
    level INTEGER,
    base_exp INTEGER,               -- Base EXP reward (before level scaling)
    move_distance REAL DEFAULT 0.0,
    is_patrolling BOOLEAN DEFAULT 0,
    patrol_waypoints TEXT           -- JSON array
);

CREATE INDEX idx_monster_spawns_monster ON monster_spawns(monster_id);
CREATE INDEX idx_monster_spawns_zone ON monster_spawns(zone_id);
CREATE INDEX idx_monster_spawns_sub_zone ON monster_spawns(sub_zone_id);

-- Monsters that altars, skills, deaths or bosses spawn, with their levels. For an altar
-- wave this is the base level. The game raises it with the level of the player who starts
-- a Forgotten Altar.
CREATE TABLE monster_summons (
    monster_id TEXT NOT NULL REFERENCES monsters(id),
    variant_id TEXT NOT NULL REFERENCES monster_variants(id),
    source TEXT NOT NULL CHECK (source IN ('altar', 'skill', 'death', 'boss')),
    level INTEGER,
    base_exp INTEGER,               -- Base EXP reward (before level scaling)
    PRIMARY KEY (variant_id, source, level)
);

CREATE INDEX idx_monster_summons_monster ON monster_summons(monster_id);

-- Every placed or summoned monster with its variant's values and its stats at its level.
-- Source: server-scripts/LinearInt.cs:Get — baseValue + bonusPerLevel * (level - 1).
-- Source: server-scripts/Health.cs:MaxBeforeRealmScaling — the multiplier applies to the value at the level.
-- Source: server-scripts/Combat.cs:accuracy,criticalChance,blockChance — the limits, and 0.0001 block chance for each point of defense.
CREATE VIEW monster_creatures AS
SELECT
    c.spawn_id, c.source, c.monster_id, c.variant_id, c.zone_id, c.level, c.base_exp,
    CAST(ROUND((v.health_base + v.health_per_level * (c.level - 1)) * v.health_multiplier) AS INTEGER) AS health,
    v.mana_base + v.mana_per_level * (c.level - 1) AS mana,
    v.damage_base + v.damage_per_level * (c.level - 1) AS damage,
    v.magic_damage_base + v.magic_damage_per_level * (c.level - 1) AS magic_damage,
    MAX(0, v.defense_base + v.defense_per_level * (c.level - 1)) AS defense,
    MAX(0, v.magic_resist_base + v.magic_resist_per_level * (c.level - 1)) AS magic_resist,
    MAX(0, v.poison_resist_base + v.poison_resist_per_level * (c.level - 1)) AS poison_resist,
    MAX(0, v.fire_resist_base + v.fire_resist_per_level * (c.level - 1)) AS fire_resist,
    MAX(0, v.cold_resist_base + v.cold_resist_per_level * (c.level - 1)) AS cold_resist,
    MAX(0, v.disease_resist_base + v.disease_resist_per_level * (c.level - 1)) AS disease_resist,
    MIN(1.0, MAX(-0.5, v.accuracy_base + v.accuracy_per_level * (c.level - 1))) AS accuracy,
    MIN(0.7, MAX(0.0, v.critical_chance_base + v.critical_chance_per_level * (c.level - 1))) AS critical_chance,
    MIN(0.8, MAX(0.0, v.block_chance_base + v.block_chance_per_level * (c.level - 1)
        + MAX(0, v.defense_base + v.defense_per_level * (c.level - 1)) * 0.0001)) AS block_chance,
    v.health_regen_base, v.aggro_range, v.follow_distance, v.yell_friends,
    v.death_time, v.respawn_time, v.respawn_probability,
    v.on_death_variant_id, v.on_death_level, v.on_death_probability,
    v.loot_pool_id, v.gold_min, v.gold_max, v.probability_drop_gold, v.exp_multiplier,
    v.aggro_messages, v.improve_faction, v.decrease_faction
FROM (
    SELECT id AS spawn_id, 'spawn' AS source, monster_id, variant_id, zone_id, level, base_exp FROM monster_spawns
    UNION ALL
    SELECT NULL, source, monster_id, variant_id, NULL, level, base_exp FROM monster_summons
) c
JOIN monster_variants v ON v.id = c.variant_id;

-- The skills of each monster, with the number of spawns that have each skill.
CREATE VIEW monster_skills AS
SELECT v.monster_id, vs.skill_index, vs.skill_id, vs.runtime_level, COUNT(s.id) AS spawn_count
FROM monster_variant_skills vs
JOIN monster_variants v ON v.id = vs.variant_id
LEFT JOIN monster_spawns s ON s.monster_id = v.monster_id AND s.variant_id = v.id
GROUP BY v.monster_id, vs.skill_index, vs.skill_id;

-- The rows that a monster's page and the lists describe: its spawns and altar waves. For a
-- monster with neither, the rows from skills, deaths and bosses.
CREATE VIEW monster_encounters AS
SELECT * FROM monster_creatures c
WHERE c.source IN ('spawn', 'altar')
   OR (NOT EXISTS (SELECT 1 FROM monster_spawns s WHERE s.monster_id = c.monster_id)
       AND NOT EXISTS (SELECT 1 FROM monster_summons a WHERE a.monster_id = c.monster_id AND a.source = 'altar'));

-- The lowest and highest values in monster_encounters.
CREATE VIEW monster_ranges AS
SELECT
    monster_id,
    MIN(level) AS level_min, MAX(level) AS level_max,
    MIN(base_exp) AS base_exp_min, MAX(base_exp) AS base_exp_max,
    MIN(health) AS health_min, MAX(health) AS health_max,
    MIN(mana) AS mana_min, MAX(mana) AS mana_max,
    MIN(damage) AS damage_min, MAX(damage) AS damage_max,
    MIN(magic_damage) AS magic_damage_min, MAX(magic_damage) AS magic_damage_max,
    MIN(defense) AS defense_min, MAX(defense) AS defense_max,
    MIN(magic_resist) AS magic_resist_min, MAX(magic_resist) AS magic_resist_max,
    MIN(poison_resist) AS poison_resist_min, MAX(poison_resist) AS poison_resist_max,
    MIN(fire_resist) AS fire_resist_min, MAX(fire_resist) AS fire_resist_max,
    MIN(cold_resist) AS cold_resist_min, MAX(cold_resist) AS cold_resist_max,
    MIN(disease_resist) AS disease_resist_min, MAX(disease_resist) AS disease_resist_max,
    MIN(accuracy) AS accuracy_min, MAX(accuracy) AS accuracy_max,
    MIN(critical_chance) AS critical_chance_min, MAX(critical_chance) AS critical_chance_max,
    MIN(block_chance) AS block_chance_min, MAX(block_chance) AS block_chance_max
FROM monster_encounters
GROUP BY monster_id;

-- =============================================================================
-- SUMMON TRIGGERS
-- =============================================================================

CREATE TABLE summon_triggers (
    id TEXT PRIMARY KEY,
    summoned_entity_type TEXT NOT NULL CHECK (summoned_entity_type IN ('Monster','Npc')),
    summoned_entity_id TEXT NOT NULL,      -- References monsters(id) or npcs(id)
    summoned_entity_name TEXT NOT NULL,
    summoned_monster_spawn_id TEXT REFERENCES monster_spawns(id) DEFERRABLE INITIALLY DEFERRED,
    summoned_npc_spawn_id TEXT REFERENCES npc_spawns(id) DEFERRABLE INITIALLY DEFERRED,
    summoned_target_withheld INTEGER NOT NULL DEFAULT 0 CHECK (summoned_target_withheld IN (0,1)),
    summon_message TEXT DEFAULT '',
    spawn_position_x REAL,
    spawn_position_y REAL,
    spawn_position_z REAL,
    zone_id TEXT REFERENCES zones(id),
    -- The placed summon's own values; a trigger only counts a summonable entity as dead.
    summoned_is_summonable BOOLEAN NOT NULL,
    summoned_respawn_time REAL NOT NULL,
    summoned_respawn_probability REAL NOT NULL,
    summoned_death_time REAL, -- NULL for an Npc, whose corpse time is a code constant
    CHECK (
        (summoned_target_withheld=1 AND summoned_monster_spawn_id IS NULL AND summoned_npc_spawn_id IS NULL)
        OR (summoned_target_withheld=0 AND (
            (summoned_entity_type='Monster' AND summoned_monster_spawn_id IS NOT NULL AND summoned_npc_spawn_id IS NULL)
            OR (summoned_entity_type='Npc' AND summoned_npc_spawn_id IS NOT NULL AND summoned_monster_spawn_id IS NULL)
        ))
    )
);

CREATE INDEX idx_summon_triggers_zone ON summon_triggers(zone_id);
CREATE INDEX idx_summon_triggers_entity ON summon_triggers(summoned_entity_id);

-- Ordered current-instance guards. A withheld guard remains an unknown operand.
CREATE TABLE summon_trigger_placeholders (
    id TEXT PRIMARY KEY,
    trigger_id TEXT NOT NULL REFERENCES summon_triggers(id) DEFERRABLE INITIALLY DEFERRED,
    spawn_id TEXT REFERENCES monster_spawns(id) DEFERRABLE INITIALLY DEFERRED,
    placeholder_order INTEGER NOT NULL CHECK (placeholder_order >= 0),
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (trigger_id,placeholder_order),
    CHECK ((spawn_id IS NOT NULL AND withheld=0) OR (spawn_id IS NULL AND withheld=1))
);

CREATE INDEX idx_summon_placeholders_trigger ON summon_trigger_placeholders(trigger_id);
CREATE INDEX idx_summon_placeholders_spawn ON summon_trigger_placeholders(spawn_id);

-- =============================================================================
-- REGIONAL EVENTS (Dynamic Events)
-- =============================================================================

-- The server's Dynamic Events settings. Schedules, goals and the gold and experience rewards are code.
CREATE TABLE regional_event_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    enabled BOOLEAN NOT NULL,
    activity_duration_minutes REAL NOT NULL,
    prosperity_duration_minutes REAL NOT NULL
);

CREATE TABLE regional_invasions (
    id TEXT PRIMARY KEY,
    city TEXT NOT NULL,                     -- RegionalInvasionCity member, such as 'Elven'
    city_name TEXT NOT NULL,
    zone_id TEXT NOT NULL REFERENCES zones(id),
    health_multiplier REAL NOT NULL,
    minimum_level INTEGER NOT NULL,
    maximum_level INTEGER NOT NULL CHECK (maximum_level >= minimum_level),
    -- Standing each player who earns the defense reward gains with this faction, before the
    -- Honesty blessing. NULL and 0 when the invasion grants none.
    reward_faction_id TEXT REFERENCES factions(id),
    faction_reward INTEGER NOT NULL DEFAULT 0 CHECK (faction_reward >= 0),
    CHECK ((reward_faction_id IS NULL) = (faction_reward = 0))
);

-- Attackers in the order the waves cycle through them.
CREATE TABLE regional_invasion_attackers (
    invasion_id TEXT NOT NULL REFERENCES regional_invasions(id),
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    monster_id TEXT NOT NULL REFERENCES monsters(id),
    PRIMARY KEY (invasion_id, ordinal)
);

CREATE INDEX idx_regional_invasion_attackers_monster ON regional_invasion_attackers(monster_id);

-- What each event region can host besides herb, ore and invasion requests, as the
-- game's own discovery finds it. Herb, ore and invasion availability are code rules.
CREATE TABLE regional_event_regions (
    zone_id TEXT PRIMARY KEY REFERENCES zones(id),
    fishing BOOLEAN NOT NULL,
    cooking_city TEXT,                      -- RegionalInvasionCity member whose ovens host the cooking request
    cooking_animal TEXT,                    -- the animal whose meat a dish must contain
    CHECK ((cooking_city IS NULL) = (cooking_animal IS NULL))
);

-- Ingredients the game counts as the cooking request's meat.
CREATE TABLE regional_event_cooking_meats (
    region_zone_id TEXT NOT NULL REFERENCES regional_event_regions(zone_id),
    item_id TEXT NOT NULL REFERENCES items(id),
    PRIMARY KEY (region_zone_id, item_id)
);

CREATE INDEX idx_regional_event_cooking_meats_item ON regional_event_cooking_meats(item_id);

-- Dishes that count for the cooking request: made from the meat, directly or through another dish.
CREATE TABLE regional_event_cooking_dishes (
    region_zone_id TEXT NOT NULL REFERENCES regional_event_regions(zone_id),
    item_id TEXT NOT NULL REFERENCES items(id),
    PRIMARY KEY (region_zone_id, item_id)
);

CREATE INDEX idx_regional_event_cooking_dishes_item ON regional_event_cooking_dishes(item_id);

-- Animals a hunting request can ask for, up to the most players whose goal they still meet.
CREATE TABLE regional_event_hunt_targets (
    region_zone_id TEXT NOT NULL REFERENCES regional_event_regions(zone_id),
    monster_id TEXT NOT NULL REFERENCES monsters(id),
    max_players INTEGER NOT NULL CHECK (max_players BETWEEN 1 AND 5),
    PRIMARY KEY (region_zone_id, monster_id)
);

CREATE INDEX idx_regional_event_hunt_targets_monster ON regional_event_hunt_targets(monster_id);

-- Dungeons whose kills count as their region's for Prosperity.
CREATE TABLE regional_event_dungeons (
    dungeon_zone_id TEXT PRIMARY KEY REFERENCES zones(id),
    region_zone_id TEXT NOT NULL REFERENCES regional_event_regions(zone_id)
);

CREATE INDEX idx_regional_event_dungeons_region ON regional_event_dungeons(region_zone_id);

-- =============================================================================
-- NPCS
-- =============================================================================

CREATE TABLE npcs (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    faction TEXT REFERENCES factions(name),
    race TEXT,

    -- Roles as JSON object
    roles TEXT,                     -- JSON object

    -- Race a mercenary recruiter always hires ('' when unset)
    preferred_mercenary_race TEXT DEFAULT '',


    -- Base stats
    level INTEGER DEFAULT 1,
    mana INTEGER DEFAULT 0,

    -- Combat stats (calculated at base level)
    damage INTEGER DEFAULT 0,
    magic_damage INTEGER DEFAULT 0,
    defense INTEGER DEFAULT 0,
    magic_resist INTEGER DEFAULT 0,
    poison_resist INTEGER DEFAULT 0,
    fire_resist INTEGER DEFAULT 0,
    cold_resist INTEGER DEFAULT 0,
    disease_resist INTEGER DEFAULT 0,
    block_chance REAL DEFAULT 0.0,
    critical_chance REAL DEFAULT 0.0,
    accuracy REAL DEFAULT 0.0,

    -- Stat scaling (LinearInt: actual = base + bonus_per_level * (level - 1))
    -- Set only for an NPC without a spawn. For the others, see npc_spawns.
    health_base INTEGER,
    health_per_level INTEGER,
    improve_faction TEXT,           -- JSON array, when killed
    decrease_faction TEXT,          -- JSON array, when killed
    welcome_messages TEXT,          -- JSON array
    shout_messages TEXT,            -- JSON array
    mana_base INTEGER DEFAULT 0,
    mana_per_level INTEGER DEFAULT 0,
    damage_base INTEGER DEFAULT 0,
    damage_per_level INTEGER DEFAULT 0,
    magic_damage_base INTEGER DEFAULT 0,
    magic_damage_per_level INTEGER DEFAULT 0,
    defense_base INTEGER DEFAULT 0,
    defense_per_level INTEGER DEFAULT 0,
    magic_resist_base INTEGER DEFAULT 0,
    magic_resist_per_level INTEGER DEFAULT 0,
    poison_resist_base INTEGER DEFAULT 0,
    poison_resist_per_level INTEGER DEFAULT 0,
    fire_resist_base INTEGER DEFAULT 0,
    fire_resist_per_level INTEGER DEFAULT 0,
    cold_resist_base INTEGER DEFAULT 0,
    cold_resist_per_level INTEGER DEFAULT 0,
    disease_resist_base INTEGER DEFAULT 0,
    disease_resist_per_level INTEGER DEFAULT 0,
    block_chance_base REAL DEFAULT 0.0,
    block_chance_per_level REAL DEFAULT 0.0,
    critical_chance_base REAL DEFAULT 0.0,
    critical_chance_per_level REAL DEFAULT 0.0,
    accuracy_base REAL DEFAULT 0.0,
    accuracy_per_level REAL DEFAULT 0.0,

    -- Combat flags
    invincible BOOLEAN DEFAULT 0,
    see_invisibility BOOLEAN DEFAULT 0,
    is_summonable BOOLEAN DEFAULT 0,
    flee_on_low_hp BOOLEAN DEFAULT 0,
    season TEXT REFERENCES seasons(id) DEFERRABLE INITIALLY DEFERRED,
    is_notable BOOLEAN DEFAULT 0,

    -- Respawn and behavior
    -- Note: respawn_dungeon_id = 100 is special "World Bosses" case, not a real zone
    respawn_dungeon_id INTEGER DEFAULT 0,
    gold_required_respawn_dungeon INTEGER DEFAULT 0,
    respawn_probability REAL DEFAULT 1.0,
    respawn_time REAL DEFAULT 600.0,

    -- Combat/loot
    gold_min INTEGER DEFAULT 0,
    gold_max INTEGER DEFAULT 0,
    probability_drop_gold REAL DEFAULT 0.25,
    drops TEXT,                     -- JSON array

    -- Messages
    aggro_messages TEXT,            -- JSON array
    aggro_message_probability REAL DEFAULT 0.0,
    summon_message TEXT DEFAULT '',

    -- The level range the game rolls each copy of an ambient NPC in, and how many
    -- levels a copy can differ from the player it appears for. NULL for an NPC
    -- whose level is its own, and an offset of NULL when the roll ignores the player.
    rolled_level_min INTEGER CHECK (rolled_level_min >= 1),
    rolled_level_max INTEGER CHECK (rolled_level_max >= rolled_level_min),
    rolled_player_level_offset INTEGER CHECK (rolled_player_level_offset >= 0),
    -- Whether each copy gets a generated name instead of the NPC's own
    generated_name BOOLEAN NOT NULL DEFAULT 0,

    -- Search keywords (generated: service types from roles JSON)
    keywords TEXT,

    CHECK ((rolled_level_min IS NULL) = (rolled_level_max IS NULL)),
    CHECK (rolled_level_min IS NOT NULL OR rolled_player_level_offset IS NULL)
);

-- The NPCs whose look a copy of an ambient NPC takes, one of them at random.
CREATE TABLE npc_looks (
    npc_id TEXT NOT NULL REFERENCES npcs(id) DEFERRABLE INITIALLY DEFERRED,
    look_npc_id TEXT NOT NULL REFERENCES npcs(id) DEFERRABLE INITIALLY DEFERRED,
    PRIMARY KEY (npc_id, look_npc_id)
);

-- =============================================================================
-- NPC SPAWNS
-- =============================================================================

CREATE TABLE npc_spawns (
    id TEXT PRIMARY KEY,
    npc_id TEXT NOT NULL REFERENCES npcs(id),
    zone_id TEXT NOT NULL REFERENCES zones(id),
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    health_base INTEGER NOT NULL DEFAULT 0,
    health_per_level INTEGER NOT NULL DEFAULT 0,
    improve_faction TEXT NOT NULL DEFAULT '[]',  -- JSON array, when killed
    decrease_faction TEXT NOT NULL DEFAULT '[]', -- JSON array, when killed
    welcome_messages TEXT NOT NULL DEFAULT '[]', -- JSON array
    shout_messages TEXT NOT NULL DEFAULT '[]', -- JSON array
    position_x REAL,
    position_y REAL,
    position_z REAL,
    origin_follow_position_x REAL DEFAULT 0.0,
    origin_follow_position_y REAL DEFAULT 0.0,
    origin_follow_position_z REAL DEFAULT 0.0,
    follow_distance REAL DEFAULT 30.0,
    move_distance REAL DEFAULT 0.0,
    patrol_waypoints TEXT,          -- JSON array
    role_bitmask INTEGER DEFAULT 0, -- Denormalized from npcs.roles for GPU filtering

    teleport_zone_id TEXT REFERENCES zones(id),
    teleport_destination_x REAL,
    teleport_destination_y REAL,
    teleport_destination_z REAL,
    teleport_price INTEGER DEFAULT 0
);

CREATE INDEX idx_npc_spawns_npc ON npc_spawns(npc_id);
CREATE INDEX idx_npc_spawns_zone ON npc_spawns(zone_id);
CREATE INDEX idx_npc_spawns_sub_zone ON npc_spawns(sub_zone_id);

-- =============================================================================
-- CHAMBERS OF CHAOS
-- =============================================================================
-- A procedural dungeon. Its rooms are generated per run, so nothing here has a
-- position or bounds. Seal of Chaos and Chaos Token are excluded items. The
-- definition keeps no reference to them: the private acquisition staging holds
-- them until normalization has turned them into redactable methods.

CREATE TABLE chambers_definitions (
    id TEXT PRIMARY KEY,
    zone_id TEXT NOT NULL REFERENCES zones(id),
    keeper_npc_id TEXT NOT NULL REFERENCES npcs(id),
    room_count INTEGER NOT NULL CHECK (room_count > 0),
    run_duration_seconds INTEGER NOT NULL CHECK (run_duration_seconds > 0),
    minimum_level INTEGER NOT NULL CHECK (minimum_level > 0),
    wave_count INTEGER NOT NULL CHECK (wave_count > 0),
    maximum_hunt_targets INTEGER NOT NULL CHECK (maximum_hunt_targets > 0),
    maximum_clear_targets INTEGER NOT NULL CHECK (maximum_clear_targets > 0),
    puzzle_penalty_guards INTEGER NOT NULL CHECK (puzzle_penalty_guards >= 0),
    combat_experience_multiplier INTEGER NOT NULL CHECK (combat_experience_multiplier > 0),
    final_trial TEXT NOT NULL
);

-- The monsters the game's configuration allows in a run. Their ordinary world
-- stats and drops stay world facts.
CREATE TABLE chambers_pool_monsters (
    id TEXT PRIMARY KEY,
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    monster_id TEXT NOT NULL REFERENCES monsters(id),
    UNIQUE (definition_id, ordinal),
    UNIQUE (definition_id, monster_id)
);

-- The monsters whose drop table holds the run's entry item, with the chance each
-- drops it. The item stays excluded, so the row names only the monster.
CREATE TABLE chambers_entry_item_droppers (
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    monster_id TEXT NOT NULL REFERENCES monsters(id),
    chance REAL NOT NULL CHECK (chance > 0 AND chance <= 1),
    PRIMARY KEY (definition_id, monster_id)
);

CREATE TABLE chambers_encounter_groups (
    id TEXT PRIMARY KEY,
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    name TEXT NOT NULL,
    guards_monster_id TEXT NOT NULL REFERENCES monsters(id),
    -- NULL when the group has guards and no support monster.
    support_monster_id TEXT REFERENCES monsters(id),
    UNIQUE (definition_id, ordinal)
);

-- The trials the first two chambers draw from, with repeats as the game lists them.
CREATE TABLE chambers_trial_bag (
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    trial_kind TEXT NOT NULL,
    PRIMARY KEY (definition_id, ordinal)
);

-- The inputs the rule tables cover. An input outside its domain is refused, and
-- never answered from the nearest row.
--   player_level        entry level and the level at the guardian's death
--   veteran_points      total veteran points
--   enemy_level         every level an enemy can have
--   room_index          zero-based chamber index
CREATE TABLE chambers_rule_domains (
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    domain TEXT NOT NULL CHECK (domain IN ('player_level','veteran_points','enemy_level','room_index')),
    value INTEGER NOT NULL,
    PRIMARY KEY (definition_id, domain, value)
);

CREATE TABLE chambers_completion_experience (
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    level INTEGER NOT NULL,
    experience INTEGER NOT NULL CHECK (experience >= 0),
    PRIMARY KEY (definition_id, level)
);

CREATE TABLE chambers_veteran_level_bonuses (
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    veteran_points INTEGER NOT NULL,
    bonus INTEGER NOT NULL CHECK (bonus >= 0),
    PRIMARY KEY (definition_id, veteran_points)
);

-- Enemy level is the player's level plus a weighted offset. A guardian uses only
-- the offsets flagged for it.
CREATE TABLE chambers_enemy_level_offsets (
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    level_offset INTEGER NOT NULL,
    weight INTEGER NOT NULL CHECK (weight > 0),
    ordinary INTEGER NOT NULL CHECK (ordinary IN (0,1)),
    guardian INTEGER NOT NULL CHECK (guardian IN (0,1)),
    PRIMARY KEY (definition_id, level_offset)
);

-- Rounded Health and Power as the game calculates them. A room index starts at 0.
CREATE TABLE chambers_scaling (
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    enemy_level INTEGER NOT NULL,
    veteran_points INTEGER NOT NULL,
    room_index INTEGER NOT NULL,
    guardian INTEGER NOT NULL CHECK (guardian IN (0,1)),
    health INTEGER NOT NULL CHECK (health >= 0),
    power INTEGER NOT NULL CHECK (power >= 0),
    PRIMARY KEY (definition_id, enemy_level, veteran_points, room_index, guardian)
);

-- Guardian reward quantity bands. A NULL maximum has no upper bound. The
-- reward itself is an excluded item and lives in the acquisition methods.
CREATE TABLE chambers_reward_bands (
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    minimum_level INTEGER NOT NULL,
    maximum_level INTEGER,
    minimum_veteran_points INTEGER NOT NULL,
    maximum_veteran_points INTEGER,
    minimum_quantity INTEGER NOT NULL CHECK (minimum_quantity > 0),
    maximum_quantity INTEGER NOT NULL CHECK (maximum_quantity >= minimum_quantity),
    distribution TEXT NOT NULL CHECK (distribution IN ('uniform_integer')),
    PRIMARY KEY (definition_id, ordinal)
);

-- Challenge content is withheld by default. Every content column can be NULL
-- because the publication policy in redactions.toml decides which fields stay.
CREATE TABLE chambers_riddles (
    id TEXT PRIMARY KEY,
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    source_index INTEGER NOT NULL,
    question TEXT,
    choices TEXT,                   -- JSON array of strings
    correct_answer_index INTEGER
);

CREATE TABLE chambers_rune_puzzles (
    id TEXT PRIMARY KEY,
    definition_id TEXT NOT NULL REFERENCES chambers_definitions(id),
    source_id INTEGER NOT NULL,
    title TEXT,
    clue TEXT,
    rune_words TEXT,                -- JSON array of strings
    solution_order TEXT             -- JSON array of integers
);

CREATE INDEX idx_chambers_pool_monsters_monster ON chambers_pool_monsters(monster_id);

-- =============================================================================
-- QUESTS
-- =============================================================================

CREATE TABLE quests (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    quest_type TEXT NOT NULL,       -- kill, gather, gather_inventory, location, equip_item, alchemy
    display_type TEXT,              -- Denormalized: Kill, Gather, Deliver, Have, Talk, Find, Discover, Equip, Brew
    level_required INTEGER DEFAULT 0,
    level_recommended INTEGER DEFAULT 0,
    -- Total veteran points before the Adventurer offers this quest; 0 means no gate.
    veteran_level_recommended INTEGER NOT NULL DEFAULT 0,

    -- Flags
    is_main_quest BOOLEAN DEFAULT 0,
    is_epic_quest BOOLEAN DEFAULT 0,
    is_adventurer_quest BOOLEAN DEFAULT 0,
    is_repeatable BOOLEAN DEFAULT 0,
    reward_gold INTEGER NOT NULL DEFAULT 0,
    reward_experience INTEGER NOT NULL DEFAULT 0,


    -- UI
    tooltip TEXT,
    tooltip_complete TEXT,
    -- Pre-rendered HTML tooltips per class (JSON object: {"Warrior": "...", "Cleric": "...", etc.})
    tooltip_html TEXT,
    tooltip_complete_html TEXT,


    -- Other quest flags
    remove_items_on_complete BOOLEAN DEFAULT 0,
    is_find_npc_quest BOOLEAN DEFAULT 0,
    increase_alchemy_skill REAL DEFAULT 0.0
);

CREATE INDEX idx_quests_level ON quests(level_required);
CREATE INDEX idx_quests_type ON quests(quest_type);
CREATE INDEX idx_quests_main ON quests(is_main_quest) WHERE is_main_quest = 1;
CREATE INDEX idx_quests_epic ON quests(is_epic_quest) WHERE is_epic_quest = 1;
CREATE INDEX idx_quests_adventurer ON quests(is_adventurer_quest) WHERE is_adventurer_quest = 1;

-- =============================================================================
-- SKILLS
-- =============================================================================

CREATE TABLE skills (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    skill_type TEXT NOT NULL,
    tier INTEGER DEFAULT 0,
    max_level INTEGER DEFAULT 1,
    player_classes TEXT,             -- JSON array: ["cleric", "druid"] - classes that have this skill
    class_skill_positions TEXT,      -- JSON object: {"cleric": 12, "druid": 14}
    level_required INTEGER DEFAULT 0,
    required_skill_points INTEGER DEFAULT 1,
    required_spent_points INTEGER DEFAULT 0,
    level_requirement TEXT CHECK (level_requirement IS NULL OR json_valid(level_requirement)),
    skill_point_cost TEXT CHECK (skill_point_cost IS NULL OR json_valid(skill_point_cost)),
    required_weapon_category TEXT,
    required_weapon_category2 TEXT,

    -- Costs and timing (stored as JSON for SkillBonus: {"base_value": X, "bonus_per_level": Y})
    mana_cost TEXT,
    energy_cost TEXT,
    energy_cost_reduction REAL NOT NULL DEFAULT 0 CHECK (energy_cost_reduction BETWEEN 0 AND 1),
    cooldown TEXT,
    cast_time TEXT,
    cast_range TEXT,

    -- Flags
    learn_default BOOLEAN DEFAULT 0,
    allow_dungeon BOOLEAN DEFAULT 1,
    is_spell BOOLEAN DEFAULT 0,
    is_veteran BOOLEAN DEFAULT 0,
    is_mercenary_skill BOOLEAN DEFAULT 0,
    is_pet_skill BOOLEAN DEFAULT 0,
    -- Engine flag from ScriptableSkill.isScroll, true only when the skill
    -- is owned by a scroll cast scriptable. NOT a reliable "this skill can
    -- be cast from a scroll item" signal. Use granted_by_items entries
    -- with type = 'scroll' for that.
    is_scroll BOOLEAN DEFAULT 0,
    followup_default_attack BOOLEAN DEFAULT 0,

    -- UI
    tooltip_template TEXT,
    icon_path TEXT,
    skill_aggro_message TEXT,
    pet_id TEXT,                  -- References pets(id), loaded after skills

    -- Combat flags
    is_assassination_skill BOOLEAN DEFAULT 0,
    is_manaburn_skill BOOLEAN DEFAULT 0,
    base_skill BOOLEAN DEFAULT 0,
    break_armor_prob REAL DEFAULT 0.0,
    affects_random_target BOOLEAN DEFAULT 0,
    -- AreaDamageSkill.projectile is set: hits travel as projectiles without the caster's maximum Health threat.
    area_projectile BOOLEAN NOT NULL DEFAULT 0,
    area_object_size REAL DEFAULT 0.0,
    area_object_delay_damage REAL DEFAULT 0.0,
    area_objects_to_spawn INTEGER DEFAULT 0,
    -- ChanneledTargetDamageSkill damage pulses; 0 for a skill that is not channeled.
    channel_pulses INTEGER NOT NULL DEFAULT 0,
    -- FrontalProjectilesSkill projectiles in one cast; 0 for any other skill.
    number_projectiles INTEGER NOT NULL DEFAULT 0,

    -- Damage/Healing (stored as JSON for SkillBonusValue)
    damage TEXT,                    -- JSON: {"base_value": X, "bonus_per_level": Y}
    damage_percent TEXT,
    damage_type TEXT,
    damage_over_time_type TEXT,
    damage_shield_type TEXT,
    heals_health TEXT,
    heals_mana TEXT,
    lifetap_percent TEXT,
    aggro TEXT,

    -- Special mechanics
    is_balance_health BOOLEAN DEFAULT 0,
    is_resurrect_skill BOOLEAN DEFAULT 0,
    can_heal_self BOOLEAN DEFAULT 0,
    can_heal_others BOOLEAN DEFAULT 0,
    can_buff_self BOOLEAN DEFAULT 0,
    can_buff_others BOOLEAN DEFAULT 0,
    is_double_exp_spell BOOLEAN DEFAULT 0,
    -- TargetBuffSkill: a self-cast also buffs the caster's living combat pet in range.
    also_buff_active_pet BOOLEAN NOT NULL DEFAULT 0,
    -- TargetBuffSkill: a stance that lasts until it is used again or the player logs out.
    is_toggle_stance BOOLEAN NOT NULL DEFAULT 0,
    -- TargetBuffSkill: moves the caster's living mercenaries to the caster and applies no buff.
    is_call_heroes BOOLEAN NOT NULL DEFAULT 0,
    -- TargetBuffSkill: asks the target to confirm a new bind point and applies no buff.
    is_bind_spell BOOLEAN NOT NULL DEFAULT 0,

    -- Necromancer skill classes. health_cost_percent is the share of maximum Health
    -- that Blood Pact or Death Bloom spends (Death Bloom authors a flat value).
    is_necromancer_blood_pact BOOLEAN NOT NULL DEFAULT 0,
    is_necromancer_death_bloom BOOLEAN NOT NULL DEFAULT 0,
    is_necromancer_pet_buff BOOLEAN NOT NULL DEFAULT 0,
    is_necromancer_reaper_form BOOLEAN NOT NULL DEFAULT 0,
    health_cost_percent TEXT,
    mana_restored_percent TEXT,
    healing_percent TEXT,
    healing_percent_per_intelligence REAL NOT NULL DEFAULT 0.0,

    -- Paladin skill classes. conviction_cost is what the strengthened form spends.
    conviction_cost INTEGER NOT NULL DEFAULT 0,
    paladin_aura_kind TEXT,
    paladin_aura_strength TEXT,
    paladin_aura_percent_per_wisdom REAL NOT NULL DEFAULT 0.0,
    paladin_aura_empower_duration REAL NOT NULL DEFAULT 0.0,
    paladin_undead_damage_bonus REAL NOT NULL DEFAULT 0.0,
    paladin_beacon_healing_percent TEXT,
    paladin_guardian_reduction TEXT,
    -- Intercession's reduction of direct damage in percent. The empowered duration is
    -- what Conviction gives Intercession, or how long it empowers Last Sanctuary's auras.
    paladin_party_reduction TEXT,
    paladin_party_empowered_duration REAL NOT NULL DEFAULT 0.0,
    paladin_empowered_ward_per_wisdom REAL NOT NULL DEFAULT 0.0,
    -- Afterglow's reduction in percent and the most it takes off one hit.
    paladin_afterglow_reduction INTEGER NOT NULL DEFAULT 0,
    paladin_afterglow_hit_limit INTEGER NOT NULL DEFAULT 0,
    paladin_afterglow_hit_limit_per_wisdom INTEGER NOT NULL DEFAULT 0,
    paladin_sacrifice_share TEXT,
    paladin_devotion_bonus TEXT,
    stun_chance TEXT,
    stun_time TEXT,
    fear_chance TEXT,
    fear_time TEXT,
    knockback_chance TEXT,
    -- Flat travel distance for a knocked-back victim; not scaled by skill level.
    knockback_distance REAL DEFAULT 0.0,

    -- Buff/Debuff properties
    duration_base REAL DEFAULT 0.0,
    duration_per_level REAL DEFAULT 0.0,
    -- Seconds added at the highest rank only.
    max_rank_duration_bonus REAL NOT NULL DEFAULT 0.0,
    -- Ward capacity per point of the caster's buff attribute.
    ward_per_attribute REAL NOT NULL DEFAULT 0.0,
    remain_after_death BOOLEAN DEFAULT 0,
    buff_category TEXT,
    is_invisibility BOOLEAN DEFAULT 0,
    -- Whether the invisibility also hides the target from monsters that see invisibility.
    ignores_see_invisibility BOOLEAN DEFAULT 0,
    is_undead_illusion BOOLEAN DEFAULT 0,
    illusion_race TEXT,
    is_poison_debuff BOOLEAN DEFAULT 0,
    is_fire_debuff BOOLEAN DEFAULT 0,
    is_cold_debuff BOOLEAN DEFAULT 0,
    is_disease_debuff BOOLEAN DEFAULT 0,
    is_melee_debuff BOOLEAN DEFAULT 0,
    is_magic_debuff BOOLEAN DEFAULT 0,
    fixed_proc_power BOOLEAN DEFAULT 0,
    is_cleanse BOOLEAN DEFAULT 0,
    is_dispel BOOLEAN DEFAULT 0,
    is_mana_shield BOOLEAN DEFAULT 0,
    is_blindness BOOLEAN DEFAULT 0,
    is_only_for_magic_classes BOOLEAN DEFAULT 0,
    is_permanent BOOLEAN DEFAULT 0,
    prob_ignore_cleanse REAL DEFAULT 0.0,
    is_decrease_resists_skill BOOLEAN DEFAULT 0,
    is_aura BOOLEAN DEFAULT 0,
    is_teleport BOOLEAN DEFAULT 0,
    is_relic BOOLEAN DEFAULT 0,
    scales_with_charisma BOOLEAN DEFAULT 0,
    armor_penetration REAL NOT NULL DEFAULT 0 CHECK (armor_penetration BETWEEN 0 AND 1),
    spell_haste_charisma_multiplier REAL NOT NULL DEFAULT 1,
    mercenary_rank_bonuses TEXT,
    mercenary_spell_haste_rank_bonuses TEXT,
    charisma_power_bonus_multiplier REAL NOT NULL DEFAULT 1.0,
    damage_over_time_bonus_per_charisma_point REAL NOT NULL DEFAULT 0.0,
    scales_with_intelligence BOOLEAN NOT NULL DEFAULT 0,
    poison_disease_scales_with_intelligence BOOLEAN NOT NULL DEFAULT 0,
    damage_over_time_bonus_per_intelligence_point REAL NOT NULL DEFAULT 0.0,
    lifetap_healing_percent_bonus TEXT,
    is_bard_song BOOLEAN DEFAULT 0,
    is_bard_charm BOOLEAN DEFAULT 0,
    is_bard_final_cadence BOOLEAN DEFAULT 0,
    is_bard_virtuosity BOOLEAN DEFAULT 0,
    additional_damage_percent_per_song REAL DEFAULT 0.0,
    charmed_damage_percent TEXT,
    additional_active_bard_songs INTEGER DEFAULT 0,
    unlimited_active_bard_songs BOOLEAN DEFAULT 0,
    bard_song_duration_bonus_per_level REAL DEFAULT 0.0,
    extra_gather_item_chance REAL DEFAULT 0.0,
    food_and_drink_buff_duration_bonus_per_level REAL DEFAULT 0.0,
    damage_over_time_execute_bonus TEXT,

    -- Stat bonuses (all stored as JSON for SkillBonusValue)
    health_max_bonus TEXT,
    health_max_percent_bonus TEXT,
    mana_max_bonus TEXT,
    mana_max_percent_bonus TEXT,
    energy_max_bonus TEXT,
    damage_bonus TEXT,
    damage_percent_bonus TEXT,
    magic_damage_percent_bonus TEXT,
    magic_damage_bonus TEXT,
    defense_bonus TEXT,
    magic_resist_bonus TEXT,
    poison_resist_bonus TEXT,
    fire_resist_bonus TEXT,
    cold_resist_bonus TEXT,
    disease_resist_bonus TEXT,
    block_chance_bonus TEXT,
    accuracy_bonus TEXT,
    critical_chance_bonus TEXT,
    critical_resist_bonus TEXT,
    haste_bonus TEXT,
    spell_haste_bonus TEXT,
    health_percent_per_second_bonus TEXT,
    healing_per_second_bonus TEXT,
    mana_percent_per_second_bonus TEXT,
    mana_per_second_bonus TEXT,
    energy_percent_per_second_bonus TEXT,
    energy_per_second_bonus TEXT,
    speed_bonus TEXT,
    damage_shield TEXT,
    cooldown_reduction_percent TEXT,
    heal_on_hit_percent TEXT,
    strength_bonus TEXT,
    intelligence_bonus TEXT,
    dexterity_bonus TEXT,
    charisma_bonus TEXT,
    wisdom_bonus TEXT,
    constitution_bonus TEXT,
    ward_bonus TEXT,
    fear_resist_chance_bonus TEXT,
    fear_resist_chance_bonus_cap REAL NOT NULL DEFAULT 0,

    -- Special flags
    is_enrage BOOLEAN DEFAULT 0,
    -- PassiveSkill: a player's Attack Power bonus shrinks with the share of Rage left, and the
    -- Spell Power bonus with the share of Mana left.
    is_resource_depending BOOLEAN NOT NULL DEFAULT 0,
    is_familiar BOOLEAN DEFAULT 0,

    -- SummonSkillMonsters fields (skill_type = "summon_monsters", boss add-summoning)
    summoned_monster_id TEXT,              -- References monsters(id), no FK due to load order
    summoned_variant_id TEXT,              -- References monster_variants(id), no FK due to load order
    summoned_monster_level INTEGER,
    summon_count_per_cast INTEGER,        -- -1 = based on aggro count
    max_active_summons INTEGER,

    -- MercenarySummonSkill companion references, loaded before pets
    archer_pet_id TEXT,
    reaper_pet_id TEXT,

    -- Denormalized: Items that grant/trigger this skill (as JSON array)
    granted_by_items TEXT           -- JSON: [{"item_id": "scroll_fireball", "type": "scroll"}, {"item_id": "staff_of_flames", "type": "weapon_proc", "probability": 0.15}]
);

CREATE INDEX idx_skills_skill_type ON skills(skill_type);
CREATE INDEX idx_skills_tier ON skills(tier);
CREATE INDEX idx_skills_is_spell ON skills(is_spell) WHERE is_spell = 1;
CREATE INDEX idx_skills_is_veteran ON skills(is_veteran) WHERE is_veteran = 1;

-- =============================================================================
-- PORTALS
-- =============================================================================

CREATE TABLE portals (
    id TEXT PRIMARY KEY,
    from_zone_id TEXT REFERENCES zones(id),
    from_sub_zone_id TEXT REFERENCES zone_triggers(id),
    to_zone_id TEXT REFERENCES zones(id),
    to_sub_zone_id TEXT REFERENCES zone_triggers(id),
    position_x REAL,
    position_y REAL,
    position_z REAL,
    destination_x REAL,
    destination_y REAL,
    destination_z REAL,
    orientation_x REAL DEFAULT 0.0,
    orientation_y REAL DEFAULT 0.0,
    orientation_z REAL DEFAULT 0.0,
    required_item_id TEXT REFERENCES items(id),
    required_item_withheld INTEGER NOT NULL DEFAULT 0 CHECK (required_item_withheld IN (0,1)),
    requires_everyone_key BOOLEAN NOT NULL DEFAULT 0,
    need_monster_dead_spawn_id TEXT REFERENCES monster_spawns(id) DEFERRABLE INITIALLY DEFERRED,
    need_monster_dead_withheld INTEGER NOT NULL DEFAULT 0 CHECK (need_monster_dead_withheld IN (0,1)),
    destination_withheld INTEGER NOT NULL DEFAULT 0 CHECK (destination_withheld IN (0,1)),
    level_required INTEGER DEFAULT 0,
    item_level_required INTEGER DEFAULT 0,
    is_closed BOOLEAN DEFAULT 0,
    -- No page reads this column, and none may. The developer allows publishing Old Valorath
    -- except everything related to the riddles that open the Noble Halls.
    requires_lore_trial BOOLEAN NOT NULL DEFAULT 0,

    -- Search keywords (generated: "portal" + destination zone name)
    keywords TEXT
);

CREATE INDEX idx_portals_from_zone ON portals(from_zone_id);
CREATE INDEX idx_portals_from_sub_zone ON portals(from_sub_zone_id);
CREATE INDEX idx_portals_to_zone ON portals(to_zone_id);
CREATE INDEX idx_portals_to_sub_zone ON portals(to_sub_zone_id);

-- =============================================================================
-- TREASURE LOCATIONS (dig spots for treasure maps)
-- =============================================================================

CREATE TABLE treasure_locations (
    id TEXT PRIMARY KEY,
    zone_id TEXT REFERENCES zones(id),
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    position_x REAL,
    position_y REAL,
    position_z REAL,
    required_map_id TEXT REFERENCES items(id),
    required_map_withheld INTEGER NOT NULL DEFAULT 0 CHECK (required_map_withheld IN (0,1)),
    reward_id TEXT REFERENCES items(id)
);

CREATE INDEX idx_treasure_locations_zone ON treasure_locations(zone_id);
CREATE INDEX idx_treasure_locations_sub_zone ON treasure_locations(sub_zone_id);
CREATE INDEX idx_treasure_locations_map ON treasure_locations(required_map_id);

-- =============================================================================
-- ZONE TRIGGERS
-- =============================================================================

CREATE TABLE zone_triggers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    zone_id INTEGER NOT NULL REFERENCES zones(zone_id),
    discovery_exp INTEGER,             -- EXP granted for discovering this named area
    position_x REAL,
    position_y REAL,
    position_z REAL,
    bounds_min_x REAL,
    bounds_min_y REAL,
    bounds_max_x REAL,
    bounds_max_y REAL,
    environment_hazard_skill_id TEXT REFERENCES skills(id),
    -- A resist of this value against the hazard spares a player or mercenary. 0 spares nobody.
    -- Source: server-scripts/ZoneTrigger.cs:ActiveEnviromentHazard — compares the resist of the hazard's type.
    hazard_threshold INTEGER NOT NULL DEFAULT 0 CHECK (hazard_threshold >= 0)
);

CREATE INDEX idx_zone_triggers_zone ON zone_triggers(zone_id);

-- =============================================================================
-- TRAPS
-- =============================================================================

CREATE TABLE traps (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,

    -- Type discriminator: 'disarmable', 'dangerous_ground', 'wall_trap'
    type TEXT NOT NULL,

    -- Location
    zone_id TEXT NOT NULL REFERENCES zones(id),
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    position_x REAL,
    position_y REAL,
    position_z REAL,

    -- Debuff (disarmable, dangerous_ground) or damage (wall_trap) skill applied
    effect_skill_id TEXT REFERENCES skills(id),
    -- The weaker debuff that dangerous ground applies to a mercenary or combat pet instead.
    -- NULL when both take effect_skill_id, and for every other trap.
    -- Source: server-scripts/DangerousGround.cs:ActivateDangerousGround — uses effectTrapReduced for a Pet that is no familiar.
    companion_effect_skill_id TEXT REFERENCES skills(id),

    -- Local activation message shown by disarmable traps
    message TEXT,

    -- Teleport traps (disarmable, dangerous_ground) portal the player instead
    has_teleport BOOLEAN NOT NULL DEFAULT 0,
    teleport_zone_id TEXT REFERENCES zones(id),
    teleport_position_x REAL,
    teleport_position_y REAL,
    teleport_position_z REAL,
    teleport_orientation_x REAL,
    teleport_orientation_y REAL,
    teleport_orientation_z REAL,

    -- Wall traps only: seconds between shots
    fire_interval REAL,

    -- Area the trap covers, one closed ring per collider path in world coordinates
    area_paths TEXT,                        -- JSON: [[[x, y], ...], ...]

    keywords TEXT                           -- Words for the website search index
);

CREATE INDEX idx_traps_zone ON traps(zone_id);
CREATE INDEX idx_traps_sub_zone ON traps(sub_zone_id);
CREATE INDEX idx_traps_type ON traps(type);
CREATE INDEX idx_traps_effect_skill ON traps(effect_skill_id);
CREATE INDEX idx_traps_companion_effect_skill ON traps(companion_effect_skill_id);

-- =============================================================================
-- GATHERING RESOURCES
-- =============================================================================

CREATE TABLE gathering_resources (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,

    -- Type flags
    is_plant BOOLEAN DEFAULT 0,
    is_fishing_spot BOOLEAN DEFAULT 0,
    is_mineral BOOLEAN DEFAULT 0,
    is_radiant_spark BOOLEAN DEFAULT 0,

    -- Gathering properties
    level INTEGER DEFAULT 0,
    tool_required_id TEXT REFERENCES items(id),
    tool_required_withheld INTEGER NOT NULL DEFAULT 0 CHECK (tool_required_withheld IN (0,1)),
    respawn_time REAL DEFAULT 0.0,
    spawn_ready BOOLEAN DEFAULT 0,
    prob_despawn REAL DEFAULT 0.0,

    -- EXP reward
    gathering_exp INTEGER,             -- EXP granted when gathering this resource

    -- Metadata
    decrease_faction TEXT DEFAULT '',
    description TEXT DEFAULT '',

    -- Search keywords (generated: plant/mineral/spark based on type flags)
    keywords TEXT
);

CREATE INDEX idx_gathering_resources_type ON gathering_resources(is_plant, is_fishing_spot, is_mineral, is_radiant_spark);
CREATE INDEX idx_gathering_resources_tool ON gathering_resources(tool_required_id);

-- =============================================================================
-- =============================================================================
-- GATHERING RESOURCE SPAWNS
-- =============================================================================

CREATE TABLE gathering_resource_spawns (
    id TEXT PRIMARY KEY,
    resource_id TEXT NOT NULL REFERENCES gathering_resources(id),
    zone_id TEXT NOT NULL REFERENCES zones(id),
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    position_x REAL,
    position_y REAL,
    position_z REAL
);

CREATE INDEX idx_gathering_resource_spawns_resource ON gathering_resource_spawns(resource_id);
CREATE INDEX idx_gathering_resource_spawns_zone ON gathering_resource_spawns(zone_id);
CREATE INDEX idx_gathering_resource_spawns_sub_zone ON gathering_resource_spawns(sub_zone_id);

-- =============================================================================
-- CHESTS
-- =============================================================================

CREATE TABLE chests (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,

    -- Location
    zone_id TEXT NOT NULL REFERENCES zones(id),
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    position_x REAL,
    position_y REAL,
    position_z REAL,

    -- Respawn
    respawn_time REAL DEFAULT 0.0,

    -- Metadata
    decrease_faction TEXT DEFAULT '',
    -- The potion and scroll an opening can add. NULL when the chest has none, or
    -- when it never rolls them: no gold, gift or random drops, or a quest-only gift.
    supplies_id TEXT REFERENCES chest_supplies(id),
    keywords TEXT                           -- Words for the website search index
);

CREATE INDEX idx_chests_zone ON chests(zone_id);
CREATE INDEX idx_chests_sub_zone ON chests(sub_zone_id);

-- A WorldChestSupplies asset, shared by the chests that reference it.
CREATE TABLE chest_supplies (
    id TEXT PRIMARY KEY,
    potion_chance REAL NOT NULL,
    scroll_chance REAL NOT NULL
);

-- The items each supply pool can choose, in authored order.
CREATE TABLE chest_supply_items (
    supplies_id TEXT NOT NULL REFERENCES chest_supplies(id),
    pool TEXT NOT NULL CHECK (pool IN ('potion', 'utility_potion', 'scroll')),
    position INTEGER NOT NULL,
    item_id TEXT NOT NULL REFERENCES items(id),
    PRIMARY KEY (supplies_id, pool, position)
);

-- =============================================================================
-- CRAFTING RECIPES
-- =============================================================================

CREATE TABLE crafting_recipes (
    id TEXT PRIMARY KEY,
    result_item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED
);

CREATE INDEX idx_crafting_result ON crafting_recipes(result_item_id);

-- =============================================================================
-- ALCHEMY RECIPES
-- =============================================================================

CREATE TABLE alchemy_recipes (
    id TEXT PRIMARY KEY,
    result_item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED
);

CREATE INDEX idx_alchemy_result ON alchemy_recipes(result_item_id);

-- =============================================================================
-- SCRIBING RECIPES
-- =============================================================================

CREATE TABLE scribing_recipes (
    id TEXT PRIMARY KEY,
    result_item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED
);

CREATE INDEX idx_scribing_result ON scribing_recipes(result_item_id);

-- =============================================================================
-- ALCHEMY TABLES (world locations)
-- =============================================================================

CREATE TABLE alchemy_tables (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    zone_id TEXT REFERENCES zones(id),
    zone_name TEXT,
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    sub_zone_name TEXT,
    position_x REAL,
    position_y REAL,
    position_z REAL,

    -- Search keywords (generated: "alchemy crafting")
    keywords TEXT
);

CREATE INDEX idx_alchemy_tables_zone ON alchemy_tables(zone_id);

-- =============================================================================
-- SCRIBING TABLES (world locations)
-- =============================================================================

CREATE TABLE scribing_tables (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    zone_id TEXT REFERENCES zones(id),
    zone_name TEXT,
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    sub_zone_name TEXT,
    position_x REAL,
    position_y REAL,
    position_z REAL,

    -- Search keywords (generated: "scribing crafting")
    keywords TEXT
);

CREATE INDEX idx_scribing_tables_zone ON scribing_tables(zone_id);

-- =============================================================================
-- CRAFTING STATIONS (world locations)
-- =============================================================================

CREATE TABLE crafting_stations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    zone_id TEXT REFERENCES zones(id),
    zone_name TEXT,
    sub_zone_id TEXT REFERENCES zone_triggers(id),
    sub_zone_name TEXT,
    position_x REAL,
    position_y REAL,
    position_z REAL,
    is_cooking_oven BOOLEAN DEFAULT 0,

    -- Search keywords (generated: "forge crafting" or "cooking crafting" based on type)
    keywords TEXT
);

CREATE INDEX idx_crafting_stations_zone ON crafting_stations(zone_id);
CREATE INDEX idx_crafting_stations_cooking ON crafting_stations(is_cooking_oven);

-- =============================================================================
-- PETS (familiars, animal pets, and mercenaries from pets.json)
-- =============================================================================

CREATE TABLE pets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    is_mercenary BOOLEAN DEFAULT 0,
    is_familiar BOOLEAN DEFAULT 0,
    type_monster TEXT NOT NULL,         -- Class archetype (e.g. "Cleric", "Druid")
    level INTEGER NOT NULL,
    -- Level.max: a summoned non-familiar pet takes its owner's level up to this cap.
    level_max INTEGER NOT NULL,
    -- Health.multiplierHealth: maximum Health is round(base Health at level × this).
    health_multiplier REAL NOT NULL,
    mana INTEGER DEFAULT 0,
    energy INTEGER DEFAULT 0,
    damage INTEGER DEFAULT 0,
    magic_damage INTEGER DEFAULT 0,
    defense INTEGER DEFAULT 0,
    magic_resist INTEGER DEFAULT 0,
    poison_resist INTEGER DEFAULT 0,
    fire_resist INTEGER DEFAULT 0,
    cold_resist INTEGER DEFAULT 0,
    disease_resist INTEGER DEFAULT 0,
    block_chance REAL DEFAULT 0.0,
    accuracy REAL DEFAULT 0.0,
    critical_chance REAL DEFAULT 0.0,
    -- Combat.fearImmune: fear never lands on this pet.
    fear_immune BOOLEAN NOT NULL DEFAULT 0,
    has_buffs BOOLEAN DEFAULT 0,
    has_heals BOOLEAN DEFAULT 0,
    -- NecromancerPetStats keeps the pet at its owner's level and adds a bonus per
    -- owner veteran point.
    has_necromancer_pet_stats BOOLEAN NOT NULL DEFAULT 0,
    -- The heal a Paladin mercenary casts on itself at low Health, and its own cooldown in seconds.
    emergency_heal_skill_id TEXT REFERENCES skills(id),
    emergency_heal_cooldown REAL NOT NULL DEFAULT 0.0,
    icon_path TEXT NOT NULL,

    -- Stat scaling (LinearInt/LinearFloat: actual = base + per_level * (level - 1))
    health_base INTEGER DEFAULT 0,
    health_per_level INTEGER DEFAULT 0,
    mana_base INTEGER DEFAULT 0,
    mana_per_level INTEGER DEFAULT 0,
    damage_base INTEGER DEFAULT 0,
    damage_per_level INTEGER DEFAULT 0,
    magic_damage_base INTEGER DEFAULT 0,
    magic_damage_per_level INTEGER DEFAULT 0,
    defense_base INTEGER DEFAULT 0,
    defense_per_level INTEGER DEFAULT 0,
    magic_resist_base INTEGER DEFAULT 0,
    magic_resist_per_level INTEGER DEFAULT 0,
    poison_resist_base INTEGER DEFAULT 0,
    poison_resist_per_level INTEGER DEFAULT 0,
    fire_resist_base INTEGER DEFAULT 0,
    fire_resist_per_level INTEGER DEFAULT 0,
    cold_resist_base INTEGER DEFAULT 0,
    cold_resist_per_level INTEGER DEFAULT 0,
    disease_resist_base INTEGER DEFAULT 0,
    disease_resist_per_level INTEGER DEFAULT 0,
    block_chance_base REAL DEFAULT 0.0,
    block_chance_per_level REAL DEFAULT 0.0,
    accuracy_base REAL DEFAULT 0.0,
    accuracy_per_level REAL DEFAULT 0.0,
    critical_chance_base REAL DEFAULT 0.0,
    critical_chance_per_level REAL DEFAULT 0.0
);

CREATE TABLE pet_skills (
    pet_id TEXT NOT NULL REFERENCES pets(id),
    skill_id TEXT NOT NULL REFERENCES skills(id),
    skill_index INTEGER NOT NULL,
    is_innate BOOLEAN DEFAULT 0,
    PRIMARY KEY (pet_id, skill_id, skill_index)
);

CREATE TABLE market_definitions (
    id TEXT PRIMARY KEY CHECK (id = 'milldenn_market'),
    zone_id TEXT NOT NULL REFERENCES zones(id),
    sub_zone_id TEXT NOT NULL REFERENCES zone_triggers(id),
    fountain_x REAL,
    fountain_y REAL,
    stall_count_min INTEGER NOT NULL,
    stall_count_max INTEGER NOT NULL,
    trader_level_min INTEGER NOT NULL,
    stock_lots_min INTEGER NOT NULL,
    stock_lots_max INTEGER NOT NULL,
    stock_seconds_min INTEGER NOT NULL,
    stock_seconds_max INTEGER NOT NULL,
    price_percent_min INTEGER NOT NULL,
    price_percent_max INTEGER NOT NULL,
    find_time_constant_seconds INTEGER NOT NULL,
    capacity INTEGER NOT NULL,
    find_dt_first_seconds INTEGER NOT NULL,
    exclusive_seconds INTEGER NOT NULL,
    dungeon_find_share REAL NOT NULL,
    find_blocks_category INTEGER NOT NULL
);
CREATE TABLE market_stalls (
    id TEXT PRIMARY KEY,
    market_id TEXT NOT NULL REFERENCES market_definitions(id),
    stall_index INTEGER NOT NULL CHECK (stall_index >= 0),
    position_x REAL,
    position_y REAL,
    zone_id TEXT NOT NULL REFERENCES zones(id),
    sub_zone_id TEXT NOT NULL REFERENCES zone_triggers(id),
    staffed_probability REAL NOT NULL CHECK (staffed_probability BETWEEN 0 AND 1),
    UNIQUE (market_id, stall_index)
);
CREATE TABLE market_lists (
    id TEXT PRIMARY KEY,
    market_id TEXT NOT NULL REFERENCES market_definitions(id),
    kind TEXT NOT NULL CHECK (kind IN ('shelf','finds','dungeon_finds','market_finds')),
    list_order INTEGER NOT NULL CHECK (list_order >= 0),
    shelf_index INTEGER CHECK (shelf_index >= 0),
    category INTEGER NOT NULL,
    weight INTEGER CHECK (weight > 0),
    quantity_min INTEGER NOT NULL CHECK (quantity_min > 0),
    quantity_max INTEGER NOT NULL CHECK (quantity_max >= quantity_min),
    first_lot_only BOOLEAN NOT NULL,
    price_multiplier INTEGER CHECK (price_multiplier > 0),
    item_count INTEGER NOT NULL CHECK (item_count >= 0),
    total_weight INTEGER NOT NULL CHECK (total_weight >= item_count),
    UNIQUE (market_id, list_order),
    UNIQUE (market_id, shelf_index),
    CHECK ((kind='shelf' AND shelf_index IS NOT NULL AND weight IS NOT NULL AND item_count > 0)
        OR (kind!='shelf' AND shelf_index IS NULL AND weight IS NULL AND quantity_max=1 AND NOT first_lot_only)),
    CHECK ((price_multiplier IS NOT NULL) = (kind='dungeon_finds'))
);
CREATE TABLE market_list_items (
    list_id TEXT NOT NULL REFERENCES market_lists(id),
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    item_id TEXT NOT NULL REFERENCES items(id),
    PRIMARY KEY (list_id, ordinal)
);
CREATE INDEX idx_market_stalls_zone ON market_stalls(zone_id);
CREATE INDEX idx_market_list_items_item ON market_list_items(item_id);

-- Canonical acquisition facts. Private staging is consumed before closure.
CREATE TABLE acquisition_methods (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('kill','vendor','market','quest_accept','quest_complete','altar_activate','recipe','gather','world_chest','portable_chest','pack_use','merge','fragment','augment_upgrade','chambers_guardian','treasure_dig','blessing','essence','creation','housing','cap_xp')),
    rule_id TEXT NOT NULL CHECK (rule_id IN ('monster_loot','boss_loot','altar_final_loot','placeholder_loot','lootless','vendor','market','quest_accept','quest_complete','altar_activate','crafting','cooking','alchemy','scribing','herbalism','mining','fishing','radiant','gather_fixed','world_chest','portable_chest','pack_use','merge','fragment','augment_upgrade','chambers_guardian','treasure_dig','blessing','essence','creation','housing','cap_xp')),
    setup_method_id TEXT REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    rooted INTEGER NOT NULL DEFAULT 0 CHECK (rooted IN (0,1)),
    source_level_hint INTEGER
);
CREATE TABLE acquisition_cost_groups (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    phase TEXT NOT NULL CHECK (phase IN ('activate','purchase','accept','complete','attempt','use','exchange','entry')),
    quantity_rule TEXT NOT NULL CHECK (quantity_rule IN ('fixed','all_carried','quest_completion','market_lot')),
    consumption_rule TEXT NOT NULL CHECK (consumption_rule IN ('on_success','before_roll','after_outer_success','quest_inventory_then_equipped','replace_carried_stack')),
    selection_rule TEXT NOT NULL DEFAULT 'always' CHECK (selection_rule IN ('always','chest_key_first','chest_lockpick_fallback'))
);
CREATE TABLE acquisition_inputs (
    id TEXT PRIMARY KEY,
    cost_group_id TEXT NOT NULL REFERENCES acquisition_cost_groups(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    resource_kind TEXT NOT NULL CHECK (resource_kind IN ('item','gold')),
    item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    amount INTEGER NOT NULL CHECK (amount > 0),
    role TEXT NOT NULL CHECK (role IN ('material','currency','activation','key','lockpick','component','fragment','selected_instance','catalyst','target','quest_primary','quest_secondary')),
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (cost_group_id,ordinal),
    CHECK ((resource_kind='gold' AND item_id IS NULL AND withheld=0) OR (resource_kind='item' AND ((item_id IS NOT NULL AND withheld=0) OR (item_id IS NULL AND withheld=1))))
);
CREATE TABLE acquisition_outputs (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    resource_kind TEXT NOT NULL CHECK (resource_kind IN ('item','gold')),
    item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    amount_min INTEGER,
    amount_max INTEGER,
    yield_rule TEXT NOT NULL CHECK (yield_rule IN ('fixed','uniform_inclusive','uniform_upper_exclusive','all_carried','extra_gather','radiant','pool','market_lot')),
    delivery TEXT NOT NULL CHECK (delivery IN ('inventory','keyring','equipment','corpse','placed_structure','quest_progress')),
    slot INTEGER,
    condition_slot INTEGER,
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (method_id,ordinal),
    CHECK (resource_kind != 'gold' OR (item_id IS NULL AND withheld=0)),
    CHECK (yield_rule != 'fixed' OR (amount_min IS NOT NULL AND amount_max IS NOT NULL AND amount_min > 0 AND amount_min=amount_max)),
    CHECK (yield_rule != 'market_lot' OR (amount_min IS NOT NULL AND amount_max IS NOT NULL AND amount_min > 0 AND amount_max >= amount_min)),
    CHECK (slot IS NULL OR (delivery='equipment' AND slot>=0)),
    CHECK (condition_slot IS NULL OR condition_slot>=0)
);
-- Items that can only be obtained through seasonal content, with the seasons that
-- offer them. Derived from rooted methods, so an item obtained only by opening a
-- seasonal quest reward is seasonal too. Year-round items have no rows.
CREATE TABLE item_seasons (
    id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    season_id TEXT NOT NULL REFERENCES seasons(id) DEFERRABLE INITIALLY DEFERRED,
    UNIQUE (item_id, season_id)
);
CREATE TABLE acquisition_faction_effects (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    event TEXT NOT NULL CHECK (event IN ('corpse_generation','eligible_kill','successful_hook','cast','attempt','successful_opening','opening','parent_award')),
    faction_id TEXT REFERENCES factions(id) DEFERRABLE INITIALLY DEFERRED,
    delta INTEGER NOT NULL,
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1))
);
CREATE TABLE acquisition_global_roots (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    origin TEXT NOT NULL CHECK (origin IN ('creation','housing','cap_xp'))
);
CREATE TABLE loot_pools (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('monster','random','portable_chest','resource_secondary','fishing_primary','fishing_trash','fishing_fallback'))
);
CREATE TABLE loot_pool_entries (
    id TEXT PRIMARY KEY,
    pool_id TEXT NOT NULL REFERENCES loot_pools(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    child_pool_id TEXT REFERENCES loot_pools(id) DEFERRABLE INITIALLY DEFERRED,
    resolution TEXT NOT NULL CHECK (resolution IN ('direct','uniform_child')),
    probability REAL NOT NULL CHECK (probability >= 0 AND probability <= 1),
    duplicate_group INTEGER NOT NULL CHECK (duplicate_group >= 0),
    cap INTEGER CHECK (cap IS NULL OR cap >= 0),
    counts_equipment INTEGER NOT NULL CHECK (counts_equipment IN (0,1)),
    guaranteed_equipment_candidate INTEGER NOT NULL CHECK (guaranteed_equipment_candidate IN (0,1)),
    quest_gate TEXT NOT NULL CHECK (quest_gate IN ('none','public_need','withheld_need')),
    scales_with_treasure_hunter INTEGER NOT NULL CHECK (scales_with_treasure_hunter IN (0,1)),
    quality INTEGER,
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (pool_id,ordinal),
    CHECK ((resolution='direct' AND child_pool_id IS NULL) OR (resolution='uniform_child' AND child_pool_id IS NOT NULL))
);
CREATE TABLE acquisition_method_pools (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    pool_id TEXT NOT NULL REFERENCES loot_pools(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    event TEXT NOT NULL CHECK (event IN ('corpse_generation','eligible_kill','successful_hook','cast','attempt','successful_opening','opening','parent_award')),
    UNIQUE (method_id,ordinal)
);
CREATE TABLE loot_monster_rules (
    id TEXT PRIMARY KEY,
    pool_id TEXT NOT NULL REFERENCES loot_pools(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE loot_chest_rules (
    id TEXT PRIMARY KEY,
    pool_id TEXT NOT NULL REFERENCES loot_pools(id) DEFERRABLE INITIALLY DEFERRED,
    num_items INTEGER NOT NULL CHECK (num_items >= 0)
);
CREATE TABLE loot_fishing_rules (
    id TEXT PRIMARY KEY,
    primary_pool_id TEXT NOT NULL REFERENCES loot_pools(id) DEFERRABLE INITIALLY DEFERRED,
    trash_pool_id TEXT NOT NULL REFERENCES loot_pools(id) DEFERRABLE INITIALLY DEFERRED,
    fallback_pool_id TEXT NOT NULL REFERENCES loot_pools(id) DEFERRABLE INITIALLY DEFERRED,
    spot_tier INTEGER NOT NULL CHECK (spot_tier >= 0)
);
CREATE TABLE acquisition_method_fishing_rules (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL UNIQUE REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    fishing_rule_id TEXT NOT NULL REFERENCES loot_fishing_rules(id) DEFERRABLE INITIALLY DEFERRED,
    CHECK (id=method_id)
);
CREATE TABLE item_pool_definitions (
    id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    pool_id TEXT NOT NULL REFERENCES loot_pools(id) DEFERRABLE INITIALLY DEFERRED,
    role TEXT NOT NULL CHECK (role IN ('random','portable_chest'))
);
CREATE TABLE acquisition_kill_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    monster_id TEXT NOT NULL REFERENCES monsters(id) DEFERRABLE INITIALLY DEFERRED,
    loot_pool_id TEXT NOT NULL REFERENCES loot_pools(id) DEFERRABLE INITIALLY DEFERRED,
    loot_zone_number INTEGER,
    loot_zone_id TEXT REFERENCES zones(id) DEFERRABLE INITIALLY DEFERRED,
    loot_zone_withheld INTEGER NOT NULL DEFAULT 0 CHECK (loot_zone_withheld IN (0,1)),
    fatecharm_item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    respawn INTEGER NOT NULL CHECK (respawn IN (0,1)),
    exp_multiplier REAL NOT NULL,
    is_boss INTEGER NOT NULL CHECK (is_boss IN (0,1)),
    is_elite INTEGER NOT NULL CHECK (is_elite IN (0,1)),
    is_hunt INTEGER NOT NULL CHECK (is_hunt IN (0,1)),
    is_summoned_pet INTEGER NOT NULL CHECK (is_summoned_pet IN (0,1)),
    altar_id TEXT REFERENCES altars(id) DEFERRABLE INITIALLY DEFERRED,
    wave_number INTEGER,
    wave_member_index INTEGER,
    parent_monster_spawn_id TEXT REFERENCES monster_spawns(id) DEFERRABLE INITIALLY DEFERRED,
    event_kind TEXT NOT NULL CHECK (event_kind IN ('authored','altar_final','placeholder','lootless')),
    gold_min INTEGER NOT NULL,
    gold_max INTEGER NOT NULL,
    gold_probability REAL NOT NULL CHECK (gold_probability >= 0 AND gold_probability <= 1),
    CHECK (fatecharm_item_id IS NULL OR (is_boss=1 AND event_kind!='lootless')),
    CHECK ((loot_zone_withheld=1 AND loot_zone_number IS NULL AND loot_zone_id IS NULL) OR (loot_zone_withheld=0 AND loot_zone_number IS NOT NULL))
);
CREATE TABLE acquisition_vendor_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    npc_id TEXT NOT NULL REFERENCES npcs(id) DEFERRABLE INITIALLY DEFERRED,
    offered_item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    -- Null for a year-round offer.
    season TEXT REFERENCES seasons(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE acquisition_quest_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    quest_id TEXT NOT NULL REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    phase TEXT NOT NULL CHECK (phase IN ('accept','complete'))
);
CREATE TABLE acquisition_recipe_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    crafting_recipe_id TEXT REFERENCES crafting_recipes(id) DEFERRABLE INITIALLY DEFERRED,
    alchemy_recipe_id TEXT REFERENCES alchemy_recipes(id) DEFERRABLE INITIALLY DEFERRED,
    scribing_recipe_id TEXT REFERENCES scribing_recipes(id) DEFERRABLE INITIALLY DEFERRED,
    declared_result_item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    result_amount INTEGER NOT NULL CHECK (result_amount > 0),
    tier INTEGER NOT NULL CHECK (tier >= 0),
    display_kind TEXT NOT NULL CHECK (display_kind IN ('crafting','cooking','alchemy','scribing')),
    experience INTEGER,
    -- Only players who completed this quest can craft the recipe.
    required_quest_id TEXT REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    required_quest_withheld INTEGER NOT NULL DEFAULT 0 CHECK (required_quest_withheld IN (0,1)),
    CHECK ((crafting_recipe_id IS NOT NULL)+(alchemy_recipe_id IS NOT NULL)+(scribing_recipe_id IS NOT NULL)=1)
);
CREATE TABLE acquisition_resource_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    resource_id TEXT NOT NULL REFERENCES gathering_resources(id) DEFERRABLE INITIALLY DEFERRED,
    resource_kind TEXT NOT NULL CHECK (resource_kind IN ('plant','mineral','fishing','radiant','other')),
    outer_success REAL NOT NULL CHECK (outer_success >= 0 AND outer_success <= 1),
    gold_min INTEGER NOT NULL,
    gold_max INTEGER NOT NULL
);
CREATE TABLE acquisition_world_chest_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    chest_id TEXT NOT NULL REFERENCES chests(id) DEFERRABLE INITIALLY DEFERRED,
    key_item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    key_item_withheld INTEGER NOT NULL DEFAULT 0 CHECK (key_item_withheld IN (0,1)),
    outer_success REAL NOT NULL CHECK (outer_success >= 0 AND outer_success <= 1),
    gold_min INTEGER NOT NULL,
    gold_max INTEGER NOT NULL
);
CREATE TABLE acquisition_item_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE acquisition_augment_upgrade_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    catalyst_item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    predecessor_item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED
);
-- A Chambers run's guardian reward. The run is a procedural provider, not a spawn.
CREATE TABLE acquisition_chambers_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    chambers_id TEXT NOT NULL REFERENCES chambers_definitions(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE acquisition_treasure_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    treasure_location_id TEXT NOT NULL REFERENCES treasure_locations(id) DEFERRABLE INITIALLY DEFERRED,
    map_item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    map_item_withheld INTEGER NOT NULL DEFAULT 0 CHECK (map_item_withheld IN (0,1))
);
CREATE TABLE acquisition_service_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    service_role TEXT NOT NULL CHECK (service_role IN ('blessing','essence'))
);
CREATE TABLE acquisition_creation_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    class_id TEXT NOT NULL REFERENCES classes(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE acquisition_housing_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    structure_item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE acquisition_market_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    market_id TEXT NOT NULL REFERENCES market_definitions(id) DEFERRABLE INITIALLY DEFERRED,
    list_id TEXT NOT NULL REFERENCES market_lists(id) DEFERRABLE INITIALLY DEFERRED,
    offered_item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    multiplicity INTEGER NOT NULL CHECK (multiplicity > 0),
    selection_weight INTEGER NOT NULL CHECK (selection_weight > 0),
    min_price_percent INTEGER NOT NULL CHECK (min_price_percent > 0),
    max_price_percent INTEGER NOT NULL CHECK (max_price_percent >= min_price_percent),
    UNIQUE (list_id, offered_item_id)
);
CREATE TABLE acquisition_cap_xp_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    reward_item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE acquisition_altar_details (
    id TEXT PRIMARY KEY REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    altar_id TEXT NOT NULL REFERENCES altars(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE acquisition_providers_monster_spawns (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    monster_spawn_id TEXT NOT NULL REFERENCES monster_spawns(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_providers_npcs (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    npc_id TEXT NOT NULL REFERENCES npcs(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_providers_altars (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    altar_id TEXT NOT NULL REFERENCES altars(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_providers_resource_spawns (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    resource_spawn_id TEXT NOT NULL REFERENCES gathering_resource_spawns(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_providers_chests (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    chest_id TEXT NOT NULL REFERENCES chests(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_providers_crafting_stations (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    crafting_station_id TEXT NOT NULL REFERENCES crafting_stations(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_providers_alchemy_tables (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    alchemy_table_id TEXT NOT NULL REFERENCES alchemy_tables(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_providers_scribing_tables (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    scribing_table_id TEXT NOT NULL REFERENCES scribing_tables(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_providers_items (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_providers_classes (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    class_id TEXT NOT NULL REFERENCES classes(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_providers_chambers (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    chambers_id TEXT NOT NULL REFERENCES chambers_definitions(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_providers_market_stalls (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    market_stall_id TEXT NOT NULL REFERENCES market_stalls(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL),
    UNIQUE (method_id, market_stall_id)
);
CREATE TABLE acquisition_providers_treasure_locations (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    treasure_location_id TEXT NOT NULL REFERENCES treasure_locations(id) DEFERRABLE INITIALLY DEFERRED,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE acquisition_home_providers (
    id TEXT PRIMARY KEY,
    method_id TEXT NOT NULL REFERENCES acquisition_methods(id) DEFERRABLE INITIALLY DEFERRED,
    structure_item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    component_path TEXT NOT NULL,
    offer_index INTEGER CHECK (offer_index IS NULL OR offer_index >= 0)
);
CREATE TABLE quest_objectives (
    id TEXT PRIMARY KEY,
    quest_id TEXT NOT NULL REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    kind TEXT NOT NULL CHECK (kind IN ('item','monster','location','brew')),
    role TEXT NOT NULL CHECK (role IN ('gather_counter','inventory_primary','inventory_secondary','equipped','kill_counter','location_visit','tracking_location','brew_counter')),
    amount INTEGER,
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (quest_id,ordinal),
    CHECK ((kind='location' AND amount IS NULL) OR (kind!='location' AND amount>0))
);
CREATE TABLE quest_objective_items (
    id TEXT PRIMARY KEY REFERENCES quest_objectives(id) DEFERRABLE INITIALLY DEFERRED,
    item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE quest_objective_monsters (
    id TEXT PRIMARY KEY REFERENCES quest_objectives(id) DEFERRABLE INITIALLY DEFERRED,
    monster_id TEXT REFERENCES monsters(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE quest_objective_brews (
    id TEXT PRIMARY KEY REFERENCES quest_objectives(id) DEFERRABLE INITIALLY DEFERRED,
    item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE quest_objective_locations (
    id TEXT PRIMARY KEY REFERENCES quest_objectives(id) DEFERRABLE INITIALLY DEFERRED,
    zone_id TEXT REFERENCES zones(id) DEFERRABLE INITIALLY DEFERRED,
    sub_zone_id TEXT REFERENCES zone_triggers(id) DEFERRABLE INITIALLY DEFERRED,
    discovered_location TEXT,
    position_x REAL,
    position_y REAL,
    position_z REAL,
    area_shape TEXT CHECK (area_shape IN ('circle','polygon')),
    area_radius REAL,                       -- circle radius around position_x/position_y
    area_paths TEXT,                        -- JSON polygon rings: [[[x, y], ...]]
    tracking_quest_location TEXT
);
CREATE TABLE quest_predecessors (
    id TEXT PRIMARY KEY,
    quest_id TEXT NOT NULL REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    predecessor_quest_id TEXT REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (quest_id,ordinal)
);
CREATE TABLE quest_class_requirements (
    id TEXT PRIMARY KEY,
    quest_id TEXT NOT NULL REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    class_id TEXT REFERENCES classes(id) DEFERRABLE INITIALLY DEFERRED,
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (quest_id,ordinal)
);
-- Books an epic gather quest needs read before it completes.
CREATE TABLE quest_book_requirements (
    id TEXT PRIMARY KEY,
    quest_id TEXT NOT NULL REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (quest_id,ordinal)
);
-- Profession levels an epic gather quest needs before it completes.
CREATE TABLE quest_profession_requirements (
    id TEXT PRIMARY KEY,
    quest_id TEXT NOT NULL REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    profession_id TEXT NOT NULL REFERENCES professions(id) DEFERRABLE INITIALLY DEFERRED,
    minimum_percent INTEGER NOT NULL CHECK (minimum_percent BETWEEN 0 AND 100),
    UNIQUE (quest_id,ordinal)
);
CREATE TABLE quest_race_requirements (
    id TEXT PRIMARY KEY,
    quest_id TEXT NOT NULL REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    race_id TEXT REFERENCES race_progression(id) DEFERRABLE INITIALLY DEFERRED,
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (quest_id,ordinal)
);
CREATE TABLE quest_faction_requirements (
    id TEXT PRIMARY KEY,
    quest_id TEXT NOT NULL REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    faction_id TEXT REFERENCES factions(id) DEFERRABLE INITIALLY DEFERRED,
    standing INTEGER NOT NULL,
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (quest_id,ordinal)
);
CREATE TABLE quest_reward_slots (
    id TEXT PRIMARY KEY,
    quest_id TEXT NOT NULL REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    -- A choice slot is one of an epic weapon quest's rewards, of which the player picks one.
    slot_kind TEXT NOT NULL CHECK (slot_kind IN ('shared','class','choice')),
    class_id TEXT REFERENCES classes(id) DEFERRABLE INITIALLY DEFERRED,
    item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    class_withheld INTEGER NOT NULL DEFAULT 0 CHECK (class_withheld IN (0,1)),
    item_withheld INTEGER NOT NULL DEFAULT 0 CHECK (item_withheld IN (0,1)),
    amount INTEGER NOT NULL CHECK (amount > 0),
    UNIQUE (quest_id,ordinal),
    CHECK ((slot_kind IN ('shared','choice') AND class_id IS NULL AND class_withheld=0) OR (slot_kind='class' AND (class_id IS NOT NULL OR class_withheld=1)))
);
CREATE TABLE quest_provided_items (
    id TEXT PRIMARY KEY,
    quest_id TEXT NOT NULL REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    item_id TEXT REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    amount INTEGER NOT NULL CHECK (amount > 0),
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (quest_id,ordinal)
);
CREATE TABLE npc_quest_memberships (
    id TEXT PRIMARY KEY,
    npc_id TEXT NOT NULL REFERENCES npcs(id) DEFERRABLE INITIALLY DEFERRED,
    -- NULL for an NPC without a spawn
    npc_spawn_id TEXT REFERENCES npc_spawns(id) DEFERRABLE INITIALLY DEFERRED,
    quest_id TEXT NOT NULL REFERENCES quests(id) DEFERRABLE INITIALLY DEFERRED,
    role TEXT NOT NULL CHECK (role IN ('offer','complete')),
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    UNIQUE (npc_id,npc_spawn_id,role,ordinal)
);
CREATE TABLE npc_skills (
    id TEXT PRIMARY KEY,
    npc_id TEXT NOT NULL REFERENCES npcs(id) DEFERRABLE INITIALLY DEFERRED,
    skill_id TEXT NOT NULL REFERENCES skills(id) DEFERRABLE INITIALLY DEFERRED,
    skill_index INTEGER NOT NULL CHECK (skill_index >= 0),
    UNIQUE (npc_id,skill_index)
);
CREATE TABLE item_class_requirements (
    id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    class_id TEXT REFERENCES classes(id) DEFERRABLE INITIALLY DEFERRED,
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    -- A class the game defines but the character creator does not offer yet.
    unoffered_class_name TEXT CHECK (unoffered_class_name IS NULL OR (class_id IS NULL AND withheld = 0)),
    UNIQUE (item_id,ordinal)
);
-- Items that a removed recipe makes or consumes, counted in recipes, whether
-- the configuration hides the recipe or the build removes its product. The
-- recipes themselves are removed, so this is all a page says.
CREATE TABLE redacted_recipe_items (
    item_id TEXT NOT NULL REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    role TEXT NOT NULL CHECK (role IN ('result','material')),
    recipes INTEGER NOT NULL CHECK (recipes > 0),
    PRIMARY KEY (item_id,role)
);
-- Published NPCs that offer or complete a quest the redaction removes, counted
-- in quests. The quests themselves are removed, so this is all a page says.
CREATE TABLE redacted_quest_npcs (
    npc_id TEXT NOT NULL REFERENCES npcs(id) DEFERRABLE INITIALLY DEFERRED,
    role TEXT NOT NULL CHECK (role IN ('offer','complete')),
    quests INTEGER NOT NULL CHECK (quests > 0),
    PRIMARY KEY (npc_id,role)
);
-- Published items that a removed quest asks a player to have, deliver, equip,
-- brew or read, counted in quests.
CREATE TABLE redacted_quest_items (
    item_id TEXT NOT NULL PRIMARY KEY REFERENCES items(id) DEFERRABLE INITIALLY DEFERRED,
    quests INTEGER NOT NULL CHECK (quests > 0)
);
-- Published factions whose standing a removed quest requires, counted in quests.
CREATE TABLE redacted_quest_factions (
    faction_id TEXT NOT NULL PRIMARY KEY REFERENCES factions(id) DEFERRABLE INITIALLY DEFERRED,
    quests INTEGER NOT NULL CHECK (quests > 0)
);
CREATE TABLE skill_predecessors (
    id TEXT PRIMARY KEY,
    skill_id TEXT NOT NULL REFERENCES skills(id) DEFERRABLE INITIALLY DEFERRED,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    predecessor_skill_id TEXT REFERENCES skills(id) DEFERRABLE INITIALLY DEFERRED,
    rank INTEGER NOT NULL CHECK (rank >= 0),
    withheld INTEGER NOT NULL DEFAULT 0 CHECK (withheld IN (0,1)),
    UNIQUE (skill_id,ordinal)
);

CREATE TABLE _acquisition_input_items (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_skills (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_monsters (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_monster_variants (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_monster_spawns (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_npc_spawns (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_npcs (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_quests (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_gathering (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_crafting_recipes (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_alchemy_recipes (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_scribing_recipes (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_crafting_stations (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_alchemy_tables (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_scribing_tables (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_game_config (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_chambers (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE TABLE _acquisition_input_market (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload))
);

CREATE INDEX idx_acquisition_methods_setup ON acquisition_methods(setup_method_id);
CREATE INDEX idx_acquisition_cost_groups_method ON acquisition_cost_groups(method_id);
CREATE INDEX idx_acquisition_inputs_item ON acquisition_inputs(item_id);
CREATE INDEX idx_acquisition_outputs_item ON acquisition_outputs(item_id);
CREATE INDEX idx_acquisition_faction_effects_method ON acquisition_faction_effects(method_id);
CREATE INDEX idx_acquisition_faction_effects_faction ON acquisition_faction_effects(faction_id);
CREATE INDEX idx_acquisition_global_roots_method ON acquisition_global_roots(method_id);
CREATE INDEX idx_acquisition_method_pools_pool ON acquisition_method_pools(pool_id);
CREATE INDEX idx_loot_pool_entries_item ON loot_pool_entries(item_id);
CREATE INDEX idx_loot_pool_entries_child ON loot_pool_entries(child_pool_id);
CREATE INDEX idx_loot_monster_rules_pool ON loot_monster_rules(pool_id);
CREATE INDEX idx_loot_chest_rules_pool ON loot_chest_rules(pool_id);
CREATE INDEX idx_loot_fishing_rules_primary ON loot_fishing_rules(primary_pool_id);
CREATE INDEX idx_loot_fishing_rules_trash ON loot_fishing_rules(trash_pool_id);
CREATE INDEX idx_loot_fishing_rules_fallback ON loot_fishing_rules(fallback_pool_id);
CREATE INDEX idx_acquisition_method_fishing_rules_rule ON acquisition_method_fishing_rules(fishing_rule_id);
CREATE INDEX idx_item_pool_definitions_item ON item_pool_definitions(item_id);
CREATE INDEX idx_item_pool_definitions_pool ON item_pool_definitions(pool_id);
CREATE INDEX idx_acquisition_kill_details_monster ON acquisition_kill_details(monster_id);
CREATE INDEX idx_acquisition_kill_details_pool ON acquisition_kill_details(loot_pool_id);
CREATE INDEX idx_acquisition_kill_details_zone ON acquisition_kill_details(loot_zone_id);
CREATE INDEX idx_acquisition_kill_details_altar ON acquisition_kill_details(altar_id);
CREATE INDEX idx_acquisition_kill_details_parent ON acquisition_kill_details(parent_monster_spawn_id);
CREATE INDEX idx_acquisition_vendor_details_npc ON acquisition_vendor_details(npc_id);
CREATE INDEX idx_acquisition_vendor_details_item ON acquisition_vendor_details(offered_item_id);
CREATE INDEX idx_acquisition_quest_details_quest ON acquisition_quest_details(quest_id);
CREATE INDEX idx_acquisition_recipe_details_crafting ON acquisition_recipe_details(crafting_recipe_id);
CREATE INDEX idx_acquisition_recipe_details_alchemy ON acquisition_recipe_details(alchemy_recipe_id);
CREATE INDEX idx_acquisition_recipe_details_scribing ON acquisition_recipe_details(scribing_recipe_id);
CREATE INDEX idx_acquisition_recipe_details_item ON acquisition_recipe_details(declared_result_item_id);
CREATE INDEX idx_acquisition_resource_details_resource ON acquisition_resource_details(resource_id);
CREATE INDEX idx_acquisition_world_chest_details_chest ON acquisition_world_chest_details(chest_id);
CREATE INDEX idx_acquisition_world_chest_details_key ON acquisition_world_chest_details(key_item_id);
CREATE INDEX idx_acquisition_item_details_item ON acquisition_item_details(item_id);
CREATE INDEX idx_acquisition_treasure_details_location ON acquisition_treasure_details(treasure_location_id);
CREATE INDEX idx_acquisition_treasure_details_map ON acquisition_treasure_details(map_item_id);
CREATE INDEX idx_acquisition_creation_details_class ON acquisition_creation_details(class_id);
CREATE INDEX idx_acquisition_housing_details_item ON acquisition_housing_details(structure_item_id);
CREATE INDEX idx_acquisition_market_details_item ON acquisition_market_details(offered_item_id);
CREATE INDEX idx_acquisition_cap_xp_details_item ON acquisition_cap_xp_details(reward_item_id);
CREATE INDEX idx_acquisition_altar_details_altar ON acquisition_altar_details(altar_id);
CREATE INDEX idx_acquisition_providers_monster_spawns_method ON acquisition_providers_monster_spawns(method_id);
CREATE INDEX idx_acquisition_providers_monster_spawns_target ON acquisition_providers_monster_spawns(monster_spawn_id);
CREATE INDEX idx_acquisition_providers_npcs_method ON acquisition_providers_npcs(method_id);
CREATE INDEX idx_acquisition_providers_npcs_target ON acquisition_providers_npcs(npc_id);
CREATE INDEX idx_acquisition_providers_altars_method ON acquisition_providers_altars(method_id);
CREATE INDEX idx_acquisition_providers_altars_target ON acquisition_providers_altars(altar_id);
CREATE INDEX idx_acquisition_providers_resource_spawns_method ON acquisition_providers_resource_spawns(method_id);
CREATE INDEX idx_acquisition_providers_resource_spawns_target ON acquisition_providers_resource_spawns(resource_spawn_id);
CREATE INDEX idx_acquisition_providers_chests_method ON acquisition_providers_chests(method_id);
CREATE INDEX idx_acquisition_providers_chests_target ON acquisition_providers_chests(chest_id);
CREATE INDEX idx_acquisition_providers_crafting_stations_method ON acquisition_providers_crafting_stations(method_id);
CREATE INDEX idx_acquisition_providers_crafting_stations_target ON acquisition_providers_crafting_stations(crafting_station_id);
CREATE INDEX idx_acquisition_providers_alchemy_tables_method ON acquisition_providers_alchemy_tables(method_id);
CREATE INDEX idx_acquisition_providers_alchemy_tables_target ON acquisition_providers_alchemy_tables(alchemy_table_id);
CREATE INDEX idx_acquisition_providers_scribing_tables_method ON acquisition_providers_scribing_tables(method_id);
CREATE INDEX idx_acquisition_providers_scribing_tables_target ON acquisition_providers_scribing_tables(scribing_table_id);
CREATE INDEX idx_acquisition_providers_items_method ON acquisition_providers_items(method_id);
CREATE INDEX idx_acquisition_providers_items_target ON acquisition_providers_items(item_id);
CREATE INDEX idx_acquisition_providers_classes_method ON acquisition_providers_classes(method_id);
CREATE INDEX idx_acquisition_providers_classes_target ON acquisition_providers_classes(class_id);
CREATE INDEX idx_acquisition_providers_market_stalls_target ON acquisition_providers_market_stalls(market_stall_id);
CREATE INDEX idx_acquisition_providers_treasure_locations_method ON acquisition_providers_treasure_locations(method_id);
CREATE INDEX idx_acquisition_providers_treasure_locations_target ON acquisition_providers_treasure_locations(treasure_location_id);
CREATE INDEX idx_acquisition_home_providers_method ON acquisition_home_providers(method_id);
CREATE INDEX idx_acquisition_home_providers_item ON acquisition_home_providers(structure_item_id);
CREATE INDEX idx_quest_objective_items_item ON quest_objective_items(item_id);
CREATE INDEX idx_quest_objective_monsters_monster ON quest_objective_monsters(monster_id);
CREATE INDEX idx_quest_objective_brews_item ON quest_objective_brews(item_id);
CREATE INDEX idx_quest_objective_locations_zone ON quest_objective_locations(zone_id);
CREATE INDEX idx_quest_objective_locations_sub_zone ON quest_objective_locations(sub_zone_id);
CREATE INDEX idx_quest_predecessors_target ON quest_predecessors(predecessor_quest_id);
CREATE INDEX idx_quest_class_requirements_target ON quest_class_requirements(class_id);
CREATE INDEX idx_quest_race_requirements_target ON quest_race_requirements(race_id);
CREATE INDEX idx_quest_faction_requirements_target ON quest_faction_requirements(faction_id);
CREATE INDEX idx_quest_reward_slots_class ON quest_reward_slots(class_id);
CREATE INDEX idx_quest_reward_slots_item ON quest_reward_slots(item_id);
CREATE INDEX idx_quest_provided_items_item ON quest_provided_items(item_id);
CREATE INDEX idx_npc_quest_memberships_spawn ON npc_quest_memberships(npc_spawn_id);
CREATE INDEX idx_npc_quest_memberships_quest ON npc_quest_memberships(quest_id);
CREATE INDEX idx_npc_skills_skill ON npc_skills(skill_id);
CREATE INDEX idx_item_class_requirements_class ON item_class_requirements(class_id);
CREATE INDEX idx_skill_predecessors_target ON skill_predecessors(predecessor_skill_id);
CREATE INDEX idx_portals_monster_gate ON portals(need_monster_dead_spawn_id);
CREATE INDEX idx_altars_activation_item ON altars(required_activation_item_id);
CREATE INDEX idx_altars_reward_common ON altars(reward_common_id);
CREATE INDEX idx_altars_reward_magic ON altars(reward_magic_id);
CREATE INDEX idx_altars_reward_epic ON altars(reward_epic_id);
CREATE INDEX idx_altars_reward_legendary ON altars(reward_legendary_id);
CREATE INDEX idx_summon_triggers_monster_target ON summon_triggers(summoned_monster_spawn_id);
CREATE INDEX idx_summon_triggers_npc_target ON summon_triggers(summoned_npc_spawn_id);
