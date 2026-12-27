using System;
using System.Collections.Generic;
using DataExporter.Models;
using Il2CppInterop.Runtime;
using MelonLoader;
using UnityEngine;
using UnityEngine.Localization.Settings;

namespace DataExporter.Exporters;

public class QuestLocationTriggerInfo
{
    public string ZoneId { get; set; }
    public string SubZoneId { get; set; }
    public Position Position { get; set; }
    public TriggerArea Area { get; set; }
}

public class QuestExporter : BaseExporter
{
    public QuestExporter(MelonLogger.Instance logger, string exportPath) : base(logger, exportPath)
    {
    }

    public override void Export()
    {
        RequireEnglishLocale("Quest names");
        Logger.Msg("Exporting quests...");

        // Find QuestLocation scene triggers (GameObjects tagged "QuestLocation")
        // These triggers complete location quests when the player enters them
        // The trigger's name matches the quest ID it completes
        var questLocationTriggers = BuildQuestLocationTriggerMap();
        Logger.Msg($"Found {questLocationTriggers.Count} QuestLocation triggers in scene");

        var type = Il2CppType.Of<Il2Cpp.ScriptableQuest>();
        var quests = Resources.FindObjectsOfTypeAll(type);

        Logger.Msg($"Found {quests.Length} quest objects total");

        var questList = new List<QuestData>();

        foreach (var obj in quests)
        {
            var quest = obj.TryCast<Il2Cpp.ScriptableQuest>();
            if (quest == null || string.IsNullOrEmpty(quest.name))
                continue;

            // Source: server-scripts/UIQuests.cs:Update — the quest log localizes the title key and expands entity references.
            var key = quest.nameQuest + "_nameQuest";
            var translated = LocalizationSettings.StringDatabase.GetLocalizedString(
                "Localization_String_Table", key, null, FallbackBehavior.UseProjectSettings);
            var displayName = Il2Cpp.EntityNameLocalization.LocalizeReferences(translated);
            if (string.IsNullOrWhiteSpace(displayName) || displayName == key || displayName.StartsWith("No translation found", StringComparison.Ordinal))
                throw new InvalidOperationException($"Missing English quest title for {quest.name}.");

            var questData = new QuestData
            {
                id = SanitizeId(quest.name),
                name = displayName,
                quest_type = DetermineQuestType(quest),
                level_required = quest.requiredLevel,
                level_recommended = quest.recommendedLevel,
                veteran_level_recommended = quest.recommendedVeteranLevel,
                start_npc_id = quest.startQuestNPC != null ? SanitizeId(quest.startQuestNPC.name) : null,
                end_npc_id = quest.finishQuestNPC != null ? SanitizeId(quest.finishQuestNPC.name) : null,
                zone_id_final_npc = quest.idZoneFinalNPC,
                zone_id_quest_action = quest.idZoneQuestAction,
                given_item_on_start_id = quest.givenItemOnStartQuest != null ? SanitizeId(quest.givenItemOnStartQuest.name) : null,
                is_main_quest = quest.mainQuest,
                is_epic_quest = quest.epicQuest,
                is_adventurer_quest = quest.adventurerQuest,
                is_repeatable = quest.repeatableQuest,
                tooltip = quest.toolTip ?? "",
                tooltip_complete = quest.toolTipComplete ?? ""
            };

            // Add predecessor quest IDs
            if (quest.predecessor != null)
            {
                foreach (var pred in quest.predecessor)
                {
                    if (pred != null && !string.IsNullOrEmpty(pred.name))
                    {
                        questData.predecessor_ids.Add(SanitizeId(pred.name));
                    }
                }
            }

            // Add race requirements
            if (quest.raceRequirements != null)
            {
                foreach (var race in quest.raceRequirements)
                {
                    if (!string.IsNullOrEmpty(race))
                    {
                        questData.race_requirements.Add(race);
                    }
                }
            }

            // Add class requirements
            if (quest.classRequirements != null)
            {
                foreach (var className in quest.classRequirements)
                {
                    if (!string.IsNullOrEmpty(className))
                    {
                        questData.class_requirements.Add(className);
                    }
                }
            }

            // Add finish quest locations
            if (quest.finishQuestLocation != null)
            {
                foreach (var loc in quest.finishQuestLocation)
                {
                    if (loc != null)
                    {
                        questData.finish_quest_locations.Add(new QuestLocation
                        {
                            zone_id = loc.idZone,
                            position = new Position(loc.location.x, loc.location.y, loc.location.z)
                        });
                    }
                }
            }

            // Add faction requirements
            if (quest.factionsRequirements != null)
            {
                foreach (var factionReq in quest.factionsRequirements)
                {
                    if (factionReq != null && !string.IsNullOrEmpty(factionReq.faction))
                    {
                        questData.faction_requirements.Add(new FactionRequirement
                        {
                            faction = factionReq.faction,
                            faction_value = factionReq.factionValue
                        });
                    }
                }
            }

            // Set rewards
            questData.rewards = new QuestRewards
            {
                gold = (int)quest.rewardGold,
                exp = (int)quest.rewardExperience
            };

            // Add reward items. An epic weapon quest with reward choices grants the chosen one
            // instead of its reward item (EpicWeaponQuest.TryGetReward).
            var epicWeapon = quest.TryCast<Il2Cpp.EpicWeaponQuest>();
            if (epicWeapon != null && epicWeapon.HasRewardChoices)
            {
                AddRewardChoices(questData, epicWeapon);
            }
            else if (quest.rewardItem != null)
            {
                questData.rewards.items.Add(new QuestRewardItem
                {
                    item_id = SanitizeId(quest.rewardItem.name),
                    class_specific = null
                });
            }

            // Class-specific rewards
            AddClassReward(questData, quest.rewardItemWarrior, "Warrior");
            AddClassReward(questData, quest.rewardItemCleric, "Cleric");
            AddClassReward(questData, quest.rewardItemRanger, "Ranger");
            AddClassReward(questData, quest.rewardItemRogue, "Rogue");
            AddClassReward(questData, quest.rewardItemWizard, "Wizard");
            AddClassReward(questData, quest.rewardItemDruid, "Druid");
            AddClassReward(questData, quest.rewardItemBard, "Bard");
            AddClassReward(questData, quest.rewardItemNecromancer, "Necromancer");
            // Source: server-scripts/ScriptableQuest.cs:getRewardByClass — a Paladin without an item of its own gets the Warrior's when the quest rewards all eight other classes.
            AddClassReward(questData, quest.getRewardByClass("Paladin"), "Paladin");

            // Quest locations (objectives)
            if (quest.questLocation != null && quest.questLocation.Length > 0)
            {
                foreach (var loc in quest.questLocation)
                {
                    if (loc != null)
                    {
                        questData.objectives.Add(new QuestObjective
                        {
                            type = "location",
                            target_monster_id = null,
                            target_item_id = null,
                            amount = 1,
                            zone_id = RequiredZoneId(loc.idZone, $"Quest {questData.id} location"),
                            position = new Position(loc.location.x, loc.location.y, loc.location.z)
                        });
                    }
                }
            }

            // Populate quest type-specific fields
            PopulateKillQuestFields(quest, questData);
            PopulateGatherQuestFields(quest, questData);
            PopulateGatherInventoryQuestFields(quest, questData);
            PopulateLocationQuestFields(quest, questData, questLocationTriggers);
            PopulateEquipItemQuestFields(quest, questData);
            PopulateAlchemyQuestFields(quest, questData);
            PopulateEpicGatherQuestFields(quest, questData);

            questList.Add(questData);
        }

        WriteJson(ExportJson.SortedRows(questList, row => row.id, "quests"), "quests.json");
        Logger.Msg($"✓ Exported {questList.Count} quests");
    }

