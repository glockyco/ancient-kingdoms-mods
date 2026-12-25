using System.Collections.Generic;
using System.Linq;
using DataExporter.Models;
using DataExporter.Skills;
using Il2CppInterop.Runtime;
using MelonLoader;
using UnityEngine;

namespace DataExporter.Exporters;

public class ItemExporter : BaseExporter
{
    public ItemExporter(MelonLogger.Instance logger, string exportPath, VisualAssetRegistry visualAssets) : base(logger, exportPath, visualAssets)
    {
    }

    /// <summary>
    /// The tokens the game reddens against the exporting character.
    ///
    /// UsableItem reddens a required level above level 1. EquipmentItem reddens a
    /// required class when the item names one other than "All". These conditions
    /// match the game, so red text from any other source stays.
    /// </summary>
    private static IEnumerable<string> PlayerEmphasisedTokens(
        Il2Cpp.ScriptableItem item,
        Il2Cpp.UsableItem usableItem)
    {
        if (usableItem != null && usableItem.minLevel > 1)
            yield return usableItem.minLevel.ToString();

        if (!string.IsNullOrWhiteSpace(item.requiredClass) && item.requiredClass != "All")
            yield return item.LocalizedRequiredClass();
    }

    private static string PlayerNeutralTooltip(
        Il2Cpp.ScriptableItem item,
        Il2Cpp.UsableItem usableItem)
    {
        var tooltip = TooltipNormalizer.WithoutPlayerEmphasis(
            item.ToolTip(false, false) ?? "",
            PlayerEmphasisedTokens(item, usableItem));

        var travelItem = item.TryCast<Il2Cpp.TravelItem>();
        if (travelItem != null && travelItem.nameDestination == "Bind Point")
        {
            var genericBindPoint = Il2Cpp.ScriptableItem.LocalizedTerm(
                "label.bind_point",
                "Bind Point");
            var renderedBindPoint = genericBindPoint;
            var player = Il2Cpp.Player.localPlayer;
            if (player != null && Il2Cpp.ZoneInfo.zones.TryGetValue(player.idZoneBindPoint, out var zone))
            {
                renderedBindPoint = Il2Cpp.ScriptableItem.LocalizedZoneName(zone.id, zone.name);
            }

            tooltip = TooltipNormalizer.WithGenericBindPoint(
                tooltip,
                renderedBindPoint,
                genericBindPoint);
        }

        var fragmentItem = item.TryCast<Il2CppuMMORPG.Scripts.ScriptableItems.FragmentItem>();
        if (fragmentItem != null)
        {
            tooltip = TooltipNormalizer.WithZeroFragmentProgress(
                tooltip,
                fragmentItem.amountNeeded.ToString());
        }

        return tooltip;
    }

    private static long CalculateSellPriceInGold(Il2Cpp.ScriptableItem scriptableItem)
    {
        return scriptableItem.buyToken != null
            ? scriptableItem.buyToken.sellPrice * scriptableItem.sellPrice
            : scriptableItem.sellPrice;
    }

