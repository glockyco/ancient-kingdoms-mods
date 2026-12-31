"""Pydantic models for validating game data exports.

These models match the JSON structure exported by the C# DataExporter mod.
"""

from typing import Any, ClassVar, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

DamageType = Literal[
    "Physical", "Magic", "Poison", "Fire", "Cold", "Disease", "Unknown"
]

# =============================================================================
# Common Models
# =============================================================================


class ExportModel(BaseModel):
    """A record of the export. A field the model doesn't declare stops the build.

    A new field of the exporter would otherwise go missing without a message. List a field
    that the compendium leaves out on purpose in `unused_fields`.
    """

    model_config = ConfigDict(extra="forbid")

    unused_fields: ClassVar[frozenset[str]] = frozenset()

    @model_validator(mode="before")
    @classmethod
    def drop_unused_fields(cls, data: Any) -> Any:
        if not cls.unused_fields or not isinstance(data, dict):
            return data
        return {
            key: value for key, value in data.items() if key not in cls.unused_fields
        }


class Position(ExportModel):
    """3D position in world space."""

    x: float
    y: float
    z: float


class Point2(ExportModel):
    """2D point in world space."""

    x: float
    y: float


class TriggerArea(ExportModel):
    """World-space shape of a trigger collider: a circle or a polygon."""

    shape: Literal["circle", "polygon"]
    center: Point2 | None = None
    radius: float | None = None
    points: list[Point2] | None = None

    @model_validator(mode="after")
    def _matches_shape(self) -> "TriggerArea":
        if self.shape == "circle":
            if self.center is None or self.radius is None or self.radius <= 0:
                raise ValueError("a circle needs a center and a positive radius")
            if self.points is not None:
                raise ValueError("a circle has no vertices")
        elif self.points is None or len(self.points) < 3:
            raise ValueError("a polygon needs at least three vertices")
        elif self.center is not None or self.radius is not None:
            raise ValueError("a polygon has no center or radius")
        return self


class VisualAssetData(ExportModel):
    """Runtime-exported visual asset manifest row."""

    domain: str
    entity_id: str
    kind: str
    export_path: str
    source_field: str
    source_type: str
    source_name: str | None = None
    sprite_name: str | None = None
    texture_name: str | None = None
    width: int
    height: int


StatSource = Literal["item", "skill", "class", "pet"]
StatModifier = Literal["flat", "percent", "per_second", "percent_of_max_per_second"]


class StatFieldData(ExportModel):
    """One numeric export field that contributes to a catalogue stat."""

    source: StatSource
    field: str = Field(min_length=1)
    modifier: StatModifier
    curve: Literal["base", "per_level"] | None


class StatPerPointData(ExportModel):
    """The amount a stat's getter adds per point of another stat."""

    stat_id: str = Field(min_length=1)
    amount: float


class StatData(ExportModel):
    """Names, formatting and numeric field mappings exported for one stat."""

    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    name_key: str | None
    item_name: str | None
    item_label: str | None
    weapon_item_name: str | None
    override_reason: str | None
    format: Literal["integer", "percent", "decimal"]
    min_value: float | None
    max_value: float | None
    pool_id: str | None
    per_point_of: list[StatPerPointData]
    fields: list[StatFieldData]


class NonStatFieldData(ExportModel):
    """A numeric export field excluded from character stats, with its reason."""

    source: StatSource
    field: str = Field(min_length=1)
    reason: str = Field(min_length=1)


class StatCatalogData(ExportModel):
    """The complete exported stat vocabulary and numeric field inventory."""

    stats: list[StatData] = Field(min_length=1)
    non_stat_fields: list[NonStatFieldData]


# =============================================================================
# Monster Models
# =============================================================================


class MonsterDrop(ExportModel):
    """Item drop from a monster."""

    item_id: str
    rate: float = Field(ge=0.0, le=1.0)


class MonsterSpawnData(ExportModel):
    """A monster spawn from monster_spawns.json."""

    id: str
    monster_id: str
    variant_id: str
    zone_id: str
    sub_zone_id: str | None = None
    position: Position
    level: int = Field(ge=1)
    loot_zone_number: int = Field(ge=0)

    # Movement and patrol
    move_probability: float
    move_distance: float
    is_patrolling: bool
    patrol_waypoints: list[Any]


class MonsterData(ExportModel):
    """The values from monsters.json that are the same for all monsters with the name."""

    id: str
    name: str
    type_name: str
    class_name: str
    zone_bestiary: str  # Manually set zone name for bestiary display
    boss_fatecharm_id: str | None

    # Classification flags
    is_boss: bool
    is_world_boss: bool
    is_elite: bool
    is_fabled: bool
    is_hunt: bool
    is_dummy: bool
    is_summoned_pet: bool
    is_forgotten_altar_event: bool
    # The season the monster spawns in, or None when it spawns all year.
    season: str | None

    # Combat traits
    speed: float
    # Combat.fearImmune: fear never lands. Bosses refuse fear regardless.
    fear_immune: bool
    see_invisibility: bool
    is_immune_debuffs: bool
    flee_on_low_hp: bool
    no_aggro_monster: bool
    has_aura: bool

    # Spawning
    is_summonable: bool
    does_respawn: bool
    spawn_time_start: int
    spawn_time_end: int

    # Messages
    aggro_message_probability: float
    summon_message: str = ""

    # Lore (boss-specific)
    lore_boss: str = ""


class MonsterVariantData(ExportModel):
    """One set of values from monster_variants.json. Monsters with the same name can have several."""

    id: str
    monster_id: str
    # Only for the Spectral Goblet, which a boss copies from its prefab.
    template_level: int | None = Field(default=None, ge=1)

    # Stat scaling (LinearInt/LinearFloat: actual = base + per_level * (level - 1))
    health_base: int
    health_per_level: int
    health_multiplier: float
    health_regen_base: int
    damage_base: int
    damage_per_level: int
    magic_damage_base: int
    magic_damage_per_level: int
    defense_base: int
    defense_per_level: int
    magic_resist_base: int
    magic_resist_per_level: int
    poison_resist_base: int
    poison_resist_per_level: int
    fire_resist_base: int
    fire_resist_per_level: int
    cold_resist_base: int
    cold_resist_per_level: int
    disease_resist_base: int
    disease_resist_per_level: int
    block_chance_base: float
    block_chance_per_level: float
    critical_chance_base: float
    critical_chance_per_level: float
    accuracy_base: float
    accuracy_per_level: float
    mana_base: int
    mana_per_level: int

    # Movement and detection
    aggro_range: float
    follow_distance: float

    # Combat flags
    yell_friends: bool

    # Spawning and respawn
    death_time: float = Field(ge=0)
    respawn_time: float = Field(ge=0)
    respawn_probability: float = Field(ge=0, le=1)

    # The monster that can spawn when this one dies
    on_death_variant_id: str | None = None
    on_death_level: int | None = None
    on_death_loot_zone_number: int | None = None
    on_death_probability: float

    # Loot and rewards
    gold_min: int = Field(ge=0)
    gold_max: int = Field(ge=0)
    probability_drop_gold: float = Field(ge=0, le=1)
    exp_multiplier: float
    drops: list[MonsterDrop]

    # Messages and interactions
    aggro_messages: list[str]

    # Faction changes
    improve_faction: list[str]
    decrease_faction: list[str]

    # Skills (skill_ids[0] is default attack, [1+] are special abilities)
    skill_ids: list[str]


# =============================================================================
# Pet Models (familiars, animal pets, mercenaries from pets.json)
# =============================================================================