    private void AddClassReward(QuestData questData, Il2Cpp.ScriptableItem item, string className)
    {
        if (item != null)
        {
            questData.rewards.items.Add(new QuestRewardItem
            {
                item_id = SanitizeId(item.name),
                class_specific = className
            });
        }
    }

    private string DetermineQuestType(Il2Cpp.ScriptableQuest quest)
    {
        if (quest.TryCast<Il2Cpp.AlchemyQuest>() != null)
            return "alchemy";
        if (quest.TryCast<Il2Cpp.EquipItemQuest>() != null)
            return "equip_item";
        if (quest.TryCast<Il2Cpp.LocationQuest>() != null)
            return "location";
        if (quest.TryCast<Il2Cpp.GatherInventoryQuest>() != null)
            return "gather_inventory";
        if (quest.TryCast<Il2Cpp.GatherQuest>() != null)
            return "gather";
        if (quest.TryCast<Il2Cpp.KillQuest>() != null)
            return "kill";

        return "general";
    }

    private void PopulateKillQuestFields(Il2Cpp.ScriptableQuest quest, QuestData questData)
    {
        var killQuest = quest.TryCast<Il2Cpp.KillQuest>();
        if (killQuest == null) return;

        if (killQuest.killTarget != null)
        {
            questData.kill_target_1_id = SanitizeId(killQuest.killTarget.name);
            questData.kill_amount_1 = killQuest.killAmount;
        }

        if (killQuest.killTarget2 != null)
        {
            questData.kill_target_2_id = SanitizeId(killQuest.killTarget2.name);
            questData.kill_amount_2 = killQuest.killAmount2;
        }
    }