    public override void Export()
    {
        Logger.Msg("Exporting items...");
        RequireEnglishLocale("Item names");

        var type = Il2CppType.Of<Il2Cpp.ScriptableItem>();
        var items = Resources.FindObjectsOfTypeAll(type);

        Logger.Msg($"Found {items.Length} item objects total");

        var itemList = new List<ItemData>();

        foreach (var obj in items)
        {
            var scriptableItem = obj.TryCast<Il2Cpp.ScriptableItem>();
            if (scriptableItem == null || string.IsNullOrEmpty(scriptableItem.name))
                continue;

            // The cast comes first because the required level is one of the tokens
            // the tooltip loses its player emphasis on.
            var usableItem = obj.TryCast<Il2Cpp.UsableItem>();
            var equipmentItem = scriptableItem.TryCast<Il2Cpp.EquipmentItem>();
            var augmentItem = scriptableItem.TryCast<Il2Cpp.AugmentItem>();
            var item = new Il2Cpp.Item(scriptableItem);

            var itemData = new ItemData
            {
                id = SanitizeId(scriptableItem.name),
                // Players see the English localized name, which replaces nameItem for a few
                // items such as the four Regalia armor sets.
                // Source: server-scripts/ScriptableItem.cs:LocalizedName — reads the item's localized .name entry and falls back to nameItem.
                name = scriptableItem.LocalizedName(),
                item_type = DetermineItemType(scriptableItem),
                quality = scriptableItem.quality,
                level_required = 0,
                item_level = augmentItem != null
                    ? augmentItem.CalculateItemLvlAugment()
                    : equipmentItem != null ? equipmentItem.CalculateItemLvl(null) : 0,
                faction_required_to_buy = scriptableItem.requiredFactionToBuy,
                adventuring_level_needed = scriptableItem.adventuringLevelNeeded,
                is_key = scriptableItem.isKey,
                ignore_journal = scriptableItem.ignoreJournal,
                is_chest_key = scriptableItem.isChestKey,
                has_gather_quest = scriptableItem.hasGatherQuest,

                // Economy
                max_stack = scriptableItem.maxStack,
                buy_price = scriptableItem.buyPrice,
                sell_price = CalculateSellPriceInGold(scriptableItem),
                primal_essence_value = Il2Cpp.Utils.isTradeableForPrimalEssence(item)
                    ? Il2Cpp.Utils.getPrimalEssenceAmount(item.sellPrice)
                    : null,
                buy_token_id = scriptableItem.buyToken != null ? SanitizeId(scriptableItem.buyToken.name) : null,
                sellable = scriptableItem.sellable,
                tradable = scriptableItem.tradable,
                destroyable = scriptableItem.destroyable,
                is_quest_item = scriptableItem.isOnlyQuestItem,

                icon_path = scriptableItem.image_name ?? "",
                tooltip = PlayerNeutralTooltip(scriptableItem, usableItem),
                comments = scriptableItem.comments ?? ""
            };

            if (!string.IsNullOrWhiteSpace(scriptableItem.requiredClass))
            {
                foreach (var value in scriptableItem.requiredClass.Split(','))
                {
                    var requiredClass = value.Trim();
                    if (requiredClass.Length > 0)
                        itemData.class_required.Add(requiredClass);
                }
            }

            if (usableItem != null)
            {
                itemData.level_required = usableItem.minLevel;
                itemData.infinite_charges = usableItem.infiniteCharges;
                itemData.cooldown = usableItem.cooldown;
                itemData.cooldown_category = usableItem.cooldownCategory ?? "";
            }

            // Populate item type-specific fields
            PopulateEquipmentFields(scriptableItem, itemData);
            PopulatePotionFields(scriptableItem, itemData);
            PopulateFoodFields(scriptableItem, itemData);
            PopulateBookFields(scriptableItem, itemData);
            PopulateScrollFields(scriptableItem, itemData);
            PopulateMountFields(scriptableItem, itemData);
            PopulateBackpackFields(scriptableItem, itemData);
            PopulateTravelFields(scriptableItem, itemData);
            PopulatePackFields(scriptableItem, itemData);
            PopulateRandomFields(scriptableItem, itemData);
            PopulateChestFields(scriptableItem, itemData);
            PopulateRelicFields(scriptableItem, itemData);
            PopulateMonsterScrollFields(scriptableItem, itemData);
            PopulateStructureFields(scriptableItem, itemData);
            PopulateWeaponFields(scriptableItem, itemData);
            PopulateAmmoFields(scriptableItem, itemData);
            PopulateAugmentFields(scriptableItem, itemData);
            PopulateTreasureMapFields(scriptableItem, itemData);
            PopulateFragmentFields(scriptableItem, itemData);
            PopulateMergeFields(scriptableItem, itemData);
            PopulateRecipeFields(scriptableItem, itemData);

            var icon = scriptableItem.image;
            var iconSourceField = "ScriptableItem.image";
            if (icon == null && !string.IsNullOrEmpty(itemData.icon_path)
                && Il2CppAssets.HeroEditor4D.FantasyInventory.Scripts.IconCollection.Instances.ContainsKey("FantasyHeroes"))
            {
                var iconCollection = Il2CppAssets.HeroEditor4D.FantasyInventory.Scripts.IconCollection.Instances["FantasyHeroes"];
                if (iconCollection != null)
                {
                    var resolvedIcon = iconCollection.GetIcon(itemData.icon_path);
                    if (resolvedIcon != null && resolvedIcon != iconCollection.DefaultItemIcon)
                    {
                        icon = resolvedIcon;
                        iconSourceField = "IconCollection.Instances[\"FantasyHeroes\"].GetIcon(icon_path)";
                    }
                }
            }

            VisualAssets?.ExportSprite(
                "item",
                itemData.id,
                "icon",
                iconSourceField,
                icon != null ? icon.GetType().FullName : "UnityEngine.Sprite",
                icon != null ? icon.name : null,
                icon);

            // Friendly pet whistles carry the creature they summon. Export it so the
            // item page can show what the pet looks like, not just its icon.
            var petFollowerItem = scriptableItem.TryCast<Il2Cpp.FriendlyPetFollowerItem>();
            if (petFollowerItem != null && petFollowerItem.petPrefab != null)
            {
                ExportEntitySprite(
                    "item",
                    itemData.id,
                    "FriendlyPetFollowerItem.petPrefab",
                    petFollowerItem.petPrefab.gameObject,
                    "pet");
            }

            itemList.Add(itemData);
        }

        WriteJson(ExportJson.SortedRows(itemList, row => row.id, "items"), "items.json");
        Logger.Msg($"✓ Exported {itemList.Count} items");
    }

