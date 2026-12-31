using System.Collections.Generic;
using System.Linq;
using DataExporter.Models;
using Il2CppInterop.Runtime;
using MelonLoader;
using UnityEngine;

namespace DataExporter.Exporters;

public class MonsterExporter : BaseExporter
{
    private readonly ConfiguredWorldSnapshot _snapshot;
    public MonsterExporter(MelonLogger.Instance logger, string exportPath, VisualAssetRegistry visualAssets,
        ConfiguredWorldSnapshot snapshot) : base(logger, exportPath, visualAssets)
    {
        _snapshot = snapshot;
    }

    public override void Export()
    {
        Logger.Msg("Exporting monsters...");

        var type = Il2CppType.Of<Il2Cpp.Monster>();
        var monsters = Resources.FindObjectsOfTypeAll(type);

        Logger.Msg($"Found {monsters.Length} monster objects total");

        // Group monsters by name to choose one image per name
        var monstersByName = new Dictionary<string, List<Il2Cpp.Monster>>();
        var templateCount = 0;
        var monsterList = _snapshot.Read<List<MonsterData>>("monsters");
        var configured = monsterList.Select(monster => monster.id).ToHashSet(System.StringComparer.Ordinal);

        foreach (var obj in monsters)
        {
            var monster = obj.TryCast<Il2Cpp.Monster>();
            if (monster == null || string.IsNullOrEmpty(monster.name))
                continue;
            // Live monsters are used only for artwork. Everything else comes from the snapshot.
            if (!configured.Contains(SanitizeId(monster.name)))
                continue;

            var sanitizedName = SanitizeId(monster.name);
            if (!monstersByName.ContainsKey(sanitizedName))
            {
                monstersByName[sanitizedName] = new List<Il2Cpp.Monster>();
            }
            monstersByName[sanitizedName].Add(monster);

            if (monster.gameObject == null || !monster.gameObject.scene.IsValid())
                templateCount++;
        }

        Logger.Msg($"Found {monstersByName.Count} unique configured monsters ({templateCount} templates)");

        var variantList = _snapshot.Read<List<MonsterVariantData>>("monster_variants");
        var spawnList = _snapshot.Read<List<MonsterSpawnData>>("monster_spawns");
        var placementIds = _snapshot.Read<Dictionary<int, string>>("monster_placement_ids");

        // Process each monster group
        foreach (var (name, members) in monstersByName)
        {
            // Monsters with the same name can look different. Sorting them keeps the choice the same in every export.
            var group = InPlacementOrder(members, placementIds);
            var template = group.FirstOrDefault(m => m.gameObject == null || !m.gameObject.scene.IsValid());
            var artworkSource = template ?? group.First();

            var sceneVisualSource = group.FirstOrDefault(m =>
                m.gameObject != null && m.gameObject.scene.IsValid());
            var visualSource = SelectEntityVisualSource(
                artworkSource.gameObject,
                sceneVisualSource?.gameObject);
            // Source: server-scripts/SpectralGoblet.cs:OnStartClient — the goblet has a dedicated cup renderer alongside its spell effects.
            var goblet = visualSource != null ? visualSource.GetComponent<Il2Cpp.SpectralGoblet>() : null;
            if (goblet != null)
            {
                if (VisualAssets != null && VisualAssets.ExportRendererSprite(
                    "monster", name, "primary", "SpectralGoblet.cup", goblet.cup) == null)
                    throw new System.InvalidOperationException($"{name}: missing SpectralGoblet.cup sprite");
            }
            else
            {
                ExportEntitySprite("monster", name, "Monster.gameObject", visualSource);
            }
            VisualAssets?.ExportSprite(
                "monster",
                name,
                "portrait",
                "Monster.portraitBoss",
                artworkSource.portraitBoss != null ? artworkSource.portraitBoss.GetType().FullName : "UnityEngine.Sprite",
                artworkSource.portraitBoss != null ? artworkSource.portraitBoss.name : null,
                artworkSource.portraitBoss);
            VisualAssets?.ExportSprite(
                "monster",
                name,
                "bestiary",
                "Monster.imageBossBestiary",
                artworkSource.imageBossBestiary != null ? artworkSource.imageBossBestiary.GetType().FullName : "UnityEngine.Sprite",
                artworkSource.imageBossBestiary != null ? artworkSource.imageBossBestiary.name : null,
                artworkSource.imageBossBestiary);
        }

        WriteJson(monsterList, "monsters.json");
        WriteJson(variantList, "monster_variants.json");
        WriteJson(spawnList, "monster_spawns.json");
        Logger.Msg($"✓ Exported {monsterList.Count} monsters, {variantList.Count} variants and {spawnList.Count} spawn points");
    }