class PetData(ExportModel):
    """Pet data from pets.json (familiars, animal pets, and mercenaries)."""

    id: str
    name: str
    is_mercenary: bool = False
    is_familiar: bool = False
    type_monster: str
    level: int
    # Level.max: a summoned non-familiar pet takes its owner's level up to this cap.
    level_max: int
    # Health.multiplierHealth: maximum Health is round(base Health at level × this).
    health_multiplier: float
    mana: int = 0
    energy: int = 0
    damage: int = 0
    magic_damage: int = 0
    defense: int = 0
    magic_resist: int = 0
    poison_resist: int = 0
    fire_resist: int = 0
    cold_resist: int = 0
    disease_resist: int = 0
    block_chance: float = 0.0
    accuracy: float = 0.0
    critical_chance: float = 0.0
    # Combat.fearImmune: fear never lands on this pet.
    fear_immune: bool = False
    has_buffs: bool = False
    has_heals: bool = False
    # Pet.seekTargetBack: whether the pet may reposition behind its target.
    seek_target_back: bool = True
    # NecromancerPetStats keeps the pet at its owner's level and adds a bonus per
    # owner veteran point.
    has_necromancer_pet_stats: bool = False
    # The heal a Paladin mercenary casts on itself at low Health, with its own cooldown.
    emergency_heal_skill_id: str | None = None
    emergency_heal_cooldown: float = 0.0
    icon_path: str
    skill_ids: list[str] = []
    innate_skill_ids: list[str] = []

    # Stat scaling (LinearInt/LinearFloat: actual = base + per_level * (level - 1))
    health_base: int = 0
    health_per_level: int = 0
    mana_base: int = 0
    mana_per_level: int = 0
    energy_base: int = 0
    energy_per_level: int = 0
    base_mana_recovery_rate: int = 0
    base_energy_recovery_rate: int = 0
    damage_base: int = 0
    damage_per_level: int = 0
    magic_damage_base: int = 0
    magic_damage_per_level: int = 0
    defense_base: int = 0
    defense_per_level: int = 0
    magic_resist_base: int = 0
    magic_resist_per_level: int = 0
    poison_resist_base: int = 0
    poison_resist_per_level: int = 0
    fire_resist_base: int = 0
    fire_resist_per_level: int = 0
    cold_resist_base: int = 0
    cold_resist_per_level: int = 0
    disease_resist_base: int = 0
    disease_resist_per_level: int = 0
    block_chance_base: float = 0.0
    block_chance_per_level: float = 0.0
    accuracy_base: float = 0.0
    accuracy_per_level: float = 0.0
    critical_chance_base: float = 0.0
    critical_chance_per_level: float = 0.0


# =============================================================================
# Item Models
# =============================================================================


class ChestReward(ExportModel):
    """Reward from opening a chest."""

    item_id: str
    probability: float = Field(ge=0, le=1)
    scales_with_treasure_hunter: bool


class ItemData(ExportModel):
    """Item data from items.json"""

    # Developer comments stay in the private export. They can name withheld items.
    unused_fields = frozenset({"comments"})

    id: str
    name: str
    item_type: str
    quality: int  # 0-5 (Common, Uncommon, Magic, Epic, Legendary, Mythic)
    level_required: int = 0
    item_level: int
    primal_essence_value: int | None
    class_required: list[str] = []
    faction_required_to_buy: int = 0
    adventuring_level_needed: float = 0.0
    is_key: bool = False
    ignore_journal: bool = False
    is_chest_key: bool = False
    has_gather_quest: bool = False
    max_stack: int = 1
    buy_price: int = 0
    sell_price: int = 0
    buy_token_id: str | None = None
    sellable: bool = True
    tradable: bool = True
    destroyable: bool = True
    is_quest_item: bool = False
    infinite_charges: bool = False
    cooldown: float = 0.0
    cooldown_category: str | None = None
    icon_path: str = ""
    tooltip: str = ""

    # Consumable properties
    usage_health: int = 0
    usage_mana: int = 0
    usage_energy: int = 0
    usage_experience: int = 0
    usage_pet_health: int = 0
    potion_buff_level: int = 0
    food_buff_level: int = 0
    book_strength_gain: int = 0
    book_dexterity_gain: int = 0
    book_constitution_gain: int = 0
    book_intelligence_gain: int = 0
    book_wisdom_gain: int = 0
    book_charisma_gain: int = 0
    is_repair_kit: bool = False
    scroll_instant_use: bool = False
    mount_speed: float = 0.0
    backpack_slots: int = 0
    backpack_is_unique: bool = False
    travel_zone_id: int = 0
    pack_final_amount: int = 0

    # Pack/chest/weapon/relic properties
    pack_final_item_id: str | None = None
    chest_num_items: int = 0
    relic_buff_id: str | None = None
    relic_buff_level: int = 0
    is_ornamentation_token: bool = False
    structure_price: int = 0
    weapon_delay: int = 0
    weapon_proc_effect_probability: float = 0.0
    weapon_proc_on_spell_cast: bool = False
    weapon_proc_on_direct_heal: bool = False
    weapon_mining_success_bonus: float = 0.0
    ammo_damage_type: str | None = None
    ammo_crafted_arrow: bool = False
    # Repair gold per missing durability point; 0 uses the sell-price formula.
    repair_gold_per_durability: int = 0
    fragment_amount_needed: int = 0

    # Equipment properties (continued)
    slot: str = ""  # e.g., "Ammo", "Head", "Chest"
    weapon_category: str = ""  # e.g., "Ammo", "Sword", "Bow"
    stats: dict[
        str, Any
    ] = {}  # Equipment stats (strength, constitution, defense, etc.)
    is_costume: bool = False

    # Consumable/special item properties (continued)
    # No item of the game summons monsters. A value stops the build, because the site doesn't show it.
    spawned_monsters: None = None
    potion_buff_id: str | None = None  # Buff applied by potion (e.g., "bandages")
    food_buff_id: str | None = None  # Buff applied by food (e.g., "burning_tempest")
    food_type: str | None = None  # Type of food (e.g., "Drink")
    scroll_skill_id: str | None = None  # Skill granted by scroll (e.g., "blushburst")
    book_text: str | None = None  # Lore text for books

    # Item generation/crafting
    random_items: list[str] = []  # Pool of random items (e.g., gem types)
    fragment_result_item_id: str | None = None  # Item created when fragments combine
    merge_items_needed_ids: list[str] = []  # Items required for merge
    merge_result_item_id: str | None = None  # Item created from merge

    # Augment properties
    augment_armor_set_item_ids: list[str] = []  # Items in armor set
    augment_armor_set_name: str | None = None  # Display name of armor set
    augment_skill_bonuses: list[
        Any
    ] = []  # Skill bonuses from set (e.g., [{'skill_id': 'tactics_of_war', 'level_bonus': 1}])
    augment_is_defensive: bool | None = (
        None  # None for non-augments; True=Defensive (armor slots), False=Offensive (weapon slots)
    )
    augment_next_quality_id: str | None = None
    recipe_potion_learned_id: str | None = None  # Potion unlocked by recipe

    # Weapon properties
    weapon_proc_effect_id: str | None = (
        None  # Effect triggered on hit (e.g., "plaguebringer_touch")
    )
    weapon_required_ammo_id: str | None = None  # Ammo type required (e.g., "arrow")

    # Travel item properties
    travel_destination: Position | None = None  # Teleport coordinates
    travel_destination_name: str | None = None  # Display name of destination

    # Treasure map properties
    treasure_map_image_location: str | None = (
        None  # Image identifier (e.g., "TreasureMap4")
    )
    treasure_map_reward_id: str | None = None  # Reward chest item ID

    # Chest rewards
    chest_rewards: list[ChestReward] = []

    # =============================================================================
    # NPC Models
    # =============================================================================
    @field_validator("stats", mode="before")
    @classmethod
    def _present_stats(cls, value: Any) -> Any:
        """Keep the values an item has. One that is no equipment is exported with null."""
        return {key: stat for key, stat in (value or {}).items() if stat is not None}


class NpcItemSale(ExportModel):
    """Item sold by NPC."""

    item_id: str
    price: int
    currency_item_id: str | None = None


class NpcRoles(ExportModel):
    """NPC roles/functions."""

    is_merchant: bool = False
    can_repair_equipment: bool = False
    is_bank: bool = False
    is_skill_master: bool = False
    is_veteran_master: bool = False
    is_reset_attributes: bool = False
    is_soul_binder: bool = False
    is_inkeeper: bool = False
    is_taskgiver_adventurer: bool = False
    is_merchant_adventurer: bool = False
    is_recruiter_mercenaries: bool = False
    is_guard: bool = False
    is_faction_vendor: bool = False
    is_essence_trader: bool = False
    is_priestess: bool = False
    is_barber: bool = False
    is_augmenter: bool = False
    is_guild_management: bool = False
    # Source: server-scripts/Npc.cs:madMageTowerEntry — explicit Chambers entry service.
    is_chambers_of_chaos_keeper: bool = False