    private string DetermineItemType(Il2Cpp.ScriptableItem item)
    {
        // Check most specific types first (order matters for inheritance)
        if (item.TryCast<Il2Cpp.CustomStructureItem>() != null) return "structure";
        if (item.TryCast<Il2Cpp.MonsterScrollItem>() != null) return "monster_scroll";
        if (item.TryCast<Il2Cpp.RelicItem>() != null) return "relic";
        if (item.TryCast<Il2Cpp.ChestItem>() != null) return "chest";
        if (item.TryCast<Il2Cpp.RandomItem>() != null) return "random";
        if (item.TryCast<Il2Cpp.PackItem>() != null) return "pack";
        if (item.TryCast<Il2Cpp.TravelItem>() != null) return "travel";
        if (item.TryCast<Il2Cpp.BackpackItem>() != null) return "backpack";
        if (item.TryCast<Il2Cpp.MountItem>() != null) return "mount";
        if (item.TryCast<Il2Cpp.ScrollItem>() != null) return "scroll";
        if (item.TryCast<Il2Cpp.BookItem>() != null) return "book";
        if (item.TryCast<Il2Cpp.FoodItem>() != null) return "food";
        if (item.TryCast<Il2Cpp.FriendlyPetFollowerItem>() != null) return "pet";
        if (item.TryCast<Il2Cpp.PotionItem>() != null) return "potion";
        if (item.TryCast<Il2Cpp.AugmentUpgradeItem>() != null) return "augment_upgrade";

        // UsableItem subtypes (check before base EquipmentItem)
        if (item.TryCast<Il2CppuMMORPG.Scripts.ScriptableItems.RecipeItem>() != null) return "recipe";
        if (item.TryCast<Il2CppuMMORPG.Scripts.ScriptableItems.MergeItem>() != null) return "merge";
        if (item.TryCast<Il2CppuMMORPG.Scripts.ScriptableItems.FragmentItem>() != null) return "fragment";
        if (item.TryCast<Il2CppuMMORPG.Scripts.ScriptableItems.TreasureMapItem>() != null) return "treasure_map";

        // EquipmentItem subtypes (check before base EquipmentItem)
        if (item.TryCast<Il2Cpp.WeaponItem>() != null) return "weapon";
        if (item.TryCast<Il2Cpp.AugmentItem>() != null) return "augment";
        if (item.TryCast<Il2Cpp.AmmoItem>() != null) return "ammo";

        // Base types
        var equipmentItem = item.TryCast<Il2Cpp.EquipmentItem>();
        if (equipmentItem != null) return equipmentItem.isCostume ? "costume" : "equipment";

        return "general";
    }