    internal static MonsterData BuildIdentity(Il2Cpp.Monster monster, string id) =>
        new(id, monster.name,
            RequiredText(monster.typeMonster, $"The type of monster '{monster.name}'"),
            RequiredText(monster.classMonster, $"The class of monster '{monster.name}'"))
        {
            boss_fatecharm_id = monster.bossFatecharm != null ? SanitizeId(monster.bossFatecharm.name) : null,
            is_boss = monster.isBoss,
            is_world_boss = Il2Cpp.Utils.worldBosses.Contains(monster.name),
            is_elite = monster.isElite,
            is_fabled = monster.isFabled,
            is_hunt = monster.isHunt,
            is_dummy = monster.isDummy,
            is_summoned_pet = monster.isSummonedPet,
            is_forgotten_altar_event = monster.isForgotttenAltarEvent,
            // Monster.isHalloween is the game's only monster season gate (Monster.cs:UpdateServer_DEAD).
            season = monster.isHalloween ? "halloween" : null,
            fear_immune = RequiredComponent(monster.combat, monster).fearImmune,
            speed = monster._speed,
            see_invisibility = monster.seeInvisibility,
            is_immune_debuffs = monster.isImmuneDebuffs,
            flee_on_low_hp = monster.fleeOnLowHP,
            no_aggro_monster = monster.noAggroMonster,
            has_aura = monster.hasAura,
            is_summonable = monster.isSummonable,
            does_respawn = monster.respawn,
            spawn_time_start = monster.startSpawnTime,
            spawn_time_end = monster.endSpawnTime,
            aggro_message_probability = monster.aggroMessageProbability,
            summon_message = monster.summonMessage,
            lore_boss = monster.loreBoss
        };