class NpcQuestOffer(ExportModel):
    quest_id: str = Field(min_length=1)
    offer_index: int = Field(ge=0)
    accept_here: bool
    complete_here: bool


class NpcSpawnData(ExportModel):
    """NPC spawn point from npc_spawns.json"""

    id: str
    npc_id: str
    zone_id: str
    sub_zone_id: str | None = None
    position: Position

    # Can differ between the spawns of an NPC
    health_base: int
    health_per_level: int
    quest_offers: list[NpcQuestOffer]
    improve_faction: list[str]
    decrease_faction: list[str]
    welcome_messages: list[str]
    shout_messages: list[str]

    # Movement and patrol (location-specific)
    origin_follow_position: Position | None = None
    follow_distance: float = 0.0
    move_distance: float = 0.0
    move_probability: float = 0.0
    patrol_waypoints: list[Any] = []

    # Teleport (spawn-specific destination for teleporter NPCs)
    teleport_zone_id: str | None = None
    teleport_destination: Position | None = None
    teleport_price: int = 0
    teleport_message: str | None = None

    @field_validator("quest_offers")
    @classmethod
    def unique_native_quest_offer_indices(
        cls, offers: list[NpcQuestOffer]
    ) -> list[NpcQuestOffer]:
        indices = [offer.offer_index for offer in offers]
        if len(indices) != len(set(indices)):
            raise ValueError("NPC quest offer indices must be unique")
        return offers


class NpcRollData(ExportModel):
    """The values the game rolls for an NPC it copies into the world around players."""

    level_min: int = Field(ge=1)
    level_max: int
    # How many levels a copy can differ from the player it appears for, or None
    # when its level ignores the player.
    player_level_offset: int | None = Field(ge=0)
    generated_name: bool
    look_npc_ids: list[str] = Field(min_length=1)

    @model_validator(mode="after")
    def _level_range(self) -> "NpcRollData":
        if self.level_max < self.level_min:
            raise ValueError("A rolled NPC's highest level is below its lowest")
        return self


class NpcData(ExportModel):
    """NPC data from npcs.json"""

    id: str
    name: str
    faction: str | None = None
    race: str | None = None

    # Roles
    roles: NpcRoles = NpcRoles()

    # Race this recruiter always hires. Empty when the NPC recruits no
    # mercenaries or states no preference.
    preferred_mercenary_race: str = ""

    # Set only for an NPC without a spawn. For the others, see NpcSpawnData.
    quest_offers: list[NpcQuestOffer] | None = None
    improve_faction: list[str] | None = None
    decrease_faction: list[str] | None = None
    welcome_messages: list[str] | None = None
    shout_messages: list[str] | None = None
    health_base: int | None = None
    health_per_level: int | None = None

    # What they offer
    items_sold: list[NpcItemSale] = []

    # Base stats
    level: int = 1
    mana: int = 0

    # Combat stats (calculated at base level)
    damage: int = 0
    magic_damage: int = 0
    defense: int = 0
    magic_resist: int = 0
    poison_resist: int = 0
    fire_resist: int = 0
    cold_resist: int = 0
    disease_resist: int = 0
    block_chance: float = 0.0
    critical_chance: float = 0.0
    accuracy: float = 0.0

    # Stat scaling (LinearInt: actual = base + bonus_per_level * (level - 1))
    mana_base: int = 0
    mana_per_level: int = 0
    damage_base: int = 0
    damage_per_level: int = 0
    magic_damage_base: int = 0
    magic_damage_per_level: int = 0
    defense_base: int = 0
    defense_per_level: int = 0
    magic_resist_base: int = 0
    magic_resist_per_level: int = 0
    poison_resist_base: int = 0
    poison_resist_per_level: int = 0
    fire_resist_base: int = 0
    fire_resist_per_level: int = 0
    cold_resist_base: int = 0
    cold_resist_per_level: int = 0
    disease_resist_base: int = 0
    disease_resist_per_level: int = 0
    block_chance_base: float = 0.0
    block_chance_per_level: float = 0.0
    critical_chance_base: float = 0.0
    critical_chance_per_level: float = 0.0
    accuracy_base: float = 0.0
    accuracy_per_level: float = 0.0

    # Combat flags
    invincible: bool = False
    see_invisibility: bool = False
    is_summonable: bool = False
    flee_on_low_hp: bool = False
    # The season the NPC appears in, or None when it is present all year.
    season: str | None
    is_notable: bool = False

    # Monster-like properties
    respawn_dungeon_id: int = 0
    gold_required_respawn_dungeon: int = 0
    respawn_probability: float = 1.0
    can_hide_after_spawn: bool = False
    respawn_time: float = 0.0
    gold_min: int = 0
    gold_max: int = 0
    probability_drop_gold: float = 0.0
    drops: list[MonsterDrop] = []

    # Messages
    aggro_messages: list[str] = []
    aggro_message_probability: float = 0.0
    summon_message: str = ""

    # Skills (for guards and hostile NPCs)
    skill_ids: list[str] = []

    # The rules the game rolls the level, name and look by, or None when they
    # are the NPC's own.
    rolled: NpcRollData | None = None


# =============================================================================
# Quest Models
# =============================================================================


class QuestObjective(ExportModel):
    """Quest objective."""

    type: str
    amount: int = 1
    zone_id: str | None = None
    position: Position | None = None


class QuestRewardItem(ExportModel):
    """Item reward from quest."""

    item_id: str
    class_specific: str | None = None
    # One of an epic weapon quest's reward choices: the player picks one on completion.
    choice: bool = False
    # For a choice, the weapon its unpowered blank becomes once crafted. Not stored.
    choice_weapon_id: str | None = None


class QuestRewards(ExportModel):
    """Quest rewards."""

    gold: int = 0
    exp: int = 0
    items: list[QuestRewardItem] = []


class QuestProfessionRequirement(ExportModel):
    """A profession level an epic gather quest needs before it completes."""

    profession_id: str = Field(min_length=1)
    minimum_percent: int = Field(ge=0, le=100)


class QuestData(ExportModel):
    """Quest data from quests.json"""

    # The loader keeps declared fields only, so an undeclared export field would vanish.
    id: str
    name: str
    quest_type: str
    level_required: int = 0
    level_recommended: int = 0
    # Total veteran points before the Adventurer offers this quest; 0 means no gate.
    veteran_level_recommended: int = Field(default=0, ge=0)
    zone_id_final_npc: int = -1
    zone_id_quest_action: int = -1
    finish_quest_locations: list[Any] = []
    is_main_quest: bool = False
    is_epic_quest: bool = False
    is_adventurer_quest: bool = False
    is_repeatable: bool = False
    race_requirements: list[str] = []
    class_requirements: list[str] = []
    faction_requirements: list[Any] = []
    objectives: list[QuestObjective] = []
    rewards: QuestRewards = QuestRewards()
    tooltip: str = ""
    tooltip_complete: str = ""

    start_npc_id: str | None = None
    end_npc_id: str | None = None
    predecessor_ids: list[str] = []

    # Quest specifics
    kill_target_1_id: str | None = None
    kill_target_2_id: str | None = None
    kill_amount_1: int = 0
    kill_amount_2: int = 0
    gather_item_1_id: str | None = None
    gather_item_2_id: str | None = None
    gather_item_3_id: str | None = None
    gather_amount_1: int = 0
    gather_amount_2: int = 0
    gather_amount_3: int = 0
    gather_items: list[Any] = []  # Structured gather objectives
    required_items: list[Any] = []  # Items required to start quest
    equip_items: list[str] = []  # Items to equip for quest
    given_item_on_start_id: str | None = None  # Item given when quest starts
    remove_items_on_complete: bool = False
    # Epic gather quests also need books read and profession levels.
    required_book_ids: list[str] = []
    profession_requirements: list[QuestProfessionRequirement] = []
    is_find_npc_quest: bool = False
    potions_amount: int = 0
    potion_item_id: str | None = None  # Potion brewing quest
    increase_alchemy_skill: float = 0.0
    discovered_location: str | None = None  # Discovery text
    discovered_location_zone_id: str | None = (
        None  # Zone where discovery trigger is located
    )
    discovered_location_sub_zone_id: str | None = (
        None  # Sub-zone where discovery trigger is located
    )
    discovered_location_position: Position | None = (
        None  # Center of the discovery trigger
    )
    discovered_location_area: TriggerArea | None = (
        None  # Trigger shape the player enters to complete the quest
    )
    tracking_quest_location: str | None = None  # Location tracking text