    private void PopulateEquipmentFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var equipItem = item.TryCast<Il2Cpp.EquipmentItem>();
        if (equipItem == null) return;

        itemData.weapon_category = equipItem.category ?? "";
        itemData.is_costume = equipItem.isCostume;
        itemData.slot = equipItem.category ?? "";
        itemData.repair_gold_per_durability = equipItem.repairGoldPerDurability;


        // Export stats
        itemData.stats = new ItemStats
        {
            strength = equipItem.strengthBonus,
            constitution = equipItem.constitutionBonus,
            dexterity = equipItem.dexterityBonus,
            charisma = equipItem.charismaBonus,
            intelligence = equipItem.intelligenceBonus,
            wisdom = equipItem.wisdomBonus,
            health_bonus = equipItem.healthBonus,
            hp_regen_bonus = equipItem.hpRegenBonus,
            mana_bonus = equipItem.manaBonus,
            mana_regen_bonus = equipItem.manaRegenBonus,
            energy_bonus = equipItem.energyBonus,
            damage = equipItem.damageBonus,
            magic_damage = equipItem.magicDamageBonus,
            defense = equipItem.defenseBonus,
            magic_resist = equipItem.magicResistBonus,
            poison_resist = equipItem.poisonResistBonus,
            fire_resist = equipItem.fireResistBonus,
            cold_resist = equipItem.coldResistBonus,
            disease_resist = equipItem.diseaseResistBonus,
            block_chance = equipItem.blockChanceBonus,
            accuracy = equipItem.accuracyBonus,
            critical_chance = equipItem.criticalChanceBonus,
            critical_resist = equipItem.criticalResistBonus,
            haste = equipItem.hasteBonus,
            spell_haste = equipItem.spellHasteBonus,
            speed_bonus = equipItem.speedBonus,
            max_durability = equipItem.maxDurability,
            augment_bonus_set = equipItem.augmentArmorBonusSet != null ? equipItem.augmentArmorBonusSet.name : null,
            augment_bonus_set_id = equipItem.augmentArmorBonusSet != null
                ? SanitizeId(equipItem.augmentArmorBonusSet.name)
                : null,
            has_serenity = equipItem.hasSerenity,
            is_costume = equipItem.isCostume,
            resist_fear_chance = equipItem.resistFearChanceBonus
        };
    }

    private void PopulatePotionFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var potionItem = item.TryCast<Il2Cpp.PotionItem>();
        if (potionItem == null) return;

        itemData.usage_health = potionItem.usageHealth;
        itemData.usage_mana = potionItem.usageMana;
        itemData.usage_energy = potionItem.usageEnergy;
        itemData.usage_experience = potionItem.usageExperience;
        itemData.usage_pet_health = potionItem.usagePetHealth;
        itemData.potion_buff_level = potionItem.buffLevel;
        if (potionItem.buffEffect != null)
        {
            itemData.potion_buff_id = SanitizeId(potionItem.buffEffect.name);
        }
    }

    private void PopulateFoodFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var foodItem = item.TryCast<Il2Cpp.FoodItem>();
        if (foodItem == null) return;

        // The pages sort food from drinks by this value.
        if (string.IsNullOrEmpty(foodItem.typeFood))
            throw new System.InvalidOperationException($"Food '{item.name}' has no food type.");
        itemData.food_type = foodItem.typeFood;
        itemData.food_buff_level = foodItem.buffLevel;
        if (foodItem.buffEffect != null)
        {
            itemData.food_buff_id = SanitizeId(foodItem.buffEffect.name);
        }
    }

    private void PopulateBookFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var bookItem = item.TryCast<Il2Cpp.BookItem>();
        if (bookItem == null) return;

        itemData.book_text = bookItem.bookText ?? "";
        itemData.book_strength_gain = bookItem.strengthGain;
        itemData.book_dexterity_gain = bookItem.dexterityGain;
        itemData.book_constitution_gain = bookItem.constitutionGain;
        itemData.book_intelligence_gain = bookItem.intelligenceGain;
        itemData.book_wisdom_gain = bookItem.wisdomGain;
        itemData.book_charisma_gain = bookItem.charismaGain;
    }

    private void PopulateScrollFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var scrollItem = item.TryCast<Il2Cpp.ScrollItem>();
        if (scrollItem == null) return;

        itemData.is_repair_kit = scrollItem.isRepairKit;
        itemData.scroll_instant_use = scrollItem.instantUse;
        if (scrollItem.skillEffect != null)
        {
            itemData.scroll_skill_id = SanitizeId(scrollItem.skillEffect.name);
        }
    }

    private void PopulateMountFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var mountItem = item.TryCast<Il2Cpp.MountItem>();
        if (mountItem == null) return;

        itemData.mount_speed = mountItem.speedMount;
    }

    private void PopulateBackpackFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var backpackItem = item.TryCast<Il2Cpp.BackpackItem>();
        if (backpackItem == null) return;

        itemData.backpack_slots = backpackItem.numSlots;
        itemData.backpack_is_unique = backpackItem.isUnique;
    }

    private void PopulateTravelFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var travelItem = item.TryCast<Il2Cpp.TravelItem>();
        if (travelItem == null) return;

        itemData.travel_zone_id = travelItem.idZone;
        itemData.travel_destination_name = travelItem.nameDestination ?? "";
        itemData.travel_destination = new Position(
            travelItem.destination.x,
            travelItem.destination.y,
            0
        );
    }

    private void PopulatePackFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var packItem = item.TryCast<Il2Cpp.PackItem>();
        if (packItem == null) return;

        if (packItem.finalItemReceived != null)
        {
            itemData.pack_final_item_id = SanitizeId(packItem.finalItemReceived.name);
        }
        itemData.pack_final_amount = packItem.finalAmountReceived;
    }

    private void PopulateRandomFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var randomItem = item.TryCast<Il2Cpp.RandomItem>();
        if (randomItem == null) return;

        if (randomItem.items != null)
        {
            itemData.random_items = new List<string>();
            foreach (var randItem in randomItem.items)
            {
                if (randItem != null)
                {
                    itemData.random_items.Add(SanitizeId(randItem.name));
                }
            }
        }
    }

    private void PopulateChestFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var chestItem = item.TryCast<Il2Cpp.ChestItem>();
        if (chestItem == null) return;

        itemData.chest_num_items = chestItem.numItemsPerChest;
        if (chestItem.rewards != null)
        {
            itemData.chest_rewards = new List<ItemDropChance>();
            foreach (var reward in chestItem.rewards)
            {
                if (reward.item != null)
                {
                    itemData.chest_rewards.Add(new ItemDropChance
                    {
                        item_id = SanitizeId(reward.item.name),
                        probability = reward.probability,
                        // Source: server-scripts/ChestItem.cs:30 — Only buried-chest relic rolls gain Treasure Hunter.
                        scales_with_treasure_hunter = chestItem.nameItem == "Buried Treasure Chest"
                            && reward.item.TryCast<Il2Cpp.RelicItem>() != null
                    });
                }
            }
        }
    }

    private void PopulateRelicFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var relicItem = item.TryCast<Il2Cpp.RelicItem>();
        if (relicItem == null) return;

        itemData.relic_buff_level = relicItem.buffLevel;
        itemData.is_ornamentation_token = relicItem.isOrnamentationToken;
        if (relicItem.buffEffect != null)
        {
            itemData.relic_buff_id = SanitizeId(relicItem.buffEffect.name);
        }
    }

    private void PopulateMonsterScrollFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var monsterScrollItem = item.TryCast<Il2Cpp.MonsterScrollItem>();
        if (monsterScrollItem == null) return;

        if (monsterScrollItem.spawns != null && monsterScrollItem.spawns.Length > 0)
        {
            itemData.spawned_monsters = new List<SpawnedMonster>();
            foreach (var spawn in monsterScrollItem.spawns)
            {
                if (spawn.monster != null)
                {
                    itemData.spawned_monsters.Add(new SpawnedMonster
                    {
                        monster_id = SanitizeId(spawn.monster.name),
                        amount = spawn.amount,
                        distance_multiplier = spawn.distanceMultiplier
                    });
                }
            }
        }
    }

    private void PopulateStructureFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var structureItem = item.TryCast<Il2Cpp.CustomStructureItem>();
        if (structureItem == null) return;

        itemData.structure_price = structureItem.price;
    }

    // Source: server-scripts/AmmoItem.cs:arrowElement,craftedArrow — a crafted arrow's damage type replaces Archer Shot's.
    private void PopulateAmmoFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var ammoItem = item.TryCast<Il2Cpp.AmmoItem>();
        if (ammoItem == null) return;

        itemData.ammo_damage_type = SkillClassification.ExportDamageType(ammoItem.arrowElement);
        itemData.ammo_crafted_arrow = ammoItem.craftedArrow;
    }

    private void PopulateWeaponFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var weaponItem = item.TryCast<Il2Cpp.WeaponItem>();
        if (weaponItem == null) return;

        if (weaponItem.requiredAmmo != null)
        {
            itemData.weapon_required_ammo_id = SanitizeId(weaponItem.requiredAmmo.name);
        }
        if (weaponItem.procEffect != null)
        {
            itemData.weapon_proc_effect_id = SanitizeId(weaponItem.procEffect.name);
        }
        itemData.weapon_proc_effect_probability = weaponItem.procEffectProbability;
        itemData.weapon_proc_on_spell_cast = weaponItem.procOnSpellCast;
        itemData.weapon_proc_on_direct_heal = weaponItem.procOnDirectHeal;
        itemData.weapon_delay = weaponItem.delay;
        itemData.weapon_mining_success_bonus = weaponItem.miningSuccessBonus;
    }

    private void PopulateAugmentFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var augmentItem = item.TryCast<Il2Cpp.AugmentItem>();
        if (augmentItem == null) return;

        itemData.stats = new ItemStats
        {
            strength = augmentItem.strengthBonus,
            constitution = augmentItem.constitutionBonus,
            dexterity = augmentItem.dexterityBonus,
            charisma = augmentItem.charismaBonus,
            intelligence = augmentItem.intelligenceBonus,
            wisdom = augmentItem.wisdomBonus,
            health_bonus = augmentItem.healthBonus,
            hp_regen_bonus = augmentItem.hpRegenBonus,
            mana_bonus = augmentItem.manaBonus,
            mana_regen_bonus = augmentItem.manaRegenBonus,
            energy_bonus = augmentItem.energyBonus,
            damage = augmentItem.damageBonus,
            magic_damage = augmentItem.magicDamageBonus,
            defense = augmentItem.defenseBonus,
            magic_resist = augmentItem.magicResistBonus,
            poison_resist = augmentItem.poisonResistBonus,
            fire_resist = augmentItem.fireResistBonus,
            cold_resist = augmentItem.coldResistBonus,
            disease_resist = augmentItem.diseaseResistBonus,
            block_chance = augmentItem.blockChanceBonus,
            accuracy = augmentItem.accuracyBonus,
            critical_chance = augmentItem.criticalChanceBonus,
            critical_resist = augmentItem.criticalResistBonus,
            haste = augmentItem.hasteBonus,
            spell_haste = augmentItem.spellHasteBonus,
            resist_fear_chance = augmentItem.resistFearChanceBonus
        };

        // A set piece's tooltip names its set by this augment's localized name. The game never
        // shows nameArmorSet.
        // Source: server-scripts/EquipmentItem.cs:ToolTip — the set line renders augmentArmorBonusSet.LocalizedName() with the equipped piece count.
        itemData.augment_armor_set_name = string.IsNullOrEmpty(augmentItem.nameArmorSet)
            ? ""
            : augmentItem.LocalizedName();

        if (augmentItem.armorSet != null)
        {
            itemData.augment_armor_set_item_ids = new List<string>();
            foreach (var armorPiece in augmentItem.armorSet)
            {
                if (armorPiece != null)
                {
                    itemData.augment_armor_set_item_ids.Add(SanitizeId(armorPiece.name));
                }
            }
        }

        if (augmentItem.skillsBonusArmorSet != null)
        {
            itemData.augment_skill_bonuses = new List<AugmentSkillBonus>();
            foreach (var skillBonus in augmentItem.skillsBonusArmorSet)
            {
                if (skillBonus?.skill != null)
                {
                    itemData.augment_skill_bonuses.Add(new AugmentSkillBonus
                    {
                        skill_id = SanitizeId(skillBonus.skill.name),
                        level_bonus = skillBonus.levelBonus
                    });
                }
            }
        }
        // Source: server-scripts/AugmentItem.cs:isDefensiveAugment; Utils.cs:defensiveEquipment; UICraftingStation.cs:168 — isDefensiveAugment: true=Defensive (Head/Chest/Legs/Feet/Hands/Bracers/Belt/Shield), false=Offensive (every other equipment category)
        itemData.augment_is_defensive = augmentItem.isDefensiveAugment;
        // Source: server-scripts/AugmentItem.cs:CanUpgrade — the game's check validates quality, next reference, stacking and defensive affinity.
        itemData.augment_next_quality_id = augmentItem.CanUpgrade
            ? SanitizeId(augmentItem.nextQuality.name)
            : null;
    }

    private void PopulateTreasureMapFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var treasureMapItem = item.TryCast<Il2CppuMMORPG.Scripts.ScriptableItems.TreasureMapItem>();
        if (treasureMapItem == null) return;

        if (treasureMapItem.reward != null)
        {
            itemData.treasure_map_reward_id = SanitizeId(treasureMapItem.reward.name);
        }
        if (treasureMapItem.imageLocation != null)
        {
            itemData.treasure_map_image_location = treasureMapItem.imageLocation.name ?? "";
            VisualAssets?.ExportSprite(
                "item",
                itemData.id,
                "treasure_map",
                "TreasureMapItem.imageLocation",
                treasureMapItem.imageLocation.GetType().FullName,
                treasureMapItem.imageLocation.name,
                treasureMapItem.imageLocation);
        }
    }

    private void PopulateFragmentFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var fragmentItem = item.TryCast<Il2CppuMMORPG.Scripts.ScriptableItems.FragmentItem>();
        if (fragmentItem == null) return;

        itemData.fragment_amount_needed = fragmentItem.amountNeeded;
        if (fragmentItem.resultItem != null)
        {
            itemData.fragment_result_item_id = SanitizeId(fragmentItem.resultItem.name);
        }
    }

    private void PopulateMergeFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var mergeItem = item.TryCast<Il2CppuMMORPG.Scripts.ScriptableItems.MergeItem>();
        if (mergeItem == null) return;

        if (mergeItem.itemsNeeded != null)
        {
            itemData.merge_items_needed_ids = new List<string>();
            foreach (var neededItem in mergeItem.itemsNeeded)
            {
                if (neededItem != null)
                {
                    itemData.merge_items_needed_ids.Add(SanitizeId(neededItem.name));
                }
            }
        }
        if (mergeItem.resultItem != null)
        {
            itemData.merge_result_item_id = SanitizeId(mergeItem.resultItem.name);
        }
    }

    private void PopulateRecipeFields(Il2Cpp.ScriptableItem item, ItemData itemData)
    {
        var recipeItem = item.TryCast<Il2CppuMMORPG.Scripts.ScriptableItems.RecipeItem>();
        if (recipeItem == null) return;

        if (recipeItem.potionLearned != null)
        {
            itemData.recipe_potion_learned_id = SanitizeId(recipeItem.potionLearned.name);
        }
    }
}
