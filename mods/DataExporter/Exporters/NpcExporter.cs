using System;
using System.Collections.Generic;
using System.Linq;
using DataExporter.Models;
using Il2CppInterop.Runtime;
using MelonLoader;
using UnityEngine;

namespace DataExporter.Exporters;

public class NpcExporter : BaseExporter
{
    private readonly ConfiguredWorldSnapshot _snapshot;
    public NpcExporter(MelonLoader.MelonLogger.Instance logger, string exportPath, VisualAssetRegistry visualAssets,
        ConfiguredWorldSnapshot snapshot) : base(logger, exportPath, visualAssets)
    {
        _snapshot = snapshot;
    }

    public override void Export()
    {
        Logger.Msg("Exporting NPCs...");

        var type = Il2CppType.Of<Il2Cpp.Npc>();
        var npcs = Resources.FindObjectsOfTypeAll(type);

        Logger.Msg($"Found {npcs.Length} NPC objects total");

        // Group NPCs by name to identify canonical entities
        var npcsByName = new Dictionary<string, List<Il2Cpp.Npc>>();
        var templateCount = 0;
        var spawnCount = 0;

        foreach (var obj in npcs)
        {
            var npc = obj.TryCast<Il2Cpp.Npc>();
            if (npc == null || string.IsNullOrEmpty(npc.name))
                continue;

            var isTemplate = npc.gameObject == null || !npc.gameObject.scene.IsValid();
            // Ambient copies roll their own name and appearance after world entry.
            // Only the prefab represents a persistent catalog identity (see RollData below).
            if (!isTemplate && npc.TryCast<Il2Cpp.AmbientAdventurer>() != null)
                continue;

            var sanitizedName = SanitizeId(npc.name);
            if (!npcsByName.ContainsKey(sanitizedName))
            {
                npcsByName[sanitizedName] = new List<Il2Cpp.Npc>();
            }
            npcsByName[sanitizedName].Add(npc);

            if (isTemplate)
                templateCount++;
            else
                spawnCount++;
        }

        Logger.Msg($"Found {npcsByName.Count} unique NPCs ({templateCount} templates, {spawnCount} spawns)");

        var npcList = new List<NpcData>();
        var spawnList = _snapshot.Read<List<NpcSpawnData>>("npc_spawns");

        // Process each NPC group
        foreach (var (name, group) in npcsByName)
        {
            // Find canonical NPC (prefer template)
            Il2Cpp.Npc canonical = group.FirstOrDefault(n => n.gameObject == null || !n.gameObject.scene.IsValid())
                                 ?? group.First();

            var npcData = new NpcData(name, canonical.name, RequiredText(canonical.race, $"The race of NPC '{canonical.name}'"))
            {
                // Identity
                faction = string.IsNullOrEmpty(canonical.faction) ? null : canonical.faction,

                // Roles and services
                roles = new NpcRoles
                {
                    is_merchant = canonical.trading != null && canonical.trading.saleItems != null && canonical.trading.saleItems.Any(item => item != null),
                    is_quest_giver = canonical.quests != null && canonical.quests.quests != null && canonical.quests.quests.Length > 0,
                    can_repair_equipment = canonical.canRepairEquipment,
                    is_bank = canonical.isBank,
                    is_skill_master = canonical.isSkillMaster,
                    is_veteran_master = canonical.isVeteranMaster,
                    is_reset_attributes = canonical.isResetAttributes,
                    is_soul_binder = canonical.isSoulBinder,
                    is_inkeeper = canonical.isInkeeper,
                    is_barber = canonical.isBarber,
                    is_taskgiver_adventurer = canonical.isTaskgiverAdventurer,
                    is_merchant_adventurer = canonical.isMerchantAdventurer,
                    is_recruiter_mercenaries = canonical.isRecruiterMercenaries,
                    is_guard = canonical.isGuard,
                    is_faction_vendor = canonical.isFactionVendor,
                    is_essence_trader = canonical.isEssenceTrader,
                    is_priestess = canonical.isPriestess,
                    is_augmenter = canonical.isAugmenter,
                    is_guild_management = canonical.isGuildManagement,
                    // Source: server-scripts/Npc.cs:madMageTowerEntry — the entry flag identifies Chambers keepers independently of name or placement.
                    is_chambers_of_chaos_keeper = canonical.madMageTowerEntry,
                },
                preferred_mercenary_race = canonical.preferredMercenaryRace ?? "",

                // Base stats
                level = canonical.level?.current ?? 1,
                health = canonical.health?.max ?? 0,
                mana = canonical.mana?.max ?? 0,

                // Combat stats (calculated at base level)
                damage = canonical.combat?.damage ?? 0,
                magic_damage = canonical.combat?.magicDamage ?? 0,
                defense = canonical.combat?.defense ?? 0,
                magic_resist = canonical.combat?.magicResist ?? 0,
                poison_resist = canonical.combat?.poisonResist ?? 0,
                fire_resist = canonical.combat?.fireResist ?? 0,
                cold_resist = canonical.combat?.coldResist ?? 0,
                disease_resist = canonical.combat?.diseaseResist ?? 0,
                block_chance = canonical.combat?.blockChance ?? 0,
                critical_chance = canonical.combat?.criticalChance ?? 0,
                accuracy = canonical.combat?.accuracy ?? 0,

                // Stat scaling (LinearInt: actual = base + bonus_per_level * (level - 1))
                health_base = canonical.health?.baseHealth.baseValue ?? 0,
                health_per_level = canonical.health?.baseHealth.bonusPerLevel ?? 0,
                mana_base = canonical.mana?.baseMana.baseValue ?? 0,
                mana_per_level = canonical.mana?.baseMana.bonusPerLevel ?? 0,
                damage_base = canonical.combat?.baseDamage.baseValue ?? 0,
                damage_per_level = canonical.combat?.baseDamage.bonusPerLevel ?? 0,
                magic_damage_base = canonical.combat?.baseMagicDamage.baseValue ?? 0,
                magic_damage_per_level = canonical.combat?.baseMagicDamage.bonusPerLevel ?? 0,
                defense_base = canonical.combat?.baseDefense.baseValue ?? 0,
                defense_per_level = canonical.combat?.baseDefense.bonusPerLevel ?? 0,
                magic_resist_base = canonical.combat?.baseMagicResist.baseValue ?? 0,
                magic_resist_per_level = canonical.combat?.baseMagicResist.bonusPerLevel ?? 0,
                poison_resist_base = canonical.combat?.basePoisonResist.baseValue ?? 0,
                poison_resist_per_level = canonical.combat?.basePoisonResist.bonusPerLevel ?? 0,
                fire_resist_base = canonical.combat?.baseFireResist.baseValue ?? 0,
                fire_resist_per_level = canonical.combat?.baseFireResist.bonusPerLevel ?? 0,
                cold_resist_base = canonical.combat?.baseColdResist.baseValue ?? 0,
                cold_resist_per_level = canonical.combat?.baseColdResist.bonusPerLevel ?? 0,
                disease_resist_base = canonical.combat?.baseDiseaseResist.baseValue ?? 0,
                disease_resist_per_level = canonical.combat?.baseDiseaseResist.bonusPerLevel ?? 0,
                block_chance_base = canonical.combat?.baseBlockChance.baseValue ?? 0,
                block_chance_per_level = canonical.combat?.baseBlockChance.bonusPerLevel ?? 0,
                critical_chance_base = canonical.combat?.baseCriticalChance.baseValue ?? 0,
                critical_chance_per_level = canonical.combat?.baseCriticalChance.bonusPerLevel ?? 0,
                accuracy_base = canonical.combat?.baseAccuracy.baseValue ?? 0,
                accuracy_per_level = canonical.combat?.baseAccuracy.bonusPerLevel ?? 0,

                // Combat flags
                invincible = canonical.combat?.invincible ?? false,
                is_notable = canonical.isNotableNPC,

                // Spawning and respawn
                respawn_dungeon_id = canonical.respawnDungeonId,
                gold_required_respawn_dungeon = canonical.goldRequiredRespawnDungeon,
                respawn_probability = canonical.probabilityRespawn,
                can_hide_after_spawn = canonical.canHideAfterSpawn,
                respawn_time = canonical.respawnTime,

                // Loot and rewards (when killed)
                gold_min = canonical.lootGoldMin,
                gold_max = canonical.lootGoldMax,
                probability_drop_gold = canonical.probabilityDropGold,

                // Combat flags
                see_invisibility = canonical.seeInvisibility,
                is_summonable = canonical.isSummonable,
                flee_on_low_hp = canonical.fleeOnLowHP,
                // Npc.isChristmasNPC is the game's only NPC season gate (Npc.cs:UpdateServer_IDLE).
                season = canonical.isChristmasNPC ? "christmas" : null,

                // Messages and interactions
                aggro_message_probability = canonical.aggroMessageProbability,
                summon_message = canonical.summonMessage
            };

            // Export welcome messages
            if (canonical.welcomeMessages != null && canonical.welcomeMessages.Count > 0)
            {
                foreach (var msg in canonical.welcomeMessages)
                {
                    if (!string.IsNullOrEmpty(msg))
                    {
                        npcData.welcome_messages.Add(msg);
                    }
                }
            }

            // Export shout messages
            if (canonical.shoutMessages != null && canonical.shoutMessages.Count > 0)
            {
                foreach (var msg in canonical.shoutMessages)
                {
                    if (!string.IsNullOrEmpty(msg))
                    {
                        npcData.shout_messages.Add(msg);
                    }
                }
            }

            // Export aggro messages
            if (canonical.aggroMessages != null && canonical.aggroMessages.Count > 0)
            {
                foreach (var msg in canonical.aggroMessages)
                {
                    if (!string.IsNullOrEmpty(msg))
                    {
                        npcData.aggro_messages.Add(msg);
                    }
                }
            }

            if (canonical.quests != null)
            {
                if (canonical.quests.quests == null)
                    throw new InvalidOperationException($"{name}: missing configured NPC quest offers.");
                foreach (var questOffer in canonical.quests.quests)
                {
                    if (questOffer == null || questOffer.quest == null || string.IsNullOrEmpty(questOffer.quest.name))
                        throw new InvalidOperationException($"{name}: missing quest at offer index {npcData.quest_offers.Count}.");
                    npcData.quest_offers.Add(new NpcQuestOfferData(SanitizeId(questOffer.quest.name))
                    {
                        offer_index = npcData.quest_offers.Count,
                        accept_here = questOffer.acceptHere,
                        complete_here = questOffer.completeHere
                    });
                }
            }

            // Export items sold
            if (canonical.trading != null && canonical.trading.saleItems != null)
            {
                foreach (var item in canonical.trading.saleItems)
                {
                    if (item != null)
                    {
                        npcData.items_sold.Add(new ItemSold(SanitizeId(item.name))
                        {
                            price = (int)item.buyPrice,
                            currency_item_id = item.buyToken != null && !string.IsNullOrEmpty(item.buyToken.name)
                                ? SanitizeId(item.buyToken.name)
                                : null
                        });
                    }
                }
            }

            // Export item drops (when NPC is killed)
            if (canonical.dropChances != null && canonical.dropChances.Count > 0)
            {
                foreach (var drop in canonical.dropChances)
                {
                    if (drop.item != null)
                    {
                        npcData.drops.Add(new ItemDrop(SanitizeId(drop.item.name))
                        {
                            rate = drop.probability
                        });
                    }
                }
            }

            // Export faction changes (when NPC is killed)
            if (canonical.improveFaction != null)
            {
                foreach (var faction in canonical.improveFaction)
                {
                    if (!string.IsNullOrEmpty(faction))
                    {
                        npcData.improve_faction.Add(faction);
                    }
                }
            }
            if (canonical.decreaseFaction != null)
            {
                foreach (var faction in canonical.decreaseFaction)
                {
                    if (!string.IsNullOrEmpty(faction))
                    {
                        npcData.decrease_faction.Add(faction);
                    }
                }
            }

            // Export skill IDs (for guards and hostile NPCs)
            if (canonical.skills != null && canonical.skills.skillTemplates != null)
            {
                foreach (var skillTemplate in canonical.skills.skillTemplates)
                {
                    if (skillTemplate != null && !string.IsNullOrEmpty(skillTemplate.name))
                    {
                        npcData.skill_ids.Add(SanitizeId(skillTemplate.name));
                    }
                }
            }

            // Source: server-scripts/AmbientWorldPopulation.cs:Spawn; server-scripts/AmbientAdventurer.cs:Initialize,ApplyStats — the game copies an ambient NPC into the world around players, rolls each copy's level, names it, gives it the look of one appearance template and replaces its Health curve.
            var ambient = canonical.TryCast<Il2Cpp.AmbientAdventurer>();
            if (ambient != null)
            {
                npcData.rolled = RollData(name, ambient);
                npcData.health_base = AmbientHealthBase + AmbientHealthPerLevel;
                npcData.health_per_level = AmbientHealthPerLevel;
                npcData.health = AmbientHealthBase + AmbientHealthPerLevel * npcData.level;
            }

            var sceneVisualSource = group.FirstOrDefault(n =>
                n.gameObject != null && n.gameObject.scene.IsValid());
            var visualSource = SelectEntityVisualSource(
                canonical.gameObject,
                sceneVisualSource?.gameObject);
            ExportEntitySprite("npc", name, "Npc.gameObject", visualSource);

            npcList.Add(npcData);

        }

        WriteJson(ExportJson.SortedRows(npcList, row => row.id, "npcs"), "npcs.json");
        WriteJson(spawnList, "npc_spawns.json");
        Logger.Msg($"✓ Exported {npcList.Count} canonical NPCs and {spawnList.Count} spawn points");
    }