# =============================================================================
# Skill Models
# =============================================================================


class SkillBonus(ExportModel):
    """Skill bonus value that scales with level."""

    base_value: int | float = 0
    bonus_per_level: int | float = 0


class SkillData(ExportModel):
    """Skill data from skills.json"""

    # The loader keeps declared fields only, so an undeclared export field would vanish.
    id: str
    name: str
    skill_type: str
    tier: int = 0
    max_level: int = 1
    player_classes: list[str] = []  # Classes that have this skill
    class_skill_positions: dict[str, int] = {}
    level_required: int = 0
    level_requirement: SkillBonus | None = None
    required_skill_points: int = 0
    skill_point_cost: SkillBonus | None = None
    required_spent_points: int = 0
    prerequisite_skill_id: str | None = None
    prerequisite_level: int = 0
    prerequisite2_skill_id: str | None = None
    prerequisite2_level: int = 0
    required_weapon_category: str = ""
    required_weapon_category2: str = ""
    mana_cost: SkillBonus | None = None
    energy_cost_reduction: float = Field(default=0, ge=0, le=1)
    energy_cost: SkillBonus | None = None
    cooldown: SkillBonus | None = None
    cast_time: SkillBonus | None = None
    cast_range: SkillBonus | None = None
    learn_default: bool = False
    show_cast_bar: bool = False
    cancel_cast_if_target_died: bool = True
    allow_dungeon: bool = True
    tooltip_template: str = ""
    icon_path: str = ""

    # Skill types and flags
    is_spell: bool = False
    is_veteran: bool = False
    is_mercenary_skill: bool = False
    is_pet_skill: bool = False
    is_scroll: bool = False
    is_assassination_skill: bool = False
    is_manaburn_skill: bool = False
    is_balance_health: bool = False
    is_resurrect_skill: bool = False
    is_only_for_magic_classes: bool = False
    is_permanent: bool = False
    is_avatar_war: bool = False
    is_enrage: bool = False
    is_familiar: bool = False
    followup_default_attack: bool = False
    base_skill: bool = False
    affects_random_target: bool = False
    # AreaDamageSkill.projectile is set; projectile hits omit the caster's maximum Health threat.
    area_projectile: bool
    is_aura: bool = False
    is_teleport: bool = False
    is_relic: bool = False
    scales_with_charisma: bool = False
    # Multiplier on the bonus a Charisma-scaled buff gains from Charisma.
    armor_penetration: float = Field(default=0, ge=0, le=1)
    spell_haste_charisma_multiplier: float = Field(default=1, ge=0)
    mercenary_rank_bonuses: list[float] | None = Field(
        default=None, min_length=3, max_length=3
    )
    mercenary_spell_haste_rank_bonuses: list[float] | None = Field(
        default=None, min_length=3, max_length=3
    )
    charisma_power_bonus_multiplier: float = Field(default=1.0, ge=0.0)
    damage_over_time_bonus_per_charisma_point: float = Field(default=0.0, ge=0.0)
    scales_with_intelligence: bool = False
    poison_disease_scales_with_intelligence: bool = False
    damage_over_time_bonus_per_intelligence_point: float = Field(default=0.0, ge=0.0)
    lifetap_healing_percent_bonus: SkillBonus | None = None
    is_bard_song: bool = False
    is_bard_charm: bool = False
    is_bard_final_cadence: bool = False
    is_bard_virtuosity: bool = False
    additional_damage_percent_per_song: float = 0.0
    charmed_damage_percent: SkillBonus | None = None
    additional_active_bard_songs: int = 0
    unlimited_active_bard_songs: bool = False
    bard_song_duration_bonus_per_level: float = 0.0
    extra_gather_item_chance: float = 0.0
    food_and_drink_buff_duration_bonus_per_level: float = 0.0
    damage_over_time_execute_bonus: SkillBonus | None = None
    area_object_size: float = 0.0
    area_object_delay_damage: float = 0.0
    area_objects_to_spawn: int = 0
    # ChanneledTargetDamageSkill damage pulses; 0 for a skill that is not channeled.
    channel_pulses: int = Field(default=0, ge=0)

    # Damage
    damage: SkillBonus | None = None
    damage_percent: SkillBonus | None = None
    damage_type: DamageType | None = None
    damage_over_time_type: DamageType | None = None
    damage_shield_type: DamageType | None = None
    lifetap_percent: SkillBonus | None = None
    aggro: SkillBonus | None = None
    break_armor_prob: float = 0.0

    # Crowd control
    knockback_chance: SkillBonus | None = None
    knockback_distance: float = 0.0
    stun_chance: SkillBonus | None = None
    stun_time: SkillBonus | None = None
    fear_chance: SkillBonus | None = None
    fear_time: SkillBonus | None = None

    # Healing
    heals_health: SkillBonus | None = None
    heals_mana: SkillBonus | None = None
    can_heal_self: bool = False
    can_heal_others: bool = False

    # Necromancer skill classes. health_cost_percent is the share of maximum Health
    # that Blood Pact or Death Bloom spends.
    is_necromancer_blood_pact: bool = False
    is_necromancer_death_bloom: bool = False
    is_necromancer_pet_buff: bool = False
    is_necromancer_reaper_form: bool = False
    health_cost_percent: SkillBonus | None = None
    mana_restored_percent: SkillBonus | None = None
    healing_percent: SkillBonus | None = None
    healing_percent_per_intelligence: float = Field(default=0.0, ge=0.0)

    # Paladin skill classes. The aura kind is None for every other skill.
    conviction_cost: int = Field(default=0, ge=0)
    paladin_aura_kind: (
        Literal["Devotion", "Retribution", "Sanctuary", "Mercy"] | None
    ) = None
    paladin_aura_strength: SkillBonus | None = None
    paladin_aura_percent_per_wisdom: float = 0.0
    paladin_aura_empower_duration: float = 0.0
    paladin_undead_damage_bonus: float = 0.0
    paladin_beacon_healing_percent: SkillBonus | None = None
    paladin_guardian_reduction: SkillBonus | None = None
    paladin_party_reduction: SkillBonus | None = None
    paladin_party_empowered_duration: float = 0.0
    paladin_empowered_ward_per_wisdom: float = 0.0
    paladin_afterglow_reduction: int = 0
    paladin_afterglow_hit_limit: int = 0
    paladin_afterglow_hit_limit_per_wisdom: int = 0
    paladin_sacrifice_share: SkillBonus | None = None
    paladin_devotion_bonus: SkillBonus | None = None

    # TargetBuffSkill-specific
    can_buff_self: bool = False
    can_buff_others: bool = False
    is_double_exp_spell: bool = False
    also_buff_active_pet: bool = False
    is_toggle_stance: bool = False

    # Buff/debuff
    duration_base: float = 0.0
    duration_per_level: float = 0.0
    # Seconds added at the highest rank only.
    max_rank_duration_bonus: float = 0.0
    # Ward capacity per point of the caster's buff attribute.
    ward_per_attribute: float = 0.0
    remain_after_death: bool = False
    buff_category: str = ""
    is_invisibility: bool = False
    ignores_see_invisibility: bool = False
    is_undead_illusion: bool = False
    illusion_race: str | None = None
    is_mana_shield: bool = False
    is_poison_debuff: bool = False
    is_fire_debuff: bool = False
    is_cold_debuff: bool = False
    is_disease_debuff: bool = False
    is_melee_debuff: bool = False
    is_magic_debuff: bool = False
    fixed_proc_power: bool = False
    is_cleanse: bool = False
    is_dispel: bool = False
    is_blindness: bool = False
    prob_ignore_cleanse: float = 0.0
    is_decrease_resists_skill: bool = False

    # Stat bonuses
    health_max_bonus: SkillBonus | None = None
    health_max_percent_bonus: SkillBonus | None = None
    mana_max_bonus: SkillBonus | None = None
    mana_max_percent_bonus: SkillBonus | None = None
    energy_max_bonus: SkillBonus | None = None
    damage_bonus: SkillBonus | None = None
    damage_percent_bonus: SkillBonus | None = None
    magic_damage_bonus: SkillBonus | None = None
    magic_damage_percent_bonus: SkillBonus | None = None
    defense_bonus: SkillBonus | None = None
    magic_resist_bonus: SkillBonus | None = None
    poison_resist_bonus: SkillBonus | None = None
    fire_resist_bonus: SkillBonus | None = None
    cold_resist_bonus: SkillBonus | None = None
    disease_resist_bonus: SkillBonus | None = None
    block_chance_bonus: SkillBonus | None = None
    accuracy_bonus: SkillBonus | None = None
    critical_chance_bonus: SkillBonus | None = None
    critical_resist_bonus: SkillBonus | None = None
    haste_bonus: SkillBonus | None = None
    spell_haste_bonus: SkillBonus | None = None
    health_percent_per_second_bonus: SkillBonus | None = None
    healing_per_second_bonus: SkillBonus | None = None
    mana_percent_per_second_bonus: SkillBonus | None = None
    mana_per_second_bonus: SkillBonus | None = None
    energy_percent_per_second_bonus: SkillBonus | None = None
    energy_per_second_bonus: SkillBonus | None = None
    speed_bonus: SkillBonus | None = None
    damage_shield: SkillBonus | None = None
    cooldown_reduction_percent: SkillBonus | None = None
    heal_on_hit_percent: SkillBonus | None = None
    strength_bonus: SkillBonus | None = None
    intelligence_bonus: SkillBonus | None = None
    dexterity_bonus: SkillBonus | None = None
    charisma_bonus: SkillBonus | None = None
    wisdom_bonus: SkillBonus | None = None
    constitution_bonus: SkillBonus | None = None
    ward_bonus: SkillBonus | None = None
    fear_resist_chance_bonus: SkillBonus | None = None
    fear_resist_chance_bonus_cap: float = 0.0

    # Misc
    skill_aggro_message: str = ""
    pet_id: str | None = None
    archer_pet_id: str | None = None
    reaper_pet_id: str | None = None

    # SummonSkillMonsters fields (skill_type = "summon_monsters", boss add-summoning)
    summoned_monster_id: str | None = None
    summoned_variant_id: str | None = None
    summoned_monster_level: int | None = None
    summon_count_per_cast: int | None = None  # -1 = based on aggro count
    max_active_summons: int | None = None