    internal static MonsterVariantData BuildVariant(Il2Cpp.Monster monster, string id)
    {
        var health = RequiredComponent(monster.health, monster);
        var combat = RequiredComponent(monster.combat, monster);
        var variant = new MonsterVariantData(id)
        {
            // Stat scaling (LinearInt/LinearFloat: actual = base + bonus_per_level * (level - 1))
            health_base = health.baseHealth.baseValue,
            health_per_level = health.baseHealth.bonusPerLevel,
            health_multiplier = health.multiplierHealth,
            health_regen_base = health.baseRecoveryRate,
            damage_base = combat.baseDamage.baseValue,
            damage_per_level = combat.baseDamage.bonusPerLevel,
            magic_damage_base = combat.baseMagicDamage.baseValue,
            magic_damage_per_level = combat.baseMagicDamage.bonusPerLevel,
            defense_base = combat.baseDefense.baseValue,
            defense_per_level = combat.baseDefense.bonusPerLevel,
            magic_resist_base = combat.baseMagicResist.baseValue,
            magic_resist_per_level = combat.baseMagicResist.bonusPerLevel,
            poison_resist_base = combat.basePoisonResist.baseValue,
            poison_resist_per_level = combat.basePoisonResist.bonusPerLevel,
            fire_resist_base = combat.baseFireResist.baseValue,
            fire_resist_per_level = combat.baseFireResist.bonusPerLevel,
            cold_resist_base = combat.baseColdResist.baseValue,
            cold_resist_per_level = combat.baseColdResist.bonusPerLevel,
            disease_resist_base = combat.baseDiseaseResist.baseValue,
            disease_resist_per_level = combat.baseDiseaseResist.bonusPerLevel,
            block_chance_base = combat.baseBlockChance.baseValue,
            block_chance_per_level = combat.baseBlockChance.bonusPerLevel,
            critical_chance_base = combat.baseCriticalChance.baseValue,
            critical_chance_per_level = combat.baseCriticalChance.bonusPerLevel,
            accuracy_base = combat.baseAccuracy.baseValue,
            accuracy_per_level = combat.baseAccuracy.bonusPerLevel,
            mana_base = monster.mana?.baseMana.baseValue ?? 0,
            mana_per_level = monster.mana?.baseMana.bonusPerLevel ?? 0,

            // Movement and detection
            follow_distance = monster.followDistance,

            // Combat flags
            yell_friends = monster.yellFriends,

            // Spawning and respawn
            death_time = monster.deathTime,
            respawn_time = monster.respawnTime,
            respawn_probability = monster.probabilityRespawn,
            on_death_probability = monster.probSpawnPH,
            on_death_level = OnDeath(monster) != null ? monster.monsterPH.level.current : null,
            on_death_loot_zone_number = OnDeath(monster) != null ? monster.monsterPH.idZone : null,

            // Loot and rewards
            gold_min = monster.lootGoldMin,
            gold_max = monster.lootGoldMax,
            probability_drop_gold = monster.probabilityDropGold,
            exp_multiplier = monster.expMultiplier
        };

        // Source: server-scripts/AggroArea.cs:OnTriggerEnter2D,OnTriggerStay2D — a monster notices what enters this circle.
        var aggroArea = monster.GetComponentInChildren<Il2Cpp.AggroArea>();
        var collider = aggroArea != null ? aggroArea.GetComponent<CircleCollider2D>() : null;
        if (collider != null)
            variant.aggro_range = WorldRadius(collider);

        AddText(monster.aggroMessages, variant.aggro_messages);
        AddText(monster.improveFaction, variant.improve_faction);
        AddText(monster.decreaseFaction, variant.decrease_faction);

        if (monster.dropChances == null)
            throw new System.InvalidOperationException($"{id}: missing drop array. Reload World.");
        foreach (var drop in monster.dropChances)
        {
            if (drop == null || drop.item == null || string.IsNullOrEmpty(drop.item.name))
                throw new System.InvalidOperationException($"{id}: missing drop {variant.drops.Count}. Reload World.");
            variant.drops.Add(new ItemDrop(SanitizeId(drop.item.name)) { rate = drop.probability });
        }

        // skill_ids[0] is the default attack, [1+] are special abilities
        if (monster.skills != null && monster.skills.skillTemplates != null)
            foreach (var skillTemplate in monster.skills.skillTemplates)
                if (skillTemplate != null && !string.IsNullOrEmpty(skillTemplate.name))
                    variant.skill_ids.Add(SanitizeId(skillTemplate.name));
        return variant;
    }

    // Source: server-scripts/Monster.cs:OnDeath — when a monster dies, monsterPH can spawn in its place with its own level.
    /// <summary>The monster that can spawn when this one dies, or null.</summary>
    internal static Il2Cpp.Monster OnDeath(Il2Cpp.Monster monster) =>
        monster.probSpawnPH > 0f && monster.monsterPH != null ? monster.monsterPH : null;

    /// <summary>The variant ID of a monster object.</summary>
    internal static string VariantId(IReadOnlyDictionary<int, string> variantIds, Il2Cpp.Monster monster) =>
        variantIds.TryGetValue(monster.GetInstanceID(), out var id)
            ? id
            : throw new System.InvalidOperationException(
                $"'{monster.name}' is not in the World snapshot. Reload World before exporting.");
}