    // Source: server-scripts/AmbientAdventurer.cs:ApplyStats — a copy's Health is 150 + 60 per level, replacing the NPC's own curve.
    private const int AmbientHealthBase = 150;
    private const int AmbientHealthPerLevel = 60;

    // Source: server-scripts/AmbientWorldPopulation.cs:Spawn — a merchant rolls within 2 levels of the player it appears for, any other copy rolls any level, and every level lies from 1 to 50.
    private const int AmbientLevelMin = 1;
    private const int AmbientLevelMax = 50;
    private const int MerchantPlayerLevelOffset = 2;

    private static NpcRollData RollData(string id, Il2Cpp.AmbientAdventurer ambient)
    {
        if (ambient.appearances == null || ambient.appearances.Length == 0)
            throw new InvalidOperationException($"{id}: an ambient NPC without appearance templates.");
        var looks = new List<string>();
        foreach (var appearance in ambient.appearances)
        {
            if (appearance == null || string.IsNullOrEmpty(appearance.name))
                throw new InvalidOperationException($"{id}: a missing appearance template at index {looks.Count}.");
            looks.Add(SanitizeId(appearance.name));
        }
        return new NpcRollData
        {
            level_min = AmbientLevelMin,
            level_max = AmbientLevelMax,
            player_level_offset = ambient.isMerchant ? MerchantPlayerLevelOffset : null,
            generated_name = true,
            look_npc_ids = looks,
        };
    }
}