# =============================================================================
# Class Models
# =============================================================================


class ClassData(ExportModel):
    """Class data merged from classes.json (manual) + classes_combat.json (exported)."""

    # The compendium doesn't show how fast a class recovers Mana or Rage.
    unused_fields = frozenset({"base_mana_recovery_rate", "base_energy_recovery_rate"})

    id: str
    name: str
    description: str
    primary_role: str
    secondary_role: str | None = None
    difficulty: int  # 1-3 (Easy, Medium, Hard)
    resource_type: str  # "mana", "energy" or "songs"
    compatible_races: list[str]

    # Combat stats from classes_combat.json (LinearInt: actual = base + per_level * (level - 1))
    base_health_value: int = 0
    base_health_per_level: int = 0
    base_mana_value: int = 0
    base_mana_per_level: int = 0
    base_energy_value: int = 0
    base_energy_per_level: int = 0
    base_damage_value: int = 0
    base_damage_per_level: int = 0
    base_magic_damage_value: int = 0
    base_magic_damage_per_level: int = 0
    base_defense_value: int = 0
    base_defense_per_level: int = 0
    base_magic_resist_value: int = 0
    base_magic_resist_per_level: int = 0
    base_poison_resist_value: int = 0
    base_poison_resist_per_level: int = 0
    base_fire_resist_value: int = 0
    base_fire_resist_per_level: int = 0
    base_cold_resist_value: int = 0
    base_cold_resist_per_level: int = 0
    base_disease_resist_value: int = 0
    base_disease_resist_per_level: int = 0
    base_block_chance_value: float = 0
    base_block_chance_per_level: float = 0
    base_accuracy_value: float = 0
    base_accuracy_per_level: float = 0
    base_critical_chance_value: float = 0
    base_critical_chance_per_level: float = 0


EquipmentCategory = Literal[
    "Head",
    "Ear",
    "Chest",
    "Legs",
    "Ring",
    "Hands",
    "Neck",
    "Belt",
    "Feet",
    "Artifact",
    "Weapon",
    "Shield",
    "Bracers",
    "Charm",
    "Bow",
    "Instrument",
]


class EquipmentSlotData(ExportModel):
    """Accepted item category for one player or mercenary equipment slot."""

    owner_type: Literal["player", "mercenary"]
    owner_id: str = Field(min_length=1)
    slot_index: int = Field(ge=0)
    accepted_category: EquipmentCategory


class GameGuideArticleData(ExportModel):
    """One article of the in-game Adventurer's Guide, in English."""

    id: str = Field(min_length=1)
    category: str = Field(min_length=1)
    title: str = Field(min_length=1)
    body: str = Field(min_length=1)


class AttributeValuesData(ExportModel):
    """Six base attributes at one progression point."""

    strength: int = Field(ge=0)
    constitution: int = Field(ge=0)
    dexterity: int = Field(ge=0)
    intelligence: int = Field(ge=0)
    wisdom: int = Field(ge=0)
    charisma: int = Field(ge=0)


class RaceProgressionData(ExportModel):
    """Starting attributes for one playable race."""

    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    starting_attributes: AttributeValuesData


class ClassLevelProgressionData(ExportModel):
    """Cumulative automatic class attributes at one level."""

    class_id: str = Field(min_length=1)
    level: int = Field(ge=1)
    automatic_attributes: AttributeValuesData


class LevelBudgetData(ExportModel):
    """Normal skill and attribute points earned by one level."""

    level: int = Field(ge=1)
    normal_skill_points: int = Field(ge=0)
    attribute_points: int = Field(ge=0)


class ProgressionExportData(ExportModel):
    """Character progression rules from progression.json."""

    max_level: int = Field(ge=1)
    max_veteran_points: int = Field(ge=0)
    attribute_points_per_veteran: int = Field(ge=0)
    veteran_skill_points_per_veteran: int = Field(ge=0)
    races: list[RaceProgressionData] = Field(min_length=1)
    class_levels: list[ClassLevelProgressionData] = Field(min_length=1)
    level_budgets: list[LevelBudgetData] = Field(min_length=1)


# =============================================================================
# Chambers of Chaos Models
# =============================================================================


class ChambersEncounterGroupData(ExportModel):
    """One configured encounter group, whose support monster is optional."""

    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    guards_monster_id: str = Field(min_length=1)
    support_monster_id: str | None = None


class ChambersCompletionExperienceData(ExportModel):
    """Experience for finishing a run, by the player's level at the guardian's death."""

    level: int = Field(ge=1)
    experience: int = Field(ge=0)


class ChambersLevelBonusData(ExportModel):
    """Highest enemy level above the player's, by total veteran points."""

    veteran_points: int = Field(ge=0)
    bonus: int = Field(ge=0)


class ChambersScalingData(ExportModel):
    """The game's Health and Power for one enemy level, veteran total and room."""

    enemy_level: int = Field(ge=1)
    veteran_points: int = Field(ge=0)
    room_index: int = Field(ge=0)
    guardian: bool
    health: int = Field(ge=0)
    power: int = Field(ge=0)


class ChambersRewardBandData(ExportModel):
    """A uniform guardian reward quantity for a range of entry facts."""

    minimum_level: int = Field(ge=1)
    maximum_level: int | None = Field(default=None, ge=1)
    minimum_veteran_points: int = Field(ge=0)
    maximum_veteran_points: int | None = Field(default=None, ge=0)
    minimum_quantity: int = Field(ge=1)
    maximum_quantity: int = Field(ge=1)
    distribution: Literal["uniform_integer"]

    @model_validator(mode="after")
    def _ordered(self) -> "ChambersRewardBandData":
        if self.minimum_quantity > self.maximum_quantity:
            raise ValueError("reward band quantity range is reversed")
        if (
            self.maximum_level is not None and self.maximum_level < self.minimum_level
        ) or (
            self.maximum_veteran_points is not None
            and self.maximum_veteran_points < self.minimum_veteran_points
        ):
            raise ValueError("reward band domain is reversed")
        return self


class ChambersEnemyLevelOffsetData(ExportModel):
    """One weighted enemy level offset from the player's level."""

    offset: int
    weight: int = Field(ge=1)
    ordinary: bool
    guardian: bool


