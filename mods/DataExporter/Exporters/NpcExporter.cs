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

        var npcList = _snapshot.Read<List<NpcData>>("npcs");
        var configured = npcList.Select(npc => npc.id).ToHashSet(StringComparer.Ordinal);

        // Group NPCs by name to choose one image per name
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
            if (!configured.Contains(sanitizedName))
            {
                // Skip NPCs that the game spawned during play. A prefab must be in the snapshot.
                if (isTemplate)
                    throw new InvalidOperationException($"NPC '{sanitizedName}' is not in the World snapshot. Reload World before exporting.");
                continue;
            }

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

        var spawnList = _snapshot.Read<List<NpcSpawnData>>("npc_spawns");
        var placementIds = _snapshot.Read<Dictionary<int, string>>("npc_placement_ids");

        // Process each NPC group
        foreach (var (name, members) in npcsByName)
        {
            var group = InPlacementOrder(members, placementIds);
            // Use the prefab's artwork, or that of the placed NPC with the smallest placement ID.
            Il2Cpp.Npc artworkSource = group.FirstOrDefault(n => n.gameObject == null || !n.gameObject.scene.IsValid())
                                 ?? group.First();

            var sceneVisualSource = group.FirstOrDefault(n =>
                n.gameObject != null && n.gameObject.scene.IsValid());
            var visualSource = SelectEntityVisualSource(
                artworkSource.gameObject,
                sceneVisualSource?.gameObject);
            ExportEntitySprite("npc", name, "Npc.gameObject", visualSource);
        }

        WriteJson(npcList, "npcs.json");
        WriteJson(spawnList, "npc_spawns.json");
        Logger.Msg($"✓ Exported {npcList.Count} NPCs and {spawnList.Count} spawn points");
    }

    /// <summary>The values that are the same at every placement of an NPC.</summary>
    internal static NpcData Build(Il2Cpp.Npc npc, string id)
    {
        var npcData = new NpcData(id, npc.name, RequiredText(npc.race, $"The race of NPC '{npc.name}'"))
        {
            // Identity
            faction = string.IsNullOrEmpty(npc.faction) ? null : npc.faction,

            // Roles and services
            roles = new NpcRoles
            {
                is_merchant = npc.trading != null && npc.trading.saleItems != null && npc.trading.saleItems.Any(item => item != null),
                can_repair_equipment = npc.canRepairEquipment,
                is_bank = npc.isBank,
                is_skill_master = npc.isSkillMaster,
                is_veteran_master = npc.isVeteranMaster,
                is_reset_attributes = npc.isResetAttributes,
                is_soul_binder = npc.isSoulBinder,
                is_inkeeper = npc.isInkeeper,
                is_barber = npc.isBarber,
                is_taskgiver_adventurer = npc.isTaskgiverAdventurer,
                is_merchant_adventurer = npc.isMerchantAdventurer,
                is_recruiter_mercenaries = npc.isRecruiterMercenaries,
                is_guard = npc.isGuard,
                is_faction_vendor = npc.isFactionVendor,
                is_essence_trader = npc.isEssenceTrader,
                is_priestess = npc.isPriestess,
                is_augmenter = npc.isAugmenter,
                is_guild_management = npc.isGuildManagement,
                // Source: server-scripts/Npc.cs:madMageTowerEntry — the entry flag identifies Chambers keepers independently of name or placement.
                is_chambers_of_chaos_keeper = npc.madMageTowerEntry,
            },
            preferred_mercenary_race = npc.preferredMercenaryRace ?? "",

            // Base stats
            level = npc.level?.current ?? 1,
            mana = npc.mana?.max ?? 0,

            // Combat stats (calculated at base level)
            damage = npc.combat?.damage ?? 0,
            magic_damage = npc.combat?.magicDamage ?? 0,
            defense = npc.combat?.defense ?? 0,
            magic_resist = npc.combat?.magicResist ?? 0,
            poison_resist = npc.combat?.poisonResist ?? 0,
            fire_resist = npc.combat?.fireResist ?? 0,
            cold_resist = npc.combat?.coldResist ?? 0,
            disease_resist = npc.combat?.diseaseResist ?? 0,
            block_chance = npc.combat?.blockChance ?? 0,
            critical_chance = npc.combat?.criticalChance ?? 0,
            accuracy = npc.combat?.accuracy ?? 0,

            // Stat scaling (LinearInt: actual = base + bonus_per_level * (level - 1))
            mana_base = npc.mana?.baseMana.baseValue ?? 0,
            mana_per_level = npc.mana?.baseMana.bonusPerLevel ?? 0,
            damage_base = npc.combat?.baseDamage.baseValue ?? 0,
            damage_per_level = npc.combat?.baseDamage.bonusPerLevel ?? 0,
            magic_damage_base = npc.combat?.baseMagicDamage.baseValue ?? 0,
            magic_damage_per_level = npc.combat?.baseMagicDamage.bonusPerLevel ?? 0,
            defense_base = npc.combat?.baseDefense.baseValue ?? 0,
            defense_per_level = npc.combat?.baseDefense.bonusPerLevel ?? 0,
            magic_resist_base = npc.combat?.baseMagicResist.baseValue ?? 0,
            magic_resist_per_level = npc.combat?.baseMagicResist.bonusPerLevel ?? 0,
            poison_resist_base = npc.combat?.basePoisonResist.baseValue ?? 0,
            poison_resist_per_level = npc.combat?.basePoisonResist.bonusPerLevel ?? 0,
            fire_resist_base = npc.combat?.baseFireResist.baseValue ?? 0,
            fire_resist_per_level = npc.combat?.baseFireResist.bonusPerLevel ?? 0,
            cold_resist_base = npc.combat?.baseColdResist.baseValue ?? 0,
            cold_resist_per_level = npc.combat?.baseColdResist.bonusPerLevel ?? 0,
            disease_resist_base = npc.combat?.baseDiseaseResist.baseValue ?? 0,
            disease_resist_per_level = npc.combat?.baseDiseaseResist.bonusPerLevel ?? 0,
            block_chance_base = npc.combat?.baseBlockChance.baseValue ?? 0,
            block_chance_per_level = npc.combat?.baseBlockChance.bonusPerLevel ?? 0,
            critical_chance_base = npc.combat?.baseCriticalChance.baseValue ?? 0,
            critical_chance_per_level = npc.combat?.baseCriticalChance.bonusPerLevel ?? 0,
            accuracy_base = npc.combat?.baseAccuracy.baseValue ?? 0,
            accuracy_per_level = npc.combat?.baseAccuracy.bonusPerLevel ?? 0,

            // Combat flags
            invincible = npc.combat?.invincible ?? false,
            is_notable = npc.isNotableNPC,

            // Spawning and respawn
            respawn_dungeon_id = npc.respawnDungeonId,
            gold_required_respawn_dungeon = npc.goldRequiredRespawnDungeon,
            respawn_probability = npc.probabilityRespawn,
            can_hide_after_spawn = npc.canHideAfterSpawn,
            respawn_time = npc.respawnTime,

            // Loot and rewards (when killed)
            gold_min = npc.lootGoldMin,
            gold_max = npc.lootGoldMax,
            probability_drop_gold = npc.probabilityDropGold,

            // Combat flags
            see_invisibility = npc.seeInvisibility,
            is_summonable = npc.isSummonable,
            flee_on_low_hp = npc.fleeOnLowHP,
            // Npc.isChristmasNPC is the game's only NPC season gate (Npc.cs:UpdateServer_IDLE).
            season = npc.isChristmasNPC ? "christmas" : null,

            // Messages and interactions
            aggro_message_probability = npc.aggroMessageProbability,
            summon_message = npc.summonMessage
        };

        AddText(npc.aggroMessages, npcData.aggro_messages);
        // Export items sold
        if (npc.trading != null && npc.trading.saleItems != null)
        {
            foreach (var item in npc.trading.saleItems)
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
        if (npc.dropChances != null && npc.dropChances.Count > 0)
        {
            foreach (var drop in npc.dropChances)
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

        // Export skill IDs (for guards and hostile NPCs)
        if (npc.skills != null && npc.skills.skillTemplates != null)
        {
            foreach (var skillTemplate in npc.skills.skillTemplates)
            {
                if (skillTemplate != null && !string.IsNullOrEmpty(skillTemplate.name))
                {
                    npcData.skill_ids.Add(SanitizeId(skillTemplate.name));
                }
            }
        }

        return npcData;
    }

    /// <summary>An NPC without a placement, including the values that NpcSpawnData has for the others.</summary>
    internal static NpcData BuildUnplaced(Il2Cpp.Npc npc, string id)
    {
        var npcData = Build(npc, id);
        npcData.quest_offers = QuestOffers(npc, id);
        npcData.improve_faction = new List<string>();
        npcData.decrease_faction = new List<string>();
        npcData.welcome_messages = new List<string>();
        npcData.shout_messages = new List<string>();
        AddText(npc.improveFaction, npcData.improve_faction);
        AddText(npc.decreaseFaction, npcData.decrease_faction);
        AddText(npc.welcomeMessages, npcData.welcome_messages);
        AddText(npc.shoutMessages, npcData.shout_messages);
        npcData.health_base = npc.health.baseHealth.baseValue;
        npcData.health_per_level = npc.health.baseHealth.bonusPerLevel;

        // Source: server-scripts/AmbientWorldPopulation.cs:Spawn; server-scripts/AmbientAdventurer.cs:Initialize,ApplyStats — the game copies an ambient NPC into the world around players, rolls each copy's level, names it, gives it the look of one appearance template and replaces its Health curve.
        var ambient = npc.TryCast<Il2Cpp.AmbientAdventurer>();
        if (ambient != null)
        {
            npcData.rolled = RollData(id, ambient);
            npcData.health_base = AmbientHealthBase + AmbientHealthPerLevel;
            npcData.health_per_level = AmbientHealthPerLevel;
        }
        return npcData;
    }

    internal static List<NpcQuestOfferData> QuestOffers(Il2Cpp.Npc npc, string id)
    {
        var offers = new List<NpcQuestOfferData>();
        if (npc.quests == null)
            return offers;
        if (npc.quests.quests == null)
            throw new InvalidOperationException($"{id}: missing configured NPC quest offers.");
        foreach (var questOffer in npc.quests.quests)
        {
            if (questOffer == null || questOffer.quest == null || string.IsNullOrEmpty(questOffer.quest.name))
                throw new InvalidOperationException($"{id}: missing quest at offer index {offers.Count}.");
            offers.Add(new NpcQuestOfferData(SanitizeId(questOffer.quest.name))
            {
                offer_index = offers.Count,
                accept_here = questOffer.acceptHere,
                complete_here = questOffer.completeHere
            });
        }
        return offers;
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
