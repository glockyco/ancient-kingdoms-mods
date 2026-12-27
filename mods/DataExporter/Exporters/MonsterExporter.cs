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
            // Source: server-scripts/SpectralGoblet.cs:66-74 — the goblet has a dedicated cup renderer alongside its spell effects.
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
            RequiredText(monster.classMonster, $"The class of monster '{monster.name}'"), monster.zoneMonster ?? "")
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
            fear_immune = monster.combat?.fearImmune ?? false,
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
        var variant = new MonsterVariantData(id)
        {
            // Stat scaling (LinearInt/LinearFloat: actual = base + bonus_per_level * (level - 1))
            health_base = monster.health?.baseHealth.baseValue ?? 0,
            health_per_level = monster.health?.baseHealth.bonusPerLevel ?? 0,
            health_multiplier = monster.health?.multiplierHealth ?? 1f,
            health_regen_base = monster.health?.baseRecoveryRate ?? 0,
            damage_base = monster.combat?.baseDamage.baseValue ?? 0,
            damage_per_level = monster.combat?.baseDamage.bonusPerLevel ?? 0,
            magic_damage_base = monster.combat?.baseMagicDamage.baseValue ?? 0,
            magic_damage_per_level = monster.combat?.baseMagicDamage.bonusPerLevel ?? 0,
            defense_base = monster.combat?.baseDefense.baseValue ?? 0,
            defense_per_level = monster.combat?.baseDefense.bonusPerLevel ?? 0,
            magic_resist_base = monster.combat?.baseMagicResist.baseValue ?? 0,
            magic_resist_per_level = monster.combat?.baseMagicResist.bonusPerLevel ?? 0,
            poison_resist_base = monster.combat?.basePoisonResist.baseValue ?? 0,
            poison_resist_per_level = monster.combat?.basePoisonResist.bonusPerLevel ?? 0,
            fire_resist_base = monster.combat?.baseFireResist.baseValue ?? 0,
            fire_resist_per_level = monster.combat?.baseFireResist.bonusPerLevel ?? 0,
            cold_resist_base = monster.combat?.baseColdResist.baseValue ?? 0,
            cold_resist_per_level = monster.combat?.baseColdResist.bonusPerLevel ?? 0,
            disease_resist_base = monster.combat?.baseDiseaseResist.baseValue ?? 0,
            disease_resist_per_level = monster.combat?.baseDiseaseResist.bonusPerLevel ?? 0,
            block_chance_base = monster.combat?.baseBlockChance.baseValue ?? 0,
            block_chance_per_level = monster.combat?.baseBlockChance.bonusPerLevel ?? 0,
            critical_chance_base = monster.combat?.baseCriticalChance.baseValue ?? 0,
            critical_chance_per_level = monster.combat?.baseCriticalChance.bonusPerLevel ?? 0,
            accuracy_base = monster.combat?.baseAccuracy.baseValue ?? 0,
            accuracy_per_level = monster.combat?.baseAccuracy.bonusPerLevel ?? 0,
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

        // Export aggro range from AggroArea child component's CircleCollider2D
        var aggroArea = monster.GetComponentInChildren<Il2Cpp.AggroArea>();
        var collider = aggroArea != null ? aggroArea.GetComponent<CircleCollider2D>() : null;
        if (collider != null)
            variant.aggro_range = collider.radius;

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