class ChambersRandomProbeData(ExportModel):
    """One seeded game call, kept to check the tables rather than to publish."""

    seed: int
    player_level: int
    veteran_points: int
    guardian: bool
    reward: int = Field(ge=0)
    enemy_level: int


class ChambersTrialProbeData(ExportModel):
    seed: int
    trials: list[str] = Field(min_length=1)


class ChambersRulesData(ExportModel):
    """The Chambers rule constants and the tables the game's own calls produced."""

    room_count: int = Field(ge=1)
    run_duration_seconds: int = Field(ge=1)
    minimum_level: int = Field(ge=1)
    wave_count: int = Field(ge=1)
    maximum_hunt_targets: int = Field(ge=1)
    maximum_clear_targets: int = Field(ge=1)
    puzzle_penalty_guards: int = Field(ge=0)
    combat_experience_multiplier: int = Field(ge=1)
    player_levels: list[int] = Field(min_length=1)
    veteran_points: list[int] = Field(min_length=1)
    enemy_levels: list[int] = Field(min_length=1)
    room_indices: list[int] = Field(min_length=1)
    completion_experience: list[ChambersCompletionExperienceData] = Field(min_length=1)
    maximum_enemy_level_bonus: list[ChambersLevelBonusData] = Field(min_length=1)
    scaling: list[ChambersScalingData] = Field(min_length=1)
    reward_bands: list[ChambersRewardBandData] = Field(min_length=1)
    enemy_level_offsets: list[ChambersEnemyLevelOffsetData] = Field(min_length=1)
    trial_bag: list[str] = Field(min_length=1)
    final_trial: str = Field(min_length=1)
    random_probes: list[ChambersRandomProbeData] = Field(min_length=1)
    trial_probes: list[ChambersTrialProbeData] = Field(min_length=1)


class ChambersRiddleData(ExportModel):
    """A private riddle record. Every field is gated by the publication policy."""

    id: str = Field(min_length=1)
    source_index: int = Field(ge=0)
    question: str = Field(min_length=1)
    choices: list[str] = Field(min_length=2)
    correct_answer_index: int = Field(ge=0)

    @model_validator(mode="after")
    def _answer_is_a_choice(self) -> "ChambersRiddleData":
        if self.correct_answer_index >= len(self.choices):
            raise ValueError(f"riddle {self.id}: answer index is not a choice")
        return self


class ChambersRunePuzzleData(ExportModel):
    """A private rune puzzle record. Every field is gated by the publication policy."""

    id: str = Field(min_length=1)
    source_id: int = Field(ge=0)
    title: str = Field(min_length=1)
    clue: str = Field(min_length=1)
    rune_words: list[str] = Field(min_length=1)
    solution_order: list[int] = Field(min_length=1)

    @model_validator(mode="after")
    def _order_is_a_permutation(self) -> "ChambersRunePuzzleData":
        if sorted(self.solution_order) != list(range(len(self.rune_words))):
            raise ValueError(
                f"rune puzzle {self.id}: solution order is not a permutation"
            )
        return self


class ChambersExportData(ExportModel):
    """The whole of chambers_of_chaos.json."""

    id: str = Field(min_length=1)
    zone_id: str = Field(min_length=1)
    keeper_npc_id: str = Field(min_length=1)
    seal_item_id: str = Field(min_length=1)
    reward_item_id: str = Field(min_length=1)
    monster_pool: list[str] = Field(min_length=1)
    encounter_groups: list[ChambersEncounterGroupData] = Field(min_length=1)
    rules: ChambersRulesData
    riddles: list[ChambersRiddleData] = Field(min_length=1)
    rune_puzzles: list[ChambersRunePuzzleData] = Field(min_length=1)


class MarketPointData(Point2):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class MarketStallData(MarketPointData):
    index: int = Field(ge=0)
    staffed_probability: float = Field(ge=0, le=1)


_MARKET_SHELF_IDS = (
    "potions",
    "plants",
    "ores",
    "gems",
    "equipment_quality_0",
    "equipment_quality_1",
    "equipment_quality_2",
    "equipment_quality_3",
    "provisions",
    "sundries",
)


class MarketListData(ExportModel):
    id: str
    kind: Literal["shelf", "finds", "dungeon_finds", "market_finds"]
    shelf_index: int | None
    category: int
    weight: int | None = Field(ge=1)
    quantity_min: int = Field(ge=1)
    quantity_max: int = Field(ge=1)
    first_lot_only: bool
    price_multiplier: int | None = Field(ge=1)
    item_ids: list[str]

    @model_validator(mode="after")
    def _check_lot(self) -> "MarketListData":
        if self.quantity_min > self.quantity_max:
            raise ValueError(f"{self.id}: lot quantity range is reversed")
        if self.kind == "shelf":
            if self.weight is None or not self.item_ids:
                raise ValueError(f"{self.id}: shelf needs a weight and stock")
        elif self.weight is not None or self.quantity_max != 1 or self.first_lot_only:
            raise ValueError(f"{self.id}: finds must be unweighted single-item lots")
        if (self.price_multiplier is not None) != (self.kind == "dungeon_finds"):
            raise ValueError(
                f"{self.id}: only dungeon finds have a fixed price multiplier"
            )
        return self


class MarketMaterial(ExportModel):
    weight: int = Field(gt=0)
    min_amount: int = Field(gt=0)
    max_amount: int = Field(gt=0)
    min_price: int = Field(gt=0)
    max_price: int = Field(gt=0)

    @model_validator(mode="after")
    def check_ranges(self) -> "MarketMaterial":
        if self.min_amount > self.max_amount or self.min_price > self.max_price:
            raise ValueError("material range is reversed")
        return self


class MilldennMarketData(ExportModel):
    """The whole of milldenn_market.json."""

    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    zone_id: str = Field(min_length=1)
    sub_zone_id: str = Field(min_length=1)
    fountain: MarketPointData
    stalls: list[MarketStallData] = Field(min_length=8, max_length=8)
    stall_count_min: int = Field(ge=1)
    stall_count_max: int = Field(ge=1)
    trader_level_min: int = Field(ge=1)
    trader_level_max: int = Field(ge=1)
    stock_lots_min: int = Field(ge=1)
    stock_lots_max: int = Field(ge=1)
    stock_seconds_min: int = Field(ge=1)
    stock_seconds_max: int = Field(ge=1)
    corpse_seconds: int = Field(ge=1)
    call_seconds_min: int = Field(ge=1)
    call_seconds_max: int = Field(ge=1)
    price_percent_min: int = Field(ge=1)
    price_percent_max: int = Field(ge=1)
    find_time_constant_seconds: int = Field(ge=1)
    capacity: int = Field(ge=1)
    materials: dict[str, MarketMaterial]
    find_dt_first_seconds: int = Field(ge=0)
    exclusive_seconds: int = Field(ge=1)
    dungeon_find_share: float = Field(gt=0, lt=1)
    find_blocks_category: int = Field(ge=0)
    buy_range: float = Field(gt=0)
    lists: list[MarketListData]

    @model_validator(mode="after")
    def _check_market(self) -> "MilldennMarketData":
        if self.stall_count_max != len(self.stalls) or sorted(
            stall.index for stall in self.stalls
        ) != list(range(len(self.stalls))):
            raise ValueError("stalls must cover every index up to the maximum count")
        for name, low, high in (
            ("stall count", self.stall_count_min, self.stall_count_max),
            ("trader level", self.trader_level_min, self.trader_level_max),
            ("stock size", self.stock_lots_min, self.stock_lots_max),
            ("stock time", self.stock_seconds_min, self.stock_seconds_max),
            ("call time", self.call_seconds_min, self.call_seconds_max),
            ("price percent", self.price_percent_min, self.price_percent_max),
            (
                "first find interval",
                self.find_dt_first_seconds,
                self.stock_seconds_max,
            ),
        ):
            if low > high:
                raise ValueError(f"{name} range is reversed")
        material_ids = {
            item
            for row in self.lists
            if row.category in (1, 2, 3)
            for item in row.item_ids
        }
        if set(self.materials) != material_ids:
            raise ValueError(
                "market material rules must cover the plants, ores and gems"
            )
        if self.stock_lots_max > self.capacity:
            raise ValueError("opening stock exceeds capacity")
        expected = [
            (
                shelf_id,
                "shelf",
                index,
                index - 2 if index >= 8 else min(index, 4),
                shelf_id == "equipment_quality_3",
            )
            for index, shelf_id in enumerate(_MARKET_SHELF_IDS)
        ] + [
            (kind, kind, None, 5, False)
            for kind in ("finds", "dungeon_finds", "market_finds")
        ]
        if [
            (row.id, row.kind, row.shelf_index, row.category, row.first_lot_only)
            for row in self.lists
        ] != expected:
            raise ValueError(
                "market lists must follow the declared shelf and find order"
            )
        return self