    private void PopulateGatherQuestFields(Il2Cpp.ScriptableQuest quest, QuestData questData)
    {
        var gatherQuest = quest.TryCast<Il2Cpp.GatherQuest>();
        if (gatherQuest == null) return;

        if (gatherQuest.gatherItem != null)
        {
            questData.gather_item_1_id = SanitizeId(gatherQuest.gatherItem.name);
            questData.gather_amount_1 = gatherQuest.gatherAmount;
        }

        if (gatherQuest.gatherItem2 != null)
        {
            questData.gather_item_2_id = SanitizeId(gatherQuest.gatherItem2.name);
            questData.gather_amount_2 = gatherQuest.gatherAmount2;
        }

        if (gatherQuest.gatherItem3 != null)
        {
            questData.gather_item_3_id = SanitizeId(gatherQuest.gatherItem3.name);
            questData.gather_amount_3 = gatherQuest.gatherAmount3;
        }
    }

    private void PopulateGatherInventoryQuestFields(Il2Cpp.ScriptableQuest quest, QuestData questData)
    {
        var gatherInvQuest = quest.TryCast<Il2Cpp.GatherInventoryQuest>();
        if (gatherInvQuest == null) return;

        questData.remove_items_on_complete = gatherInvQuest.removeItemsOnComplete;

        if (gatherInvQuest.gatherItems != null)
        {
            questData.gather_items = new List<GatherItemAmount>();
            foreach (var item in gatherInvQuest.gatherItems)
            {
                if (item.item != null)
                {
                    questData.gather_items.Add(new GatherItemAmount
                    {
                        item_id = SanitizeId(item.item.name),
                        amount = item.amount
                    });
                }
            }
        }

        if (gatherInvQuest.requiredItems != null)
        {
            questData.required_items = new List<GatherItemAmount>();
            foreach (var item in gatherInvQuest.requiredItems)
            {
                if (item.item != null)
                {
                    questData.required_items.Add(new GatherItemAmount
                    {
                        item_id = SanitizeId(item.item.name),
                        amount = item.amount
                    });
                }
            }
        }
    }

    private void PopulateEpicGatherQuestFields(Il2Cpp.ScriptableQuest quest, QuestData questData)
    {
        var epicQuest = quest.TryCast<Il2Cpp.EpicGatherQuest>();
        if (epicQuest == null) return;

        if (epicQuest.requiredBooks == null || epicQuest.professionRequirements == null)
            throw new InvalidOperationException($"Quest {questData.id}: missing epic requirement arrays.");
        foreach (var book in epicQuest.requiredBooks)
        {
            // EpicGatherQuest.MeetsAdditionalRequirements fails on a missing book, so the quest cannot complete.
            if (book == null || string.IsNullOrEmpty(book.name))
                throw new InvalidOperationException($"Quest {questData.id}: missing required book.");
            questData.required_book_ids.Add(SanitizeId(book.name));
        }
        foreach (var requirement in epicQuest.professionRequirements)
        {
            questData.profession_requirements.Add(new QuestProfessionRequirement
            {
                profession_id = EpicProfessionId(requirement.profession, questData.id),
                minimum_percent = requirement.minimumPercent
            });
        }
    }

    // Source: server-scripts/EpicProfessionRequirement.cs:GetLevel — each value reads one profession level.
    private static string EpicProfessionId(Il2Cpp.EpicProfession profession, string questId) => profession switch
    {
        Il2Cpp.EpicProfession.Alchemy => "alchemy",
        Il2Cpp.EpicProfession.Herbalism => "herbalism",
        Il2Cpp.EpicProfession.Mining => "mining",
        Il2Cpp.EpicProfession.Fishing => "fishing",
        Il2Cpp.EpicProfession.Cooking => "cooking",
        Il2Cpp.EpicProfession.Hunting => "hunter",
        _ => throw new InvalidOperationException($"Quest {questId}: unknown epic profession {profession}.")
    };

    private void AddRewardChoices(QuestData questData, Il2Cpp.EpicWeaponQuest quest)
    {
        foreach (var choice in quest.rewardChoices)
        {
            // TryGetReward refuses a choice without a blank, so the player could not pick it.
            if (choice.blank == null)
                throw new InvalidOperationException($"Quest {questData.id}: a reward choice has no blank.");

            questData.rewards.items.Add(new QuestRewardItem
            {
                item_id = SanitizeId(choice.blank.name),
                class_specific = null,
                choice = true,
                choice_weapon_id = choice.weapon == null ? null : SanitizeId(choice.weapon.name)
            });
        }
    }