# =============================================================================
# Portal Models
# =============================================================================


class PortalData(ExportModel):
    """Portal data from portals.json"""

    # `need_monster_dead_spawn_id` names the exact creature that has to be dead.
    unused_fields = frozenset({"is_interactable", "need_monster_dead_id"})

    id: str
    from_zone_id: str
    from_sub_zone_id: str | None = None
    to_zone_id: str
    to_sub_zone_id: str | None = None
    position: Position
    destination: Position
    orientation: Position | None = None
    required_item_id: str | None = None
    # True when every traveler needs their own key. When false, an online
    # party member's key admits the whole party (Portal.cs OnTriggerEnter2D).
    requires_everyone_key: bool
    need_monster_dead_spawn_id: str | None
    level_required: int = 0
    item_level_required: int = 0
    is_closed: bool = False
    # A lore trial answered at the portal grants passage instead of entering it.
    requires_lore_trial: bool = False


class TreasureLocationData(ExportModel):
    """Treasure dig location from treasure_locations.json"""

    id: str
    zone_id: str
    sub_zone_id: str | None = None
    position: Position
    required_map_id: str
    reward_id: str | None = None


class TrapData(ExportModel):
    """Trap data from traps.json"""

    id: str
    name: str
    type: str  # "disarmable", "dangerous_ground", "wall_trap"
    zone_id: str
    sub_zone_id: str | None = None
    position: Position
    effect_skill_id: str | None = None
    message: str | None = None
    has_teleport: bool = False
    teleport_zone_id: str | None = None
    teleport_position: Position | None = None
    teleport_orientation: Position | None = None
    fire_interval: float | None = None
    # One closed ring per collider path; wall traps carry the box they sweep on fire
    area_paths: list[list[Point2]] | None = None


# =============================================================================
# Zone Models
# =============================================================================


class ZoneData(ExportModel):
    """Zone data from zone_info.json"""

    zone_id: int
    id: str
    name: str
    is_dungeon: bool = False
    weather_type: str = "None"
    weather_probability: float = 0.0
    description: str = ""
    min_zoom_map: float = 80.0
    max_zoom_map: float = 210.0


class ZoneTriggerData(ExportModel):
    """Zone trigger data from zone_triggers.json"""

    id: str
    name: str
    zone_id: int
    is_outdoor: bool = True
    position: Position
    bloom_color: str = "#FFFFFFFF"
    light_intensity: float = 0.5
    bounds_min_x: float | None = None
    bounds_min_y: float | None = None
    bounds_max_x: float | None = None
    bounds_max_y: float | None = None
    environment_hazard_skill_id: str | None = None


# =============================================================================
# Gather Item Models
# =============================================================================


class GatherRandomDrop(ExportModel):
    """Random bonus drop from gathering."""

    item_id: str
    rate: float = Field(ge=0.0, le=1.0)


class ChestSupplies(ExportModel):
    """A WorldChestSupplies asset: the potion and scroll a looted chest can add."""

    id: str
    potion_chance: float = Field(ge=0.0, le=1.0)
    scroll_chance: float = Field(ge=0.0, le=1.0)
    potion_ids: list[str]
    utility_potion_ids: list[str]
    scroll_ids: list[str]


class GatherItemData(ExportModel):
    """Gather item data from gather_items.json"""

    id: str
    name: str
    # Canonical resource identity assigned by the runtime exporter. Chests must
    # carry an explicit null; all other gather items must carry an ID.
    resource_id: str | None
    zone_id: str | None = None
    sub_zone_id: str | None = None
    position: Position | None = None
    is_template: bool = False
    is_plant: bool = False
    is_fishing_spot: bool = False
    is_mineral: bool = False
    is_chest: bool = False
    is_radiant_spark: bool = False
    level: int = 1
    respawn_time: float = 0.0
    spawn_ready: bool = False
    prob_despawn: float = 0.0

    # Primary reward (always get this)
    item_reward_id: str | None = None
    item_reward_amount: int = 1

    # Optional gold drop
    gold_min: int = 0
    gold_max: int = 0

    # Random bonus drops (probability-based)
    random_drops: list[GatherRandomDrop] = []

    # Chest-specific
    chest_reward_probability: float = 0.0
    chest_interaction_messages: list[str] = []
    chest_supplies: ChestSupplies | None = None

    # Misc
    decrease_faction: str = ""
    description: str = ""
    tool_required_id: str | None = (
        None  # Tool/key required to access (e.g., "dragonfire_chest_key")
    )

    @model_validator(mode="after")
    def validate_resource_id(self) -> "GatherItemData":
        if self.is_chest and self.resource_id is not None:
            raise ValueError("chest GatherItems must have resource_id=null")
        if not self.is_chest and not self.resource_id:
            raise ValueError("non-chest GatherItems require a canonical resource_id")
        return self


# =============================================================================
# Crafting Recipe Models
# =============================================================================


class CraftingMaterial(ExportModel):
    """Material needed for crafting."""

    item_id: str
    amount: int = Field(gt=0)


class RecipeOffer(ExportModel):
    definition_key: str = Field(min_length=1)
    offer_index: int = Field(ge=0)


class HousingWorkstation(ExportModel):
    component_path: str = Field(min_length=1)
    kind: Literal["crafting", "alchemy", "scribing"]
    recipe_offers: list[RecipeOffer]


class HousingCatalogEntry(ExportModel):
    item_id: str
    workstations: list[HousingWorkstation]
    role: Literal["workstation", "bed", "wardrobe", "bookcase", "house_chest"] | None


class SeasonConfig(ExportModel):
    """A seasonal event as the game configures it in GameManager."""

    id: str
    buff_skill_id: str
    shop_item_ids: list[str] = Field(min_length=1)


class GameConfigData(ExportModel):
    """Configured catalog inputs retained privately until normalization."""

    unused_fields = frozenset(
        {"bestiary_monsters", "export_locale", "game_version", "mounts"}
    )

    lockpicks_item_id: str
    housing_catalog: list[HousingCatalogEntry]
    rest_buff_skill_id: str
    journal_fish_item_ids: list[str]
    trash_fish_item_ids: list[str]
    special_items: dict[str, str | None]
    seasons: list[SeasonConfig] = Field(min_length=1)


class CraftingRecipeData(ExportModel):
    """Crafting recipe data from crafting_recipes.json"""

    id: str
    definition_key: str = Field(min_length=1)
    tier: int = Field(ge=0)
    experience: int | None
    is_cooking_oven: bool
    is_scribing_table: bool
    result_item_id: str
    result_amount: int = Field(gt=0)
    materials: list[CraftingMaterial]
    station_type: Literal["crafting", "cooking"]
    # A recipe that only players who completed this quest can craft.
    required_quest_id: str | None


# =============================================================================
# Alchemy Recipe Models
# =============================================================================


class AlchemyMaterial(ExportModel):
    """Material needed for alchemy."""

    item_id: str
    amount: int = Field(gt=0)


class AlchemyRecipeData(ExportModel):
    """Alchemy recipe data from alchemy_recipes.json"""

    id: str
    definition_key: str = Field(min_length=1)
    result_amount: int = Field(gt=0)
    tier: int = Field(ge=0)
    experience: int | None
    is_cooking_oven: bool
    is_scribing_table: bool
    result_item_id: str
    level_required: int = Field(ge=0)
    materials: list[AlchemyMaterial]


# =============================================================================
# Alchemy Table Models
# =============================================================================


class AlchemyTableData(ExportModel):
    """Alchemy table world location from alchemy_tables.json"""

    id: str
    name: str
    zone_id: str
    sub_zone_id: str | None = None
    position: Position
    recipe_offers: list[RecipeOffer]


class HouseData(ExportModel):
    """House purchase location from houses.json"""

    id: str
    name: str
    description: str | None = None
    base_price: int = 0
    faction_id: str | None = None
    faction_required: float = 0.0
    zone_id: str
    sub_zone_id: str | None = None
    position: Position


# =============================================================================
# Virtue Models
# =============================================================================


class VirtueRankData(ExportModel):
    """One rank of a virtue from virtues.json. Rank 0 has no title."""

    rank: int = Field(ge=0)
    points: int = Field(ge=0)
    title: str
    effect: str = Field(min_length=1)


class VirtueData(ExportModel):
    """One virtue from virtues.json, in the game's order."""

    id: str
    name: str = Field(min_length=1)
    summary: str = Field(min_length=1)
    blessing_skill_id: str
    ranks: list[VirtueRankData] = Field(min_length=1)


class VirtuesExportData(ExportModel):
    """The virtues and the rules they share, from virtues.json."""

    rank_thresholds: list[int] = Field(min_length=1)
    rank_zero_label: str = Field(min_length=1)
    humility_multipliers: list[float] = Field(min_length=1)
    escort_points: int = Field(gt=0)
    return_points: int = Field(gt=0)
    virtues: list[VirtueData] = Field(min_length=1)


class VirtueShrineData(ExportModel):
    """A shrine placement from virtue_shrines.json."""

    id: str
    virtue_id: str
    name: str = Field(min_length=1)
    zone_id: str
    sub_zone_id: str | None = None
    position: Position


# =============================================================================
# Scribing Models
# =============================================================================


class ScribingMaterial(ExportModel):
    """Material needed for scribing."""

    item_id: str
    amount: int = Field(gt=0)


class ScribingRecipeData(ExportModel):
    """Scribing recipe data from scribing_recipes.json"""

    id: str
    definition_key: str = Field(min_length=1)
    result_amount: int = Field(gt=0)
    tier: int = Field(ge=0)
    experience: int | None
    is_cooking_oven: bool
    is_scribing_table: bool
    result_item_id: str
    level_required: int = Field(ge=0)
    materials: list[ScribingMaterial]


class ScribingTableData(ExportModel):
    """Scribing table world location from scribing_tables.json"""

    id: str
    name: str
    zone_id: str
    sub_zone_id: str | None = None
    position: Position
    recipe_offers: list[RecipeOffer]


# =============================================================================
# Crafting Station Models
# =============================================================================


class CraftingStationData(ExportModel):
    """Crafting station world location from crafting_stations.json"""

    id: str
    name: str
    zone_id: str
    sub_zone_id: str | None = None
    position: Position
    is_cooking_oven: bool = False
    recipe_offers: list[RecipeOffer]


# =============================================================================
# Summon Trigger Models
# =============================================================================


class SummonTriggerData(ExportModel):
    """Summon trigger data from summon_triggers.json"""

    id: str
    summoned_entity_type: Literal["Monster", "Npc"]
    summoned_entity_id: str
    summoned_entity_name: str
    summoned_monster_spawn_id: str | None
    summoned_npc_spawn_id: str | None
    summon_message: str = ""
    spawn_position: Position | None = None
    zone_id: str | None = None
    placeholder_monster_ids: list[str] = []
    # The placed summon's own values; a trigger only counts a summonable entity as dead.
    summoned_is_summonable: bool
    summoned_respawn_time: float
    summoned_respawn_probability: float
    # Monster.deathTime; None for an Npc, whose corpse time is a code constant.
    summoned_death_time: float | None

    @model_validator(mode="after")
    def require_exact_summoned_target(self) -> "SummonTriggerData":
        if self.summoned_entity_type == "Monster":
            valid = (
                bool(self.summoned_monster_spawn_id)
                and self.summoned_npc_spawn_id is None
            )
        else:
            valid = (
                bool(self.summoned_npc_spawn_id)
                and self.summoned_monster_spawn_id is None
            )
        if not valid:
            raise ValueError(
                "summon trigger requires exactly one matching configured spawn target"
            )
        return self


class LuckTokenData(ExportModel):
    """Luck token data from luck_tokens.json"""

    zone_id: str
    zone_name: str
    boss_luck_token_id: str
    fragment_token_id: str | None = None
    fragment_amount_needed: int = 0


class RegionalInvasionData(ExportModel):
    """A city invasion definition from regional_events.json."""

    id: str
    city: str
    city_name: str
    zone_id: str
    center: Point2
    radius: float
    health_multiplier: float
    minimum_level: int
    maximum_level: int
    # The exporter omits a null faction, so an invasion without a reward has neither.
    reward_faction: str | None = None
    faction_reward: int = Field(default=0, ge=0)
    attacker_monster_ids: list[str] = Field(min_length=1)

    @model_validator(mode="after")
    def _reward_pairs(self) -> "RegionalInvasionData":
        if (self.reward_faction is None) != (self.faction_reward == 0):
            raise ValueError(
                f"Regional invasion {self.id} has a faction reward without both a faction and an amount"
            )
        return self


class RegionalHuntTargetData(ExportModel):
    """An animal a region's hunting request can ask for."""

    monster_id: str
    max_players: int = Field(ge=1, le=5)


class RegionalEventRegionData(ExportModel):
    """The fishing, cooking and hunting requests an event region can host."""

    zone_id: str
    fishing: bool
    # The exporter omits null properties, so a region without a cooking request has neither.
    cooking_city: str | None = None
    cooking_animal: str | None = None
    cooking_meat_ids: list[str]
    cooking_dish_ids: list[str]
    hunt_targets: list[RegionalHuntTargetData]
    dungeon_zone_ids: list[str]


class RegionalEventData(ExportModel):
    """The Dynamic Events settings, invasions and regions from regional_events.json."""

    enabled: bool
    activity_duration_minutes: float
    prosperity_duration_minutes: float
    invasions: list[RegionalInvasionData] = Field(min_length=1)
    regions: list[RegionalEventRegionData] = Field(min_length=1)


# =============================================================================
# Altar Models
# =============================================================================


class AltarWaveMonster(ExportModel):
    """Monster spawn in an altar wave."""

    monster_id: str
    variant_id: str
    monster_name: str
    base_level: int
    loot_zone_number: int = Field(ge=0)
    spawn_location: Position


class AltarWave(ExportModel):
    """Wave configuration for altar events."""

    wave_number: int
    init_wave_message: str = ""
    finish_wave_message: str = ""
    seconds_before_start: int = 0
    seconds_to_complete_wave: int
    require_all_monsters_cleared: bool = False
    monsters: list[AltarWaveMonster] = []


class AltarData(ExportModel):
    """Altar data from altars.json"""

    id: str
    name: str
    type: str  # "forgotten" or "avatar"
    zone_id: str
    sub_zone_id: str | None = None
    position: Position
    min_level_required: int = 0
    required_activation_item_id: str | None = None
    required_activation_item_name: str | None = None
    init_event_message: str = ""
    radius_event: int = 0
    event_position: Position
    uses_veteran_scaling: bool = False
    reward_common_id: str | None = None
    reward_common_name: str | None = None
    reward_magic_id: str | None = None
    reward_magic_name: str | None = None
    reward_epic_id: str | None = None
    reward_epic_name: str | None = None
    reward_legendary_id: str | None = None
    reward_legendary_name: str | None = None
    magic_reward_threshold: int | None
    epic_reward_threshold: int | None
    legendary_reward_threshold: int | None
    total_waves: int = 0
    estimated_duration_seconds: int = 0
    waves: list[AltarWave] = []


# =============================================================================
# Achievement Models
# =============================================================================


class AchievementData(ExportModel):
    """Steam achievement data from achievements.json."""

    id: str
    name: str
    description: str
    hidden: bool = False
    display_order: int
    unlocked_icon_path: str
    locked_icon_path: str


# =============================================================================
# Profession Models
# =============================================================================


class ProfessionData(ExportModel):
    """Profession data from professions.json"""

    id: str
    name: str
    description: str = ""
    category: str  # crafting, gathering, exploration, combat
    icon_path: str | None = None
    achievement_id: str
    max_level: int = 100
    tracking_type: str  # float_level, count_based
    tracking_denominator: int | None = None


class FishData(ExportModel):
    """Fish journal/trash fish data from fish.json"""

    item_id: str
    is_trash: bool = False