    private void PopulateLocationQuestFields(Il2Cpp.ScriptableQuest quest, QuestData questData, Dictionary<string, QuestLocationTriggerInfo> questLocationTriggers)
    {
        var locationQuest = quest.TryCast<Il2Cpp.LocationQuest>();
        if (locationQuest == null) return;

        questData.tracking_quest_location = locationQuest.trackingQuestLocationString ?? "";
        questData.discovered_location = locationQuest.discoveredLocationString ?? "";
        questData.is_find_npc_quest = locationQuest.isFindNpcQuest;

        // Look up the zone and position from the QuestLocation trigger matching this quest's ID
        if (questLocationTriggers.TryGetValue(questData.id, out var triggerInfo))
        {
            questData.discovered_location_zone_id = triggerInfo.ZoneId;
            questData.discovered_location_sub_zone_id = triggerInfo.SubZoneId;
            questData.discovered_location_position = triggerInfo.Position;
            questData.discovered_location_area = triggerInfo.Area;
        }
    }

    /// <summary>
    /// Builds a map of quest IDs to their discovery trigger info by finding all QuestLocation triggers in the scene.
    /// QuestLocation triggers are GameObjects tagged "QuestLocation" whose name matches the quest ID they complete.
    /// The game completes the objective when the player enters the trigger's collider, so the collider's shape is the
    /// discovery area, and its center places the area in a zone.
    /// Source: server-scripts/PlayerQuests.cs:OnTriggerEnter2D
    /// </summary>
    private Dictionary<string, QuestLocationTriggerInfo> BuildQuestLocationTriggerMap()
    {
        var map = new Dictionary<string, QuestLocationTriggerInfo>();

        // Find scene transforms without searching prefabs or using FindGameObjectsWithTag.
        var type = Il2CppType.Of<Transform>();
        var allTransforms = Resources.FindObjectsOfTypeAll(type);

        var skippedNonQuestLocations = 0;
        foreach (var obj in allTransforms)
        {
            var transform = obj.TryCast<Transform>();
            if (transform == null)
                continue;

            var go = transform.gameObject;
            if (go == null || !go.scene.IsValid())
                continue;

            if (!go.CompareTag("QuestLocation"))
            {
                skippedNonQuestLocations++;
                continue;
            }

            var questId = SanitizeId(go.name);
            if (string.IsNullOrEmpty(questId))
                continue;

            var colliders = go.GetComponents<Collider2D>();
            if (colliders.Length != 1)
                throw new InvalidOperationException($"QuestLocation trigger {go.name}: expected one collider, found {colliders.Length}. Reload World.");
            var area = ReadTriggerArea(colliders[0]);
            var center = TriggerAreaCenter(area);
            var zoneInfo = GetZoneInfoFromPosition(new Vector3(center.x, center.y, 0f));

            map[questId] = new QuestLocationTriggerInfo
            {
                ZoneId = zoneInfo.ZoneId,
                SubZoneId = zoneInfo.SubZoneId,
                Position = new Position(center.x, center.y, go.transform.position.z),
                Area = area
            };

            var shape = area.shape == "circle"
                ? $"circle radius {area.radius:F1}"
                : $"polygon with {area.points.Count} vertices";
            Logger.Msg($"  QuestLocation trigger '{go.name}' -> zone: {zoneInfo.ZoneId}, center: ({center.x:F1}, {center.y:F1}), {shape}");
        }

        Logger.Msg($"Skipped {skippedNonQuestLocations} scene objects without the QuestLocation tag.");

        return map;
    }

    private void PopulateEquipItemQuestFields(Il2Cpp.ScriptableQuest quest, QuestData questData)
    {
        var equipItemQuest = quest.TryCast<Il2Cpp.EquipItemQuest>();
        if (equipItemQuest == null) return;

        if (equipItemQuest.equipItems != null)
        {
            questData.equip_items = new List<string>();
            foreach (var item in equipItemQuest.equipItems)
            {
                if (item != null)
                {
                    questData.equip_items.Add(SanitizeId(item.name));
                }
            }
        }
    }

    private void PopulateAlchemyQuestFields(Il2Cpp.ScriptableQuest quest, QuestData questData)
    {
        var alchemyQuest = quest.TryCast<Il2Cpp.AlchemyQuest>();
        if (alchemyQuest == null) return;

        if (alchemyQuest.potionItem != null)
        {
            questData.potion_item_id = SanitizeId(alchemyQuest.potionItem.name);
        }
        questData.potions_amount = alchemyQuest.potionsAmount;
        questData.increase_alchemy_skill = alchemyQuest.increaseAlchemySkill;
    }
}
